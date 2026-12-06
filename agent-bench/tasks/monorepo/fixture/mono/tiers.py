"""Bulk discount tiers."""


def bulk_discount_bp(qty: int) -> int:
    """Discount in basis points: 10 or more units 500, 50 or more 1000, 100 or more 1500, otherwise 0."""
    if qty > 100:
        return 1500
    if qty > 50:
        return 1000
    if qty > 10:
        return 500
    return 0
