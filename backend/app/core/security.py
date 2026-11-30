from datetime import datetime, timedelta, timezone
from typing import Any

import bcrypt
import jwt
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import get_settings

bearer = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt(rounds=12)).decode()


def verify_password(password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(password.encode(), password_hash.encode())


def create_token(user_id: str, role: str, token_type: str, is_demo: bool) -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    if token_type == "access":
        exp = now + timedelta(minutes=settings.access_token_minutes)
    elif token_type == "refresh":
        exp = now + timedelta(days=settings.refresh_token_days)
    else:
        raise ValueError("unknown token type")
    payload = {
        "sub": user_id,
        "role": role,
        "typ": token_type,
        "demo": is_demo,
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_token(token: str, expected_type: str = "access") -> dict[str, Any]:
    settings = get_settings()
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
    except jwt.PyJWTError as exc:
        raise HTTPException(status_code=401, detail={"code": "unauthorized", "message": "Invalid or expired token"}) from exc
    if payload.get("typ") != expected_type:
        raise HTTPException(status_code=401, detail={"code": "unauthorized", "message": "Wrong token type"})
    return payload
