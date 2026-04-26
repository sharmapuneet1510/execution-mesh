from fastapi import APIRouter, Query
from fastapi.responses import FileResponse, JSONResponse
import os

router = APIRouter()

CLIENT_VERSION = "4.2.0"
# Path to the Python client file served for download
_CLIENT_PATH = os.path.join(os.path.dirname(__file__), "execplane_client.py")


@router.get("/version")
def client_version(client_version: str = Query(..., description="Current client version the agent is running")):
    """
    Check whether the agent's client is up to date.
    Returns latest version and a needs_update flag.
    """
    from packaging.version import Version
    try:
        needs_update = Version(client_version) < Version(CLIENT_VERSION)
    except Exception:
        needs_update = True

    return {
        "latest_version": CLIENT_VERSION,
        "client_version": client_version,
        "needs_update": needs_update,
        "download_url": "/api/client/download",
        "message": (
            f"Update available: {CLIENT_VERSION}"
            if needs_update
            else "Client is up to date"
        ),
    }


@router.get("/download")
def download_client():
    """Download the latest ExecPlane Python client."""
    if not os.path.exists(_CLIENT_PATH):
        return JSONResponse(status_code=404, content={"detail": "Client file not found"})
    return FileResponse(
        path=_CLIENT_PATH,
        media_type="text/x-python",
        filename="execplane_client.py",
    )
