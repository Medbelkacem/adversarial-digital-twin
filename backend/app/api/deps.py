"""FastAPI dependencies (auth). Auth is optional-by-default for the demo."""
from __future__ import annotations

from typing import Optional

from fastapi import Depends, Header, HTTPException, status

from app.core.security import decode_access_token


def get_current_user(authorization: Optional[str] = Header(default=None)) -> Optional[dict]:
    """
    Soft auth: if a Bearer token is present it is validated and the claims are
    returned; if absent, we return None (public/demo access). Endpoints that must
    be protected use `require_user`.
    """
    if not authorization:
        return None
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        return None
    return decode_access_token(token)


def require_user(user: Optional[dict] = Depends(get_current_user)) -> dict:
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED,
                            detail="Authentication required")
    return user


def require_role(*roles: str):
    def _dep(user: dict = Depends(require_user)) -> dict:
        if user.get("role") not in roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,
                                detail=f"Requires role in {roles}")
        return user
    return _dep
