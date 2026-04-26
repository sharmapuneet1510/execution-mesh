import io
import json
import uuid
from typing import List, Optional
import pandas as pd
from fastapi import HTTPException

from app.stories.schemas import BulkUploadRow, BulkValidateResponse, BulkRowError

REQUIRED_COLUMNS = ["business_title", "project_id"]
OPTIONAL_COLUMNS = [
    "epic_id",
    "priority",
    "criticality",
    "business_description",
    "business_summary",
    "business_acceptance_criteria",
    "business_notes",
    "business_objective",
    "business_actor",
    "business_value",
    "business_rules",
]

VALID_PRIORITIES = {"critical", "high", "medium", "low"}
VALID_CRITICALITIES = {"critical", "high", "medium", "low"}


def _validate_uuid(value: str, field: str) -> Optional[str]:
    """Return error message if invalid UUID, else None."""
    try:
        uuid.UUID(str(value))
        return None
    except (ValueError, AttributeError):
        return f"'{field}' is not a valid UUID: {value}"


def validate_rows(rows: List[dict]) -> List[BulkUploadRow]:
    validated = []
    for idx, row in enumerate(rows, start=1):
        errors = []
        # Required fields
        for col in REQUIRED_COLUMNS:
            if not row.get(col):
                errors.append(f"Missing required field: {col}")

        # UUID validations
        if row.get("project_id"):
            err = _validate_uuid(row["project_id"], "project_id")
            if err:
                errors.append(err)

        if row.get("epic_id"):
            err = _validate_uuid(row["epic_id"], "epic_id")
            if err:
                errors.append(err)

        # Enum validations
        if row.get("priority") and row["priority"].lower() not in VALID_PRIORITIES:
            errors.append(
                f"Invalid priority '{row['priority']}'. Must be one of: {VALID_PRIORITIES}"
            )

        if row.get("criticality") and row["criticality"].lower() not in VALID_CRITICALITIES:
            errors.append(
                f"Invalid criticality '{row['criticality']}'. Must be one of: {VALID_CRITICALITIES}"
            )

        validated.append(
            BulkUploadRow(
                row=idx,
                business_title=row.get("business_title", ""),
                project_id=str(row.get("project_id", "")),
                epic_id=str(row["epic_id"]) if row.get("epic_id") else None,
                priority=str(row["priority"]).lower() if row.get("priority") else None,
                criticality=str(row["criticality"]).lower() if row.get("criticality") else None,
                business_description=row.get("business_description"),
                business_summary=row.get("business_summary"),
                business_acceptance_criteria=row.get("business_acceptance_criteria"),
                errors=errors,
                is_valid=len(errors) == 0,
            )
        )
    return validated


def parse_csv(content: bytes) -> List[dict]:
    try:
        df = pd.read_csv(io.BytesIO(content))
        df.columns = [c.strip().lower().replace(" ", "_") for c in df.columns]
        # Check required columns
        missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
        if missing:
            raise HTTPException(
                status_code=400,
                detail=f"CSV missing required columns: {missing}",
            )
        # Replace NaN with None
        df = df.where(pd.notnull(df), None)
        return df.to_dict(orient="records")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse CSV: {str(e)}")


def parse_json(content: bytes) -> List[dict]:
    try:
        data = json.loads(content)
        if isinstance(data, dict) and "stories" in data:
            data = data["stories"]
        if not isinstance(data, list):
            raise HTTPException(
                status_code=400, detail="JSON must be a list or object with 'stories' key"
            )
        return data
    except json.JSONDecodeError as e:
        raise HTTPException(status_code=400, detail=f"Invalid JSON: {str(e)}")


def bulk_validate(content: bytes, content_type: str) -> BulkValidateResponse:
    if "csv" in content_type or content_type == "text/plain":
        rows = parse_csv(content)
    elif "json" in content_type:
        rows = parse_json(content)
    else:
        # Try CSV first, then JSON
        try:
            rows = parse_csv(content)
        except HTTPException:
            rows = parse_json(content)

    validated = validate_rows(rows)
    valid_rows = [r for r in validated if r.is_valid]
    invalid_rows = [r for r in validated if not r.is_valid]
    flat_errors = [
        BulkRowError(row=r.row, message=msg)
        for r in invalid_rows
        for msg in r.errors
    ]
    valid_count = len(valid_rows)
    return BulkValidateResponse(
        total=len(validated),
        valid=valid_count,
        invalid=len(invalid_rows),
        valid_count=valid_count,
        error_count=len(invalid_rows),
        rows=validated,
        valid_rows=valid_rows,
        errors=flat_errors,
    )
