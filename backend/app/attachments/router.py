from fastapi import APIRouter, Depends, HTTPException, status, Query, UploadFile, File, Form
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database import get_db
from app.dependencies import get_current_user
from app.attachments import service, schemas, minio_service
from app.users.model import User
import uuid

router = APIRouter()

ALLOWED_CONTENT_TYPES = {
    "image/png", "image/jpeg", "image/gif", "image/webp",
    "application/pdf",
    "text/plain", "text/csv", "text/markdown",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/zip",
}
MAX_BYTES = 20 * 1024 * 1024  # 20 MB


@router.get("/attachments", response_model=List[schemas.AttachmentOut])
def list_attachments(
    work_item_id: uuid.UUID = Query(...),
    work_item_type: str = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.list_attachments(db, work_item_id, work_item_type)


@router.post("/attachments/upload", response_model=schemas.AttachmentOut, status_code=status.HTTP_201_CREATED)
async def upload_attachment(
    work_item_id: uuid.UUID = Form(...),
    work_item_type: str = Form(...),
    attachment_type: Optional[str] = Form(None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    content = await file.read()
    if len(content) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="File too large (max 20 MB)")
    ct = file.content_type or "application/octet-stream"
    if ct not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(status_code=415, detail=f"Unsupported file type: {ct}")

    try:
        object_key = minio_service.upload_file(content, file.filename or "upload", ct)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Storage error: {str(e)}")

    data = schemas.AttachmentCreate(
        work_item_id=work_item_id,
        work_item_type=work_item_type,
        filename=file.filename,
        file_url=object_key,
        attachment_type=attachment_type,
    )
    return service.create_attachment(db, data, current_user.id)


@router.get("/attachments/{attachment_id}/download")
def download_attachment(
    attachment_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from app.attachments.model import Attachment
    attachment = db.query(Attachment).filter(Attachment.id == attachment_id).first()
    if not attachment:
        raise HTTPException(status_code=404, detail="Attachment not found")
    if not attachment.file_url:
        raise HTTPException(status_code=404, detail="No file stored for this attachment")
    try:
        url = minio_service.get_presigned_url(attachment.file_url)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Storage error: {str(e)}")
    return RedirectResponse(url=url)


@router.delete("/attachments/{attachment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_attachment(
    attachment_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from app.attachments.model import Attachment
    attachment = db.query(Attachment).filter(Attachment.id == attachment_id).first()
    if attachment and attachment.file_url:
        minio_service.delete_object(attachment.file_url)
    service.delete_attachment(db, attachment_id)
