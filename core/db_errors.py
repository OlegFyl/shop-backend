from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError

INTEGRITY_ERROR_MAP = {
    "ck_products_price_positive": {
        "status_code": 422,
        "detail": "Цена должна быть больше нуля",
    },
    "ck_products_stock_nonnegative": {
        "status_code": 422,
        "detail": "Остаток не может быть отрицательным",
    },
    "ck_products_purchase_count_nonnegative": {
        "status_code": 422,
        "detail": "Количество покупок не может быть отрицательным",
    },
}


def get_integrity_error_info(exc: IntegrityError):
    original_error = getattr(exc, "orig", None)
    diagnostic = getattr(original_error, "diag", None)
    constraint_name = getattr(diagnostic, "constraint_name", None)
    return constraint_name


def handle_integrity_error(exc: IntegrityError):
    constraint_name = get_integrity_error_info(exc)
    if constraint_name is None:
        raise exc
    error_info = INTEGRITY_ERROR_MAP.get(constraint_name)
    if error_info is not None:
        raise HTTPException(
            status_code=error_info["status_code"], detail=error_info["detail"]
        )
    raise exc
