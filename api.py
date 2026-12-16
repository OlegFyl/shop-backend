import asyncio
import logging
from contextlib import asynccontextmanager

import redis.asyncio as redis
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from core.config import settings
from routers.auth import router as auth_router
from routers.categories import router as categories_router
from routers.currency import router as current_router
from routers.customers import router as customers_router
from routers.novaposhta import router as novaposht_router
from routers.orders import router as orders_router
from routers.products import router as products_router
from services.currency_worker import currency_background_worker
from services.products import BASE_DIR

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.redis = redis.Redis(
        host=settings.redis_host,
        port=settings.redis_port,
        decode_responses=True,
        socket_connect_timeout=1.0,
        socket_timeout=1.0,
    )
    app.state.currency_task = asyncio.create_task(
        currency_background_worker(app.state.redis)
    )
    yield
    app.state.currency_task.cancel()
    try:
        await app.state.currency_task
    except asyncio.CancelledError:
        logger.info("Фоновая задача обновления курсав Redis завершила работу")
    await app.state.redis.aclose()


app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.mount("/media", StaticFiles(directory=BASE_DIR / "media"), name="media")


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception(f"Неожиданная ошибка на {request.url}", exc_info=exc)

    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


logging.basicConfig(level=logging.INFO)

app.include_router(products_router)
app.include_router(customers_router)
app.include_router(orders_router)
app.include_router(auth_router)
app.include_router(current_router)
app.include_router(novaposht_router)
app.include_router(categories_router)
