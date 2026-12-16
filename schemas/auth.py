from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    field_validator,
    model_validator,
)

from schemas.validator import (
    validate_name_value,
    validate_username_value,
    validator_city_value,
    validator_email_value,
    validator_number_value,
    validator_password_value,
)


class UserRegister(BaseModel):
    name: str = Field(min_length=3, max_length=100)
    email: EmailStr | None = Field(default=None)
    phone: str
    username: str = Field(max_length=30, min_length=3)
    password: str = Field(min_length=8, max_length=128)
    captcha_token: str = Field(min_length=1, max_length=2048)
    city: str | None = Field(default=None, max_length=100)

    @field_validator("name", mode="before")
    @classmethod
    def validate_name(cls, value):
        return validate_name_value(value)

    @field_validator("username", mode="before")
    @classmethod
    def validate_username(cls, value):
        return validate_username_value(value)

    @field_validator("password", mode="before")
    @classmethod
    def validator_password(cls, value):
        return validator_password_value(value)

    @field_validator("email", mode="before")
    @classmethod
    def validator_email(cls, value):
        return validator_email_value(value)

    @field_validator("phone", mode="before")
    @classmethod
    def validator_number(cls, value):
        return validator_number_value(value)

    @field_validator("city", mode="before")
    @classmethod
    def validator_city(cls, value):
        return validator_city_value(value)


class UserRegisterResponse(BaseModel):
    message: str
    username: str
    access_token: str
    refresh_token: str
    token_type: str


class UserLogin(BaseModel):
    login: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=128)
    captcha_token: str = Field(min_length=1, max_length=2048)


class UserStatusUpdate(BaseModel):
    is_active: bool


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str


class ResponseUserName(BaseModel):
    username: str


class RefreshTokenRequest(BaseModel):
    refresh_token: str


class RefreshTokenResponse(BaseModel):
    access_token: str
    token_type: str
    refresh_token: str


class CustomerAdminResponse(BaseModel):
    name: str
    phone: str
    email: str | None
    city: str | None

    model_config = ConfigDict(from_attributes=True)


class UserResponse(BaseModel):
    id: int
    username: str
    role: str
    customer_id: int | None
    customer: CustomerAdminResponse | None
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class PasswordResetConfirm(BaseModel):
    token: str = Field(min_length=20, max_length=200)
    new_password: str = Field(min_length=8, max_length=128)

    @field_validator("new_password", mode="before")
    @classmethod
    def validator_password(cls, value):
        if value is None:
            raise ValueError("Новый пароль не корректный!")
        return validator_password_value(value)


class ChangePassword(BaseModel):
    current_password: str = Field(max_length=128)
    new_password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(max_length=128)

    @field_validator("new_password", mode="before")
    @classmethod
    def validator_new_password(cls, value):
        if value is None:
            raise ValueError("Поле не должно быть пустым")
        return validator_password_value(value)

    @model_validator(mode="after")
    def validate_passwords_match(self):
        if self.new_password != self.confirm_password:
            raise ValueError("Новые пароли не совпадают")
        if self.new_password == self.current_password:
            raise ValueError("Новый пароль должен отличаться от текущего")
        return self

    @field_validator("current_password", mode="before")
    @classmethod
    def validate_current_password(cls, value):
        if not isinstance(value, str) or not value:
            raise ValueError("Текущий пароль не должен быть пустым")
        return value


class UserProfileUpdate(BaseModel):
    name: str | None = None
    email: EmailStr | None = None
    phone: str | None = None
    city: str | None = None

    @field_validator("phone", "name", mode="before")
    @classmethod
    def validator_not_null(cls, value):
        if value is None:
            raise ValueError("Значение не может быть null")
        return value

    @field_validator("name", mode="before")
    @classmethod
    def validator_name(cls, value):
        return validate_name_value(value)

    @field_validator("email", mode="before")
    @classmethod
    def validator_email(cls, value):
        return validator_email_value(value)

    @field_validator("phone", mode="before")
    @classmethod
    def validator_phone(cls, value):
        return validator_number_value(value)

    @field_validator("city", mode="before")
    @classmethod
    def validator_city(cls, value):
        return validator_city_value(value)
