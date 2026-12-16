import ipaddress
from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import (
    Field,
    StringConstraints,
    ValidationInfo,
    field_validator,
    model_validator,
)
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    redis_host: str
    redis_port: int = Field(ge=1, le=65535)
    db_name: str
    db_user: str
    db_password: str
    db_host: str
    db_port: int = Field(ge=1, le=65535)
    environment: Literal["development", "production"]
    frontend_url: str
    turnstile_secret_key: str
    test_db_name: str
    jwt_secret_key: Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=32),
    ]
    nova_poshta_api_key: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1)
    ]
    cors_origins: list[str]

    model_config = SettingsConfigDict(env_file=".env")

    @model_validator(mode="after")
    def validate_database_names(self):
        if self.db_name == self.test_db_name:
            raise ValueError("Основная и тестовая БД не должны совпадать")
        if self.environment == "production" and any(
            urlsplit(origin).hostname in ("localhost", "127.0.0.1")
            for origin in self.cors_origins
        ):
            raise ValueError("Не корректно заполненые данные CORS Origins")
        return self

    @field_validator("cors_origins", mode="after")
    @classmethod
    def validator_cors(cls, value):
        for item in value:
            url = urlsplit(item)
            if url.scheme not in ("http", "https"):
                raise ValueError("Разрешены только HTTP и HTTPS")
            if not url.hostname:
                raise ValueError("В CORS Origin хост указан некорректно")
            if url.path:
                raise ValueError("Путь в CORS Origin указан некорректно")
            if url.query or url.fragment:
                raise ValueError("В адресе CORS Origin есть лишные компоненты")
            try:
                port = url.port  # noqa: F841
            except ValueError as err:
                raise ValueError("В CORS Origin указан некорректный порт") from err
            if url.username or url.password:
                raise ValueError("Credentials в CORS Origin запрещены")
        return value

    @field_validator("frontend_url", mode="after")
    @classmethod
    def validate_frontend_url(cls, value: str, info: ValidationInfo) -> str:
        value = value.strip().rstrip("/")
        url = urlsplit(value)
        if url.scheme not in ("http", "https"):
            raise ValueError("Разрешены только HTTP и HTTPS")
        if not url.hostname:
            raise ValueError("В frontend_url хост указан некорректно")
        if url.path:
            raise ValueError("Путь в frontend_url указан некорректно")
        if url.query or url.fragment:
            raise ValueError("В адресе frontend_url есть лишние компоненты")
        if url.username or url.password:
            raise ValueError("Credentials в frontend_url запрещены")
        try:
            url.port  # noqa: B018
        except ValueError as err:
            raise ValueError("В frontend_url указан некорректный порт") from err
        environment = info.data.get("environment")
        if environment == "production":
            if url.scheme != "https":
                raise ValueError("В production разрешён только HTTPS")
            hostname = url.hostname.lower()
            if hostname.endswith(".localhost") or hostname == "localhost":
                raise ValueError("Localhost запрещён в production")
            try:
                ip = ipaddress.ip_address(hostname)
            except ValueError:
                ip = None
            if ip is not None and ip.is_loopback:
                raise ValueError("Loopback IP запрещён в production")
        return value


settings = Settings()  # type: ignore
