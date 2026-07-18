"""
Physics-based fault models.

Each fault is a function `f(ctx) -> FaultContribution` that returns the vibration
component the fault *adds* to (or the way it *modulates*) the machine's healthy
baseline, plus its thermal signature and the diagnostic frequency markers a
human analyst would look for.

Severity is a 0..1 knob. All models grow monotonically with severity but with
different frequency signatures — which is exactly what lets the ML models tell
them apart, and what makes the synthetic data *physically meaningful* rather than
random noise.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Callable, Dict

import numpy as np

from app.core.constants import MachineSpec
from app.twin.bearing import bearing_frequencies
from app.twin import signals as S


@dataclass
class FaultContext:
    machine: MachineSpec
    t: np.ndarray
    fs: float
    shaft_hz: float          # running speed [Hz]
    severity: float          # 0..1
    load: float              # 0..1(+)
    rng: np.random.Generator
    resonance: float         # chosen structural resonance [Hz]
    line_hz: float           # electrical supply frequency [Hz]


@dataclass
class FaultContribution:
    signal: np.ndarray
    temp_rise: float = 0.0                       # additional °C over healthy running
    markers: Dict[str, float] = field(default_factory=dict)  # named diagnostic freqs
    # If True, the fault multiplicatively clips the *total* waveform (non-linearity).
    clip_ratio: float = 0.0


# --------------------------------------------------------------------------- #
# Individual fault physics
# --------------------------------------------------------------------------- #
def fault_healthy(ctx: FaultContext) -> FaultContribution:
    """No added defect energy — the baseline already carries 1x + noise floor."""
    return FaultContribution(signal=np.zeros_like(ctx.t), temp_rise=0.0)


def fault_rotor_imbalance(ctx: FaultContext) -> FaultContribution:
    """
    Imbalance => centrifugal force m·e·ω² rotating with the shaft => a strong,
    phase-stable 1x radial component that scales with speed². A tiny 2x appears
    from bearing non-linearity.
    """
    fr = ctx.shaft_hz
    speed_factor = (fr / 25.0) ** 2  # grows with speed^2 (normalised to ~1490rpm)
    a1 = 1.4 * ctx.severity * (0.4 + 0.6 * speed_factor)
    sig = S.harmonic(ctx.t, fr, a1, phase=0.3)
    sig += S.harmonic(ctx.t, 2 * fr, 0.12 * ctx.severity, phase=0.1)
    return FaultContribution(
        signal=sig,
        temp_rise=1.5 * ctx.severity,
        markers={"1x": fr, "2x": 2 * fr},
    )


def fault_shaft_misalignment(ctx: FaultContext) -> FaultContribution:
    """
    Misalignment => coupling loaded twice per rev => dominant 2x (often exceeding
    1x), plus 3x and elevated axial energy. We emphasise 2x/3x.
    """
    fr = ctx.shaft_hz
    a1 = 0.5 * ctx.severity
    a2 = 1.3 * ctx.severity   # 2x is the signature
    a3 = 0.6 * ctx.severity
    sig = (
        S.harmonic(ctx.t, fr, a1, 0.0)
        + S.harmonic(ctx.t, 2 * fr, a2, 0.7)
        + S.harmonic(ctx.t, 3 * fr, a3, 1.1)
    )
    return FaultContribution(
        signal=sig,
        temp_rise=2.5 * ctx.severity,
        markers={"1x": fr, "2x": 2 * fr, "3x": 3 * fr},
    )


def fault_bent_shaft(ctx: FaultContext) -> FaultContribution:
    """
    Bent shaft => high 1x AND 2x with strong axial component; a blend of imbalance
    and misalignment with a specific phase relationship.
    """
    fr = ctx.shaft_hz
    a1 = 1.1 * ctx.severity
    a2 = 0.9 * ctx.severity
    sig = S.harmonic(ctx.t, fr, a1, 0.0) + S.harmonic(ctx.t, 2 * fr, a2, np.pi)
    return FaultContribution(
        signal=sig,
        temp_rise=2.0 * ctx.severity,
        markers={"1x": fr, "2x": 2 * fr},
    )


def fault_bearing_defect(ctx: FaultContext) -> FaultContribution:
    """
    Localised bearing spall => periodic impacts at a characteristic defect
    frequency (BPFO/BPFI/BSF), each ringing the bearing resonance (SDOF impulse
    response). The impact train amplitude-modulates the high-frequency carrier —
    the textbook mechanism the envelope spectrum decodes.

    We pick a defect location deterministically-ish (weighted random) so the
    dataset contains outer/inner/ball defects.
    """
    bf = bearing_frequencies(ctx.machine.bearing, ctx.shaft_hz)
    # Choose which race/element is defective for this sample.
    loc = ctx.rng.choice(["bpfo", "bpfi", "bsf"], p=[0.5, 0.35, 0.15])
    defect_hz = bf.as_dict()[loc]

    # Impact train with slip (rolling elements slip ~1-2%, smearing the freq).
    slip = 0.01 + 0.01 * ctx.rng.random()
    train = S.impulse_train(ctx.t, ctx.fs, defect_hz, jitter=0.02, slip=slip, rng=ctx.rng)

    # Ring each impact with the SDOF resonance response.
    zeta = 0.04 + 0.03 * (1.0 - ctx.severity)  # sharper resonance as defect worsens
    h = S.sdof_impulse_response(ctx.fs, ctx.resonance, zeta=zeta, length_s=0.02)
    rung = S.convolve_same(train, h)

    # Inner-race defects are additionally modulated at 1x (defect rotates through
    # the load zone once per shaft revolution).
    if loc == "bpfi":
        rung = S.amplitude_modulate(rung, S.harmonic(ctx.t, ctx.shaft_hz, 1.0), depth=0.6)

    amp = 2.2 * ctx.severity
    sig = amp * rung / (np.max(np.abs(rung)) or 1.0)

    return FaultContribution(
        signal=sig,
        temp_rise=3.0 * ctx.severity,
        markers={
            "defect": defect_hz,
            "bpfo": bf.bpfo,
            "bpfi": bf.bpfi,
            "bsf": bf.bsf,
            "ftf": bf.ftf,
            "resonance": ctx.resonance,
        },
    )


def fault_broken_gear_tooth(ctx: FaultContext) -> FaultContribution:
    """
    Broken/cracked gear tooth => once-per-rev impact modulating the gear-mesh
    frequency (GMF = N_teeth · f_shaft), producing GMF ± k·f_shaft sidebands plus
    a strong 1x impact each revolution.
    """
    fr = ctx.shaft_hz
    teeth = ctx.machine.gear_teeth or 24  # fall back to a plausible tooth count
    gmf = teeth * fr

    # Gear-mesh carrier with sidebands via 1x amplitude modulation.
    carrier = S.harmonic(ctx.t, gmf, 1.0)
    mod = S.harmonic(ctx.t, fr, 1.0)
    meshing = S.amplitude_modulate(carrier, mod, depth=0.8 * ctx.severity)

    # Sharp once-per-rev impact (the broken tooth striking).
    impact_train = S.impulse_train(ctx.t, ctx.fs, fr, jitter=0.005, rng=ctx.rng)
    h = S.sdof_impulse_response(ctx.fs, ctx.resonance, zeta=0.06, length_s=0.015)
    impacts = S.convolve_same(impact_train, h)

    sig = 1.1 * ctx.severity * meshing + 1.6 * ctx.severity * impacts / (np.max(np.abs(impacts)) or 1.0)
    return FaultContribution(
        signal=sig,
        temp_rise=2.2 * ctx.severity,
        markers={"gmf": gmf, "1x": fr, "sideband_lo": gmf - fr, "sideband_hi": gmf + fr},
    )


def fault_cavitation(ctx: FaultContext) -> FaultContribution:
    """
    Cavitation => stochastic bubble implosions => broadband high-frequency energy
    (roughly 5-20 kHz), no discrete tonal peaks, rising noise floor with severity.
    We clamp the band to Nyquist.
    """
    nyq = ctx.fs / 2.0
    low = min(5000.0, 0.4 * nyq)
    high = min(20000.0, 0.95 * nyq)
    amp = 1.8 * ctx.severity
    sig = S.band_limited_noise(ctx.t, ctx.fs, low, high, amp, rng=ctx.rng)
    # Faint low-frequency "surge" amplitude fluctuation.
    surge = 1.0 + 0.3 * ctx.severity * np.sin(2 * np.pi * 3.0 * ctx.t)
    sig = sig * surge
    return FaultContribution(
        signal=sig,
        temp_rise=1.0 * ctx.severity,
        markers={"band_low": low, "band_high": high},
    )


def fault_looseness(ctx: FaultContext) -> FaultContribution:
    """
    Mechanical looseness => non-linear response: a long series of integer
    harmonics of 1x plus a 0.5x sub-harmonic, with a raised noise floor and a
    truncated (clipped) waveform.
    """
    fr = ctx.shaft_hz
    amps = [1.0, 0.7, 0.55, 0.45, 0.35, 0.28, 0.2, 0.15]
    amps = [a * ctx.severity for a in amps]
    sig = S.harmonic_series(ctx.t, fr, amps)
    # 0.5x sub-harmonic.
    sig += S.harmonic(ctx.t, 0.5 * fr, 0.4 * ctx.severity, phase=0.5)
    sig += S.white_noise(ctx.t, 0.15 * ctx.severity, rng=ctx.rng)
    return FaultContribution(
        signal=sig,
        temp_rise=1.2 * ctx.severity,
        markers={"0.5x": 0.5 * fr, "1x": fr, "2x": 2 * fr, "3x": 3 * fr},
        clip_ratio=0.75 - 0.3 * ctx.severity,  # more severe => harder truncation
    )


def fault_rotor_rub(ctx: FaultContext) -> FaultContribution:
    """
    Rotor rub => intermittent rotor/stator contact => fractional sub-harmonics
    (1/2x, 1/3x), rich harmonics and a chaotic, truncated response.
    """
    fr = ctx.shaft_hz
    sig = (
        S.harmonic(ctx.t, fr / 2.0, 0.6 * ctx.severity, 0.2)
        + S.harmonic(ctx.t, fr / 3.0, 0.4 * ctx.severity, 0.9)
        + S.harmonic_series(ctx.t, fr, [0.8 * ctx.severity, 0.5 * ctx.severity,
                                        0.4 * ctx.severity, 0.3 * ctx.severity])
    )
    # Chaotic amplitude jitter (contact is intermittent).
    chaos = 1.0 + 0.5 * ctx.severity * S.band_limited_noise(
        ctx.t, ctx.fs, 20.0, 200.0, 1.0, rng=ctx.rng
    )
    sig = sig * chaos
    return FaultContribution(
        signal=sig,
        temp_rise=3.5 * ctx.severity,
        markers={"1/3x": fr / 3.0, "1/2x": fr / 2.0, "1x": fr},
        clip_ratio=0.7 - 0.25 * ctx.severity,
    )


def fault_lubrication_degradation(ctx: FaultContext) -> FaultContribution:
    """
    Lubrication degradation => boundary-friction => broadband high-frequency
    energy and a rising noise floor, plus a strong temperature rise (the earliest,
    most reliable indicator). A precursor to bearing failure.
    """
    nyq = ctx.fs / 2.0
    low = min(2000.0, 0.3 * nyq)
    high = min(9000.0, 0.9 * nyq)
    sig = S.band_limited_noise(ctx.t, ctx.fs, low, high, 0.9 * ctx.severity, rng=ctx.rng)
    sig += S.white_noise(ctx.t, 0.1 * ctx.severity, rng=ctx.rng)
    return FaultContribution(
        signal=sig,
        temp_rise=6.0 * ctx.severity,  # temperature is the headline symptom
        markers={"band_low": low, "band_high": high},
    )


def fault_electrical_imbalance(ctx: FaultContext) -> FaultContribution:
    """
    Electrical imbalance / broken rotor bar / eccentricity (induction motors) =>
    forcing at twice line frequency (2·f_line) and 1x with twice-slip-frequency
    sidebands (2·s·f_line). We synthesise a plausible slip s ~ 2-4%.
    """
    fr = ctx.shaft_hz
    fl = ctx.line_hz
    slip = 0.02 + 0.02 * ctx.rng.random()
    twice_slip = 2.0 * slip * fl

    sig = S.harmonic(ctx.t, 2.0 * fl, 1.2 * ctx.severity, 0.0)  # 2×line signature
    # 1x with slip sidebands
    sig += S.harmonic(ctx.t, fr, 0.5 * ctx.severity, 0.0)
    sig += S.harmonic(ctx.t, fr - twice_slip, 0.4 * ctx.severity, 0.4)
    sig += S.harmonic(ctx.t, fr + twice_slip, 0.4 * ctx.severity, 0.8)
    return FaultContribution(
        signal=sig,
        temp_rise=2.8 * ctx.severity,
        markers={
            "2xline": 2.0 * fl,
            "1x": fr,
            "sideband_lo": fr - twice_slip,
            "sideband_hi": fr + twice_slip,
        },
    )


# --------------------------------------------------------------------------- #
# Registry: failure-mode id -> physics function
# --------------------------------------------------------------------------- #
FAULT_REGISTRY: Dict[str, Callable[[FaultContext], FaultContribution]] = {
    "healthy": fault_healthy,
    "bearing_defect": fault_bearing_defect,
    "rotor_imbalance": fault_rotor_imbalance,
    "shaft_misalignment": fault_shaft_misalignment,
    "broken_gear_tooth": fault_broken_gear_tooth,
    "cavitation": fault_cavitation,
    "looseness": fault_looseness,
    "bent_shaft": fault_bent_shaft,
    "lubrication_degradation": fault_lubrication_degradation,
    "rotor_rub": fault_rotor_rub,
    "electrical_imbalance": fault_electrical_imbalance,
}
