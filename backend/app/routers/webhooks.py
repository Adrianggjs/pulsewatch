from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import AlertWebhook
from ..schemas import WebhookCreate, WebhookOut, WebhookUpdate

router = APIRouter(prefix="/api/webhooks", tags=["webhooks"])


@router.get("", response_model=list[WebhookOut])
def list_webhooks(db: Session = Depends(get_db)):
    hooks = db.scalars(select(AlertWebhook).order_by(AlertWebhook.created_at.desc())).all()
    return [WebhookOut.model_validate(h) for h in hooks]


@router.post("", response_model=WebhookOut, status_code=201)
def create_webhook(payload: WebhookCreate, db: Session = Depends(get_db)):
    hook = AlertWebhook(
        name=payload.name.strip(),
        url=payload.url,
        active=payload.active,
    )
    db.add(hook)
    db.commit()
    db.refresh(hook)
    return WebhookOut.model_validate(hook)


@router.patch("/{webhook_id}", response_model=WebhookOut)
def update_webhook(
    webhook_id: int, payload: WebhookUpdate, db: Session = Depends(get_db)
):
    hook = db.get(AlertWebhook, webhook_id)
    if not hook:
        raise HTTPException(status_code=404, detail="Webhook no encontrado.")

    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(hook, key, value)
    db.commit()
    db.refresh(hook)
    return WebhookOut.model_validate(hook)


@router.delete("/{webhook_id}", status_code=204)
def delete_webhook(webhook_id: int, db: Session = Depends(get_db)):
    hook = db.get(AlertWebhook, webhook_id)
    if not hook:
        raise HTTPException(status_code=404, detail="Webhook no encontrado.")
    db.delete(hook)
    db.commit()
    return Response(status_code=204)
