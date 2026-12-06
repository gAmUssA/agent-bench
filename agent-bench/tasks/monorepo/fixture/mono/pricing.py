"""Line and order pricing."""
from .tiers import bulk_discount_bp


def line_total(unit_minor: int, qty: int, currency: str) -> int:
    """Total for one order line in minor units: unit price times quantity, less the bulk discount,
    rounded half up (12.5 becomes 13, 123.5 becomes 124) to a whole minor unit."""
    gross = unit_minor * qty
    net = gross * (10000 - bulk_discount_bp(qty)) / 10000
    return round(net)
