from pydantic import BaseModel


class ResponseValute(BaseModel):
    currency: str
    rate: float
