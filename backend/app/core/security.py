"""
Authentication primitives: password hashing (stdlib PBKDF2) and JWT issuing.

Uses only the standard library for hashing so there is no hard dependency on
native crypto wheels, and PyJWT for tokens (with a small HMAC fallback if PyJWT
is unavailable) — keeping the service installable and runnable everywhere.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import time
from typing import Optional

from app.config import settings

try:
    import jwt as _pyjwt  # PyJWT
    _HAS_JWT = True
except Exception:  # pragma: no cover
    _HAS_JWT = False


# --------------------------------------------------------------------------- #
# Password hashing (PBKDF2-HMAC-SHA256)
# --------------------------------------------------------------------------- #
def hash_password(password: str, *, iterations: int = 200_000) -> str:
    salt = os.urandom(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, iterations)
    return f"pbkdf2${iterations}${salt.hex()}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algo, iters, salt_hex, hash_hex = stored.split("$")
        if algo != "pbkdf2":
            return False
        dk = hashlib.pbkdf2_hmac("sha256", password.encode(),
                                 bytes.fromhex(salt_hex), int(iters))
        return hmac.compare_digest(dk.hex(), hash_hex)
    except Exception:
        return False


# --------------------------------------------------------------------------- #
# JWT
# --------------------------------------------------------------------------- #
def create_access_token(subject: str, role: str = "engineer",
                        factory_id: Optional[int] = None) -> str:
    now = int(time.time())
    payload = {
        "sub": subject, "role": role, "factory_id": factory_id,
        "iat": now, "exp": now + settings.jwt_expiry_minutes * 60,
    }
    if _HAS_JWT:
        return _pyjwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)
    return _fallback_encode(payload)


def decode_access_token(token: str) -> Optional[dict]:
    if _HAS_JWT:
        try:
            return _pyjwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
        except Exception:
            return None
    return _fallback_decode(token)


# --- Minimal HS256 JWT fallback (no external dep) --------------------------- #
def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def _b64d(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def _fallback_encode(payload: dict) -> str:  # pragma: no cover - only without PyJWT
    header = {"alg": "HS256", "typ": "JWT"}
    seg = f"{_b64(json.dumps(header).encode())}.{_b64(json.dumps(payload).encode())}"
    sig = hmac.new(settings.jwt_secret.encode(), seg.encode(), hashlib.sha256).digest()
    return f"{seg}.{_b64(sig)}"


def _fallback_decode(token: str) -> Optional[dict]:  # pragma: no cover
    try:
        h, p, s = token.split(".")
        seg = f"{h}.{p}"
        expected = hmac.new(settings.jwt_secret.encode(), seg.encode(), hashlib.sha256).digest()
        if not hmac.compare_digest(_b64(expected), s):
            return None
        payload = json.loads(_b64d(p))
        if payload.get("exp", 0) < time.time():
            return None
        return payload
    except Exception:
        return None
