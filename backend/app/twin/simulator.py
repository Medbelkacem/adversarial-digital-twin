"""
The digital-twin simulator.

Composes a physically-meaningful vibration waveform for a chosen machine +
failure mode + operating point, applies domain randomization, and derives the
accompanying temperature reading. This is the beating heart of the platform:
*physics in, labelled synthetic sensor data out.*

Signal model (all amplitudes in g, gravitational units):

    x(t) = baseline(t) + fault(t)            # deterministic physics
    x(t) = nonlinearity(x(t))                # optional truncation (looseness/rub)
    x(t) = domain_randomization(x(t))        # sensor realism / nuisance factors
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Optional

import numpy as np

from app.core.constants import (
    MACHINE_SPECS,
    OPERATING_MODES,
    MachineSpec,
)
from app.twin import signals as S
from app.twin.bearing import bearing_frequencies
from app.twin.faults import FAULT_REGISTRY, FaultContext
from app.datagen.randomization import DomainRandomization, apply as apply_dr


@dataclass
class SimConfig:
    machine_type: str = "motor"
    failure_mode: str = "healthy"
    severity: float = 0.5
    rpm: Optional[float] = None
    load: float = 0.55
    noise_level: float = 0.04          # healthy broadband noise-floor amplitude (g)
    temperature_ambient: float = 25.0
    sampling_rate: int = 25_600
    duration: float = 1.0
    sensor_placement: str = "drive_end_radial"
    operating_mode: str = "nominal"
    seed: Optional[int] = None
    randomize: Optional[DomainRandomization] = None


@dataclass
class SimulationResult:
    t: np.ndarray
    signal: np.ndarray
    fs: float
    machine: MachineSpec
    failure_mode: str
    severity: float
    shaft_hz: float
    temperature: float
    markers: dict = field(default_factory=dict)
    meta: dict = field(default_factory=dict)


# Sensor-placement gain: axial sensors see misalignment/bent-shaft more strongly,
# radial sensors see imbalance; casing sensors attenuate everything slightly.
_PLACEMENT_GAIN = {
    "drive_end_radial": {"default": 1.0, "shaft_misalignment": 0.8, "bent_shaft": 0.85},
    "non_drive_end_radial": {"default": 0.9},
    "axial": {"default": 0.7, "shaft_misalignment": 1.4, "bent_shaft": 1.5, "rotor_imbalance": 0.5},
    "casing": {"default": 0.75, "cavitation": 1.2, "bearing_defect": 0.9},
    "base": {"default": 0.6, "looseness": 1.3},
}


def _placement_gain(placement: str, failure: str) -> float:
    tbl = _PLACEMENT_GAIN.get(placement, {"default": 1.0})
    return tbl.get(failure, tbl.get("default", 1.0))


def _healthy_baseline(
    machine: MachineSpec, ctx_t: np.ndarray, fs: float, shaft_hz: float,
    noise_level: float, load: float, rng: np.random.Generator,
) -> np.ndarray:
    """
    Every machine — even a perfectly healthy one — has a signature:
      * a small synchronous 1x from residual imbalance,
      * faint 2x/3x,
      * low-level ringing of its structural resonances,
      * a broadband noise floor that scales gently with load.
    """
    base = S.harmonic(ctx_t, shaft_hz, 0.12, phase=0.0)
    base += S.harmonic(ctx_t, 2 * shaft_hz, 0.05, phase=0.5)
    base += S.harmonic(ctx_t, 3 * shaft_hz, 0.03, phase=1.0)
    # A whisper of each structural resonance, excited by ambient turbulence.
    for fn in machine.resonances:
        base += S.band_limited_noise(ctx_t, fs, fn - 60, fn + 60, 0.02, rng=rng)
    # Load-dependent broadband floor.
    floor = noise_level * (0.7 + 0.6 * load)
    base += S.white_noise(ctx_t, floor, rng=rng)
    return base


def _temperature(
    machine: MachineSpec, ambient: float, load: float, severity: float,
    fault_temp_rise: float, extra: float,
) -> float:
    """Simple lumped thermal model: ambient + load heating + fault heating."""
    load_rise = 12.0 * load                      # motors run warm under load
    machine_bias = {"compressor": 8.0, "pump": 4.0}.get(machine.id, 2.0)
    return round(ambient + load_rise + machine_bias + fault_temp_rise + extra, 2)


def simulate(cfg: SimConfig) -> SimulationResult:
    """Run the digital twin and return a fully-formed synthetic sample."""
    machine = MACHINE_SPECS.get(cfg.machine_type)
    if machine is None:
        raise ValueError(f"Unknown machine_type '{cfg.machine_type}'")
    if cfg.failure_mode not in FAULT_REGISTRY:
        raise ValueError(f"Unknown failure_mode '{cfg.failure_mode}'")

    rng = np.random.default_rng(cfg.seed)

    # Operating point.
    mode = OPERATING_MODES.get(cfg.operating_mode, OPERATING_MODES["nominal"])
    rpm = cfg.rpm if cfg.rpm else machine.default_rpm
    rpm *= mode["speed_scale"]
    shaft_hz = rpm / 60.0
    load = cfg.load if cfg.load is not None else mode["load"]

    fs = float(cfg.sampling_rate)
    t = S.time_base(fs, cfg.duration)

    # Choose which resonance this sample's impacts will excite.
    resonance = float(rng.choice(machine.resonances))

    # --- Baseline physics ---------------------------------------------------
    baseline = _healthy_baseline(
        machine, t, fs, shaft_hz, cfg.noise_level * mode["noise_scale"], load, rng
    )

    # --- Fault physics ------------------------------------------------------
    ctx = FaultContext(
        machine=machine, t=t, fs=fs, shaft_hz=shaft_hz,
        severity=float(np.clip(cfg.severity, 0.0, 1.5)), load=load, rng=rng,
        resonance=resonance, line_hz=machine.line_frequency,
    )
    contrib = FAULT_REGISTRY[cfg.failure_mode](ctx)

    gain = _placement_gain(cfg.sensor_placement, cfg.failure_mode)
    signal = baseline + gain * contrib.signal

    # --- Non-linearity (looseness / rub truncate the waveform) --------------
    if contrib.clip_ratio and contrib.clip_ratio > 0:
        peak = np.max(np.abs(signal)) or 1.0
        signal = S.soft_clip(signal, threshold=contrib.clip_ratio * peak)

    # --- Domain randomization ----------------------------------------------
    dr = cfg.randomize or DomainRandomization()
    signal, side = apply_dr(signal, fs, dr, rng)

    # --- Temperature --------------------------------------------------------
    temperature = _temperature(
        machine, cfg.temperature_ambient, load, cfg.severity,
        contrib.temp_rise, side.get("temp_extra", 0.0),
    )

    bf = bearing_frequencies(machine.bearing, shaft_hz)
    gmf = (machine.gear_teeth or 0) * shaft_hz

    meta = {
        "machine_type": machine.id,
        "failure_mode": cfg.failure_mode,
        "severity": round(float(cfg.severity), 4),
        "rpm": round(rpm, 2),
        "shaft_freq": round(shaft_hz, 4),
        "load": round(load, 3),
        "sampling_rate": int(fs),
        "duration": cfg.duration,
        "n_samples": int(t.size),
        "temperature": temperature,
        "sensor_placement": cfg.sensor_placement,
        "operating_mode": cfg.operating_mode,
        "resonance": round(resonance, 1),
        "bearing_frequencies": bf.as_dict(),
        "gmf": round(gmf, 3),
        "units": "g",
    }

    return SimulationResult(
        t=t, signal=signal.astype(np.float32), fs=fs, machine=machine,
        failure_mode=cfg.failure_mode, severity=cfg.severity, shaft_hz=shaft_hz,
        temperature=temperature, markers=contrib.markers, meta=meta,
    )
