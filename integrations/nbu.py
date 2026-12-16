from decimal import Decimal, InvalidOperation

import httpx


async def get_usd_rate():
    url = "https://bank.gov.ua/NBUStatService/v1/statdirectory/exchangeNew"
    params = {"valcode": "USD", "json": ""}
    async with httpx.AsyncClient(timeout=5.0) as client:
        response = await client.get(url, params=params)
        response.raise_for_status()
        data = response.json()
    if not isinstance(data, list) or not data:
        raise ValueError("Некорректный ответ НБУ")
    if not isinstance(data[0], dict) or "rate" not in data[0]:
        raise ValueError("В ответе НБУ отсутствует курс")
    try:
        rate = Decimal(str(data[0]["rate"]))
    except (InvalidOperation, ValueError, TypeError) as err:
        raise ValueError("Некорректное значение курса НБУ") from err
    if not rate.is_finite() or rate <= 0:
        raise ValueError("Курс НБУ должен быть конечным числом больше нуля")
    return rate
