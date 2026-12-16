from enum import Enum


class DeliveryProvider(str, Enum):
    NOVA_POSHTA = "nova_poshta"
    UKRPOSHTA = "ukrposhta"


class DeliveryType(str, Enum):
    WAREHOUSE = "warehouse"
    POSTOMAT = "postomat"
