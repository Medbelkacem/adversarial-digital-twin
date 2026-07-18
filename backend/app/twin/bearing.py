"""
Rolling-element bearing kinematics.

Given the bearing geometry and shaft speed, computes the four characteristic
defect frequencies that dominate bearing diagnostics:

    BPFO  Ball Pass Frequency, Outer race
    BPFI  Ball Pass Frequency, Inner race
    BSF   Ball (roller) Spin Frequency
    FTF   Fundamental Train Frequency (cage)

Standard kinematic model (assuming pure rolling, no slip):

    FTF  = (f_r / 2) * (1 - (d/D) * cos(phi))
    BPFO = (n / 2)  * f_r * (1 - (d/D) * cos(phi))
    BPFI = (n / 2)  * f_r * (1 + (d/D) * cos(phi))
    BSF  = (D / (2d)) * f_r * (1 - (d/D)^2 * cos^2(phi))

where
    f_r  = shaft rotational frequency [Hz]
    n    = number of rolling elements
    d    = rolling-element diameter
    D    = pitch diameter
    phi  = contact angle [rad]
"""
from __future__ import annotations

import math
from dataclasses import dataclass

from app.core.constants import BearingGeometry


@dataclass(frozen=True)
class BearingFrequencies:
    ftf: float   # cage / fundamental train frequency [Hz]
    bpfo: float  # outer race [Hz]
    bpfi: float  # inner race [Hz]
    bsf: float   # ball spin [Hz]

    def as_dict(self) -> dict:
        return {
            "ftf": round(self.ftf, 3),
            "bpfo": round(self.bpfo, 3),
            "bpfi": round(self.bpfi, 3),
            "bsf": round(self.bsf, 3),
        }


def bearing_frequencies(geom: BearingGeometry, shaft_hz: float) -> BearingFrequencies:
    """Compute the four characteristic bearing defect frequencies."""
    ratio = geom.ball_dia / geom.pitch_dia
    cos_phi = math.cos(geom.contact_ang)
    n = geom.n_balls

    ftf = 0.5 * shaft_hz * (1.0 - ratio * cos_phi)
    bpfo = 0.5 * n * shaft_hz * (1.0 - ratio * cos_phi)
    bpfi = 0.5 * n * shaft_hz * (1.0 + ratio * cos_phi)
    # BSF as measured relative to a fixed frame (each element strikes a race twice
    # per spin, but the classic single-frequency form below is standard for
    # envelope analysis).
    bsf = (geom.pitch_dia / (2.0 * geom.ball_dia)) * shaft_hz * (1.0 - (ratio ** 2) * (cos_phi ** 2))

    return BearingFrequencies(ftf=ftf, bpfo=bpfo, bpfi=bpfi, bsf=bsf)
