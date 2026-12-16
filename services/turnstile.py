import httpx

from core.config import settings

SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"


class TurnstileUnavailableError(Exception):
    """Cloudflare не ответил или вернул неожиданный ответ."""


async def verify_turnstile_token(token: str) -> bool:
    if not token or len(token) > 2048:
        return False

    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.post(
                SITEVERIFY_URL,
                data={
                    "secret": settings.turnstile_secret_key,
                    "response": token,
                },
            )
            response.raise_for_status()
            result = response.json()
    except (httpx.HTTPError, ValueError) as err:
        raise TurnstileUnavailableError from err

    if not isinstance(result, dict) or not isinstance(result.get("success"), bool):
        raise TurnstileUnavailableError("Cloudflare вернул неожиданный ответ")

    return result["success"]
