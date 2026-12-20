from fastapi import APIRouter, status
from pydantic import BaseModel

router = APIRouter(tags=["health"])


class Health(BaseModel):
    status: str


@router.get("/health", response_model=Health, status_code=status.HTTP_200_OK, summary="Проверка работоспособности")
def health() -> Health:
    return Health(status="ok")
