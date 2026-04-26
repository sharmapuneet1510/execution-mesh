from sqlalchemy.orm import Session
from fastapi import HTTPException
from app.attachments.model import Attachment
from app.attachments.schemas import AttachmentCreate
import uuid


def list_attachments(db: Session, work_item_id: uuid.UUID, work_item_type: str):
    return (
        db.query(Attachment)
        .filter(
            Attachment.work_item_id == work_item_id,
            Attachment.work_item_type == work_item_type,
        )
        .all()
    )


def create_attachment(db: Session, data: AttachmentCreate, uploaded_by: uuid.UUID):
    attachment = Attachment(
        work_item_id=data.work_item_id,
        work_item_type=data.work_item_type,
        filename=data.filename,
        file_url=data.file_url,
        attachment_type=data.attachment_type,
        uploaded_by=uploaded_by,
    )
    db.add(attachment)
    db.commit()
    db.refresh(attachment)
    return attachment


def delete_attachment(db: Session, attachment_id: uuid.UUID):
    attachment = db.query(Attachment).filter(Attachment.id == attachment_id).first()
    if not attachment:
        raise HTTPException(status_code=404, detail="Attachment not found")
    db.delete(attachment)
    db.commit()
