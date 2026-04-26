from minio import Minio
from minio.error import S3Error
from app.config import settings
import uuid
import io


def _client() -> Minio:
    return Minio(
        settings.MINIO_ENDPOINT,
        access_key=settings.MINIO_ACCESS_KEY,
        secret_key=settings.MINIO_SECRET_KEY,
        secure=settings.MINIO_SECURE,
    )


def ensure_bucket():
    client = _client()
    if not client.bucket_exists(settings.MINIO_BUCKET):
        client.make_bucket(settings.MINIO_BUCKET)


def upload_file(file_data: bytes, filename: str, content_type: str) -> str:
    """Upload bytes to MinIO and return the object key."""
    ensure_bucket()
    client = _client()
    ext = filename.rsplit(".", 1)[-1] if "." in filename else "bin"
    object_key = f"{uuid.uuid4()}.{ext}"
    client.put_object(
        settings.MINIO_BUCKET,
        object_key,
        io.BytesIO(file_data),
        length=len(file_data),
        content_type=content_type,
    )
    return object_key


def get_presigned_url(object_key: str, expires_seconds: int = 3600) -> str:
    """Return a pre-signed download URL valid for `expires_seconds`."""
    from datetime import timedelta
    client = _client()
    url = client.presigned_get_object(
        settings.MINIO_BUCKET,
        object_key,
        expires=timedelta(seconds=expires_seconds),
    )
    return url


def delete_object(object_key: str):
    client = _client()
    try:
        client.remove_object(settings.MINIO_BUCKET, object_key)
    except S3Error:
        pass
