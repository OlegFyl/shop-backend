import re

import phonenumbers
from phonenumbers import NumberParseException


def validate_name_value(value):
    if not isinstance(value, str):
        raise ValueError("имя должено быть строкой без символов или цифр")
    value = value.strip()
    if not value:
        raise ValueError("Имя не может быть пустым")
    value = " ".join(value.split())
    if not re.fullmatch(r"[a-zA-Zа-яА-ЯіІїЇєЄґҐёЁ'’ -]+", value):
        raise ValueError("Имя содержит недопустимые символы")
    if not re.search(r"[a-zA-Zа-яА-ЯіІїЇєЄґҐёЁ]", value):
        raise ValueError("Имя должно содержать хотя бы одну букву")
    return value


def validate_category_name(value):
    if not isinstance(value, str):
        raise ValueError("Название должно быть строкой")
    value = " ".join(value.split())
    if not value:
        raise ValueError("Название не может быть пустым")
    if not re.fullmatch(r"[\w ,.&/()'’+-]+", value):
        raise ValueError("Название содержит недопустимые символы")
    if not re.search(r"[^\W\d_]", value):
        raise ValueError("Название должно содержать хотя бы одну букву")
    return value


def validate_username_value(value):
    if not isinstance(value, str):
        raise ValueError("Username должен быть строкой")
    value = value.strip()
    if not value:
        raise ValueError("Логин не может быть пустым")
    if not re.fullmatch(r"[a-zA-Z0-9_]+", value):
        raise ValueError("Логин содержит недопустимые символы")
    return value


def validator_password_value(value):
    if not isinstance(value, str):
        raise ValueError(
            "Пароль указан в неправильном формате или имеет лишние символы"
        )
    if not value:
        raise ValueError("Пароль не может быть пустым")
    if not re.search(r"[a-zA-Z]", value):
        raise ValueError("Пароль должен содержать латинские буквы")
    if not re.search(r"\d", value):
        raise ValueError("Пароль должен содержать цифры")
    return value


def validator_email_value(value):
    if value is None:
        return None
    if not isinstance(value, str):
        raise ValueError("email содержит недопустимые символы")
    value = value.strip()
    if not value:
        return None
    value = value.lower()
    return value


def validator_number_value(value):
    if not isinstance(value, str):
        raise ValueError("Номер телефона имеет недопустимые символы")
    try:
        value = phonenumbers.parse(value, "UA")
    except NumberParseException as err:
        raise ValueError("Номер телефона указан не верно") from err
    checked_number = phonenumbers.is_valid_number(value)
    if not checked_number:
        raise ValueError("Номер телефона указан не верно")
    formatted_number = phonenumbers.format_number(
        value, phonenumbers.PhoneNumberFormat.E164
    )
    return formatted_number


def validator_city_value(value):
    if value is None:
        return None
    if not isinstance(value, str):
        raise ValueError("поле имеет недопустимые символы")
    value = value.strip()
    value = " ".join(value.split())
    if not value:
        return None
    if not re.fullmatch(r"[a-zA-Zа-яА-ЯіІїЇєЄґҐёЁ -]+", value):
        raise ValueError("Поле имеет недопустимые символы")
    return value
