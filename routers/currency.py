from fastapi import APIRouter, Depends

from dependencies.redis import get_redis
from schemas.currency import ResponseValute
from services.currency import get_currency_service

router = APIRouter(prefix="/currency", tags=["Current"])


@router.get("/usd", response_model=ResponseValute)
async def get_current(redis=Depends(get_redis)):
    return await get_currency_service(redis)
