from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, Query

from app.config import get_settings


@dataclass(frozen=True)
class Pagination:
    page: int
    size: int

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.size


def pagination(
    page: Annotated[int, Query(ge=1, le=10_000, description="Номер страницы, с 1")] = 1,
    size: Annotated[int, Query(ge=1, le=get_settings().max_page_size, description="Записей на странице")] = 20,
) -> Pagination:
    return Pagination(page=page, size=size)


PaginationDep = Annotated[Pagination, Depends(pagination)]
