"""
Central domain taxonomy for the Adversarial Digital Twin platform.

This module is the single source of truth for:
  * the catalogue of supported rotating-machine archetypes,
  * the catalogue of supported synthetic failure modes,
  * default bearing geometry used to derive characteristic defect frequencies.

Everything else in the backend (physics simulator, dataset generator, ML label
space, API responses) imports its vocabulary from here so that the whole system
speaks one consistent language.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, List


# --------------------------------------------------------------------------- #
# Failure taxonomy
# --------------------------------------------------------------------------- #
# The canonical, ordered label space. "healthy" is index 0 by convention so that
# binary "is-faulty" reductions are trivial (label != 0).
FAILURE_MODES: List[str] = [
    "healthy",
    "bearing_defect",
    "rotor_imbalance",
    "shaft_misalignment",
    "broken_gear_tooth",
    "cavitation",
    "looseness",
    "bent_shaft",
    "lubrication_degradation",
    "rotor_rub",
    "electrical_imbalance",
]

FAILURE_INDEX: Dict[str, int] = {name: i for i, name in enumerate(FAILURE_MODES)}


@dataclass(frozen=True)
class FailureSpec:
    """Human + physics description of a failure mode (used by API & assistant)."""

    id: str
    name: str
    description: str
    physics: str
    # Frequency signature described in multiples of shaft speed / named freqs.
    signature: str
    # Which sensing modality reveals it most clearly.
    best_modality: str
    severity_band: str = "0.0 - 1.0"


FAILURE_SPECS: Dict[str, FailureSpec] = {
    "healthy": FailureSpec(
        id="healthy",
        name="Healthy",
        description="Nominal operation. Vibration dominated by a small 1x running-speed component and broadband noise floor.",
        physics="Balanced rotor, aligned shaft, intact bearings. Energy concentrated at 1x with low harmonics.",
        signature="1x (small), low harmonics, low noise floor",
        best_modality="vibration",
    ),
    "bearing_defect": FailureSpec(
        id="bearing_defect",
        name="Rolling-Element Bearing Defect",
        description="Localised spall/pit on the outer race, inner race, ball or cage. Produces periodic impacts that ring the bearing's structural resonance.",
        physics="Each roller passing the defect creates an impulse. The impulse train amplitude-modulates a high-frequency resonance; the envelope spectrum reveals BPFO/BPFI/BSF/FTF.",
        signature="BPFO / BPFI / BSF / FTF impulses modulating a resonance (2-10 kHz)",
        best_modality="vibration (envelope / high-frequency)",
    ),
    "rotor_imbalance": FailureSpec(
        id="rotor_imbalance",
        name="Rotor Imbalance",
        description="Centre of mass offset from the rotation axis (material loss, deposit, manufacturing). Dominant synchronous radial vibration.",
        physics="Centrifugal force F = m·e·ω² rotates with the shaft, producing a strong purely-radial 1x component that grows with speed squared.",
        signature="Dominant 1x, low 2x, radial, phase-stable",
        best_modality="vibration (radial)",
    ),
    "shaft_misalignment": FailureSpec(
        id="shaft_misalignment",
        name="Shaft Misalignment",
        description="Coupled shafts not collinear (parallel/angular). Generates strong 2x and elevated axial vibration.",
        physics="The coupling is loaded twice per revolution, producing a characteristic 2x (and 3x) plus high axial energy.",
        signature="High 2x (often > 1x), elevated 3x, high axial",
        best_modality="vibration (axial + radial)",
    ),
    "broken_gear_tooth": FailureSpec(
        id="broken_gear_tooth",
        name="Broken / Cracked Gear Tooth",
        description="Local defect on a gear tooth. Once-per-revolution impact modulating the gear-mesh frequency, with growing sidebands.",
        physics="Gear-mesh frequency GMF = N_teeth·f_shaft. A cracked tooth injects an impact at the gear's rotation rate, creating sidebands GMF ± k·f_shaft and a 1x impact.",
        signature="GMF with f_shaft sidebands + periodic 1x impacts",
        best_modality="vibration (gearbox casing)",
    ),
    "cavitation": FailureSpec(
        id="cavitation",
        name="Cavitation (Pumps)",
        description="Vapour bubbles form and collapse in low-pressure regions of a pump, eroding surfaces and raising broadband high-frequency noise.",
        physics="Stochastic bubble implosions inject broadband energy (roughly 5-20 kHz) with no discrete tonal peaks; the noise floor rises with severity.",
        signature="Raised broadband HF noise floor, no discrete harmonics",
        best_modality="acoustic / high-frequency vibration",
    ),
    "looseness": FailureSpec(
        id="looseness",
        name="Mechanical Looseness",
        description="Loose mounting, worn fit or structural slackness. Non-linear response producing many harmonics and often sub-harmonics.",
        physics="The slack introduces clipping/impacting non-linearity: energy spreads across 1x,2x,3x... and sometimes 0.5x sub-harmonics; waveform is truncated.",
        signature="Many integer harmonics + 0.5x sub-harmonics, truncated waveform",
        best_modality="vibration",
    ),
    "bent_shaft": FailureSpec(
        id="bent_shaft",
        name="Bent Shaft",
        description="Permanent bow in the shaft. High 1x and 2x with strong axial component; resembles a mix of imbalance and misalignment.",
        physics="A bow displaces the mass axis and cocks the coupling, giving high 1x + 2x and a large axial vibration with characteristic phase relationships.",
        signature="High 1x & 2x, high axial, 180° phase across bearings",
        best_modality="vibration (axial)",
    ),
    "lubrication_degradation": FailureSpec(
        id="lubrication_degradation",
        name="Lubrication Degradation",
        description="Loss/contamination of lubricant increases metal-to-metal friction: rising friction noise, high-frequency energy and temperature.",
        physics="Boundary-lubrication friction injects broadband high-frequency energy and raises the noise floor; bearing temperature climbs measurably.",
        signature="Rising HF noise floor + temperature rise, early bearing precursor",
        best_modality="vibration (HF) + temperature",
    ),
    "rotor_rub": FailureSpec(
        id="rotor_rub",
        name="Rotor Rub",
        description="Rotor intermittently contacts the stator/seal. Chaotic, rich-harmonic response with sub-harmonics (1/2x, 1/3x).",
        physics="Impact-friction contact is strongly non-linear and can excite fractional sub-harmonics (1/2x, 1/3x) and a broadband, sometimes chaotic, spectrum with a truncated waveform.",
        signature="Sub-harmonics (1/2x,1/3x) + rich harmonics, truncated/chaotic",
        best_modality="vibration",
    ),
    "electrical_imbalance": FailureSpec(
        id="electrical_imbalance",
        name="Electrical Imbalance (Motors)",
        description="Unbalanced supply, broken rotor bar or air-gap eccentricity in an induction motor. Vibration at twice line frequency with slip sidebands.",
        physics="Electromagnetic forcing appears at 2×f_line (100/120 Hz) and around 1x with twice-slip-frequency sidebands (2·s·f_line) from broken bars / eccentricity.",
        signature="2×f_line peak + 1x with 2·s·f_line sidebands",
        best_modality="vibration + current (MCSA)",
    ),
}


# --------------------------------------------------------------------------- #
# Machine catalogue
# --------------------------------------------------------------------------- #
@dataclass(frozen=True)
class BearingGeometry:
    """Geometry needed to compute characteristic bearing fault frequencies.

    n_balls      : number of rolling elements
    ball_dia     : rolling-element diameter d [mm]
    pitch_dia    : pitch (cage) diameter D [mm]
    contact_ang  : contact angle phi [radians]
    """

    n_balls: int = 8
    ball_dia: float = 7.94
    pitch_dia: float = 39.04
    contact_ang: float = 0.0


@dataclass(frozen=True)
class MachineSpec:
    id: str
    name: str
    description: str
    default_rpm: float
    # Structural resonances that faults tend to excite (Hz). Used as impact carriers.
    resonances: List[float]
    bearing: BearingGeometry
    gear_teeth: int  # 0 => no gearing (motor/pump/fan/compressor without gearbox)
    line_frequency: float  # electrical supply frequency (Hz), for motor faults
    icon: str
    # Failure modes that are physically plausible for this archetype.
    applicable_failures: List[str] = field(default_factory=list)


MACHINE_SPECS: Dict[str, MachineSpec] = {
    "motor": MachineSpec(
        id="motor",
        name="Electric Motor",
        description="Three-phase induction motor. Bearings, rotor balance and electrical health are the primary concerns.",
        default_rpm=1490.0,
        resonances=[2200.0, 4300.0, 7100.0],
        bearing=BearingGeometry(n_balls=9, ball_dia=7.94, pitch_dia=38.5, contact_ang=0.0),
        gear_teeth=0,
        line_frequency=50.0,
        icon="motor",
        applicable_failures=[
            "healthy", "bearing_defect", "rotor_imbalance", "shaft_misalignment",
            "looseness", "bent_shaft", "lubrication_degradation", "rotor_rub",
            "electrical_imbalance",
        ],
    ),
    "pump": MachineSpec(
        id="pump",
        name="Centrifugal Pump",
        description="Fluid-moving machine. Susceptible to cavitation, imbalance, bearing and seal/rub faults.",
        default_rpm=2950.0,
        resonances=[1800.0, 5200.0, 9000.0],
        bearing=BearingGeometry(n_balls=8, ball_dia=8.0, pitch_dia=40.0, contact_ang=0.0),
        gear_teeth=0,
        line_frequency=50.0,
        icon="pump",
        applicable_failures=[
            "healthy", "bearing_defect", "rotor_imbalance", "shaft_misalignment",
            "cavitation", "looseness", "bent_shaft", "lubrication_degradation", "rotor_rub",
        ],
    ),
    "fan": MachineSpec(
        id="fan",
        name="Industrial Fan / Blower",
        description="Large rotating impeller. Imbalance (fouling/erosion), looseness and bearing wear dominate.",
        default_rpm=980.0,
        resonances=[1200.0, 3400.0, 6100.0],
        bearing=BearingGeometry(n_balls=10, ball_dia=9.0, pitch_dia=48.0, contact_ang=0.0),
        gear_teeth=0,
        line_frequency=50.0,
        icon="fan",
        applicable_failures=[
            "healthy", "bearing_defect", "rotor_imbalance", "shaft_misalignment",
            "looseness", "bent_shaft", "lubrication_degradation",
        ],
    ),
    "gearbox": MachineSpec(
        id="gearbox",
        name="Gearbox",
        description="Speed/torque converter with meshing gears. Broken teeth, misalignment and bearing faults are key.",
        default_rpm=1470.0,
        resonances=[2600.0, 5800.0, 8800.0],
        bearing=BearingGeometry(n_balls=12, ball_dia=10.0, pitch_dia=62.0, contact_ang=0.0),
        gear_teeth=31,
        line_frequency=50.0,
        icon="gearbox",
        applicable_failures=[
            "healthy", "bearing_defect", "rotor_imbalance", "shaft_misalignment",
            "broken_gear_tooth", "looseness", "bent_shaft", "lubrication_degradation",
        ],
    ),
    "compressor": MachineSpec(
        id="compressor",
        name="Rotary Compressor",
        description="Gas compression unit. Bearing, imbalance, misalignment and looseness faults with strong thermal coupling.",
        default_rpm=3550.0,
        resonances=[2000.0, 4800.0, 9600.0],
        bearing=BearingGeometry(n_balls=11, ball_dia=8.5, pitch_dia=52.0, contact_ang=0.0),
        gear_teeth=0,
        line_frequency=60.0,
        icon="compressor",
        applicable_failures=[
            "healthy", "bearing_defect", "rotor_imbalance", "shaft_misalignment",
            "looseness", "bent_shaft", "lubrication_degradation", "rotor_rub",
        ],
    ),
}


# --------------------------------------------------------------------------- #
# Operating-mode presets (affect load / speed / noise ranges)
# --------------------------------------------------------------------------- #
OPERATING_MODES: Dict[str, Dict[str, float]] = {
    "idle":      {"load": 0.10, "speed_scale": 0.85, "noise_scale": 0.8},
    "nominal":   {"load": 0.55, "speed_scale": 1.00, "noise_scale": 1.0},
    "full_load": {"load": 0.95, "speed_scale": 1.00, "noise_scale": 1.2},
    "startup":   {"load": 0.40, "speed_scale": 0.70, "noise_scale": 1.5},
    "overload":  {"load": 1.15, "speed_scale": 0.98, "noise_scale": 1.4},
}

SENSOR_PLACEMENTS: List[str] = [
    "drive_end_radial",
    "non_drive_end_radial",
    "axial",
    "casing",
    "base",
]

# Default DSP configuration.
DEFAULT_SAMPLING_RATE = 25_600  # Hz — a classic condition-monitoring rate.
DEFAULT_DURATION = 1.0          # seconds
GRAVITY = 9.80665               # m/s^2


def machine_catalog() -> List[Dict]:
    """Return a JSON-serialisable machine catalogue for the API."""
    return [
        {
            "id": m.id,
            "name": m.name,
            "description": m.description,
            "default_rpm": m.default_rpm,
            "icon": m.icon,
            "gear_teeth": m.gear_teeth,
            "line_frequency": m.line_frequency,
            "applicable_failures": m.applicable_failures,
        }
        for m in MACHINE_SPECS.values()
    ]


def failure_catalog() -> List[Dict]:
    """Return a JSON-serialisable failure catalogue for the API."""
    return [
        {
            "id": s.id,
            "name": s.name,
            "description": s.description,
            "physics": s.physics,
            "signature": s.signature,
            "best_modality": s.best_modality,
            "severity_band": s.severity_band,
        }
        for s in FAILURE_SPECS.values()
    ]
