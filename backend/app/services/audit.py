import hashlib
import json

from sqlalchemy.orm import Session

from app.models.entities import AuditEvent


def canonical(payload: dict) -> str:
    return json.dumps(payload, sort_keys=True, separators=(",", ":"), default=str)


def append_audit(db: Session, actor_id: str | None, action: str, target_type: str, target_id: str, payload: dict) -> AuditEvent:
    last = db.query(AuditEvent).order_by(AuditEvent.seq.desc()).first()
    prev = last.event_hash if last else "GENESIS"
    body = {
        "actor_id": actor_id,
        "action": action,
        "target_type": target_type,
        "target_id": target_id,
        "payload": payload,
        "prev_hash": prev,
    }
    digest = hashlib.sha256(canonical(body).encode()).hexdigest()
    row = AuditEvent(
        actor_id=actor_id,
        action=action,
        target_type=target_type,
        target_id=target_id,
        payload=payload,
        prev_hash=prev,
        event_hash=digest,
    )
    db.add(row)
    db.flush()
    return row


def verify_audit(db: Session) -> dict:
    prev = "GENESIS"
    checked = 0
    for row in db.query(AuditEvent).order_by(AuditEvent.seq.asc()):
        body = {
            "actor_id": row.actor_id,
            "action": row.action,
            "target_type": row.target_type,
            "target_id": row.target_id,
            "payload": row.payload,
            "prev_hash": row.prev_hash,
        }
        digest = hashlib.sha256(canonical(body).encode()).hexdigest()
        if row.prev_hash != prev or digest != row.event_hash:
            return {"ok": False, "checked": checked, "failed_seq": row.seq}
        prev = row.event_hash
        checked += 1
    return {"ok": True, "checked": checked, "failed_seq": None}
