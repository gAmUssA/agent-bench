"""Invoices."""
from .pricing import line_total


def invoice_total(lines, currency: str, tax_bp: int = 0) -> int:
    """Sum of the line totals plus tax. Tax is the subtotal times tax_bp / 10000 rounded half up,
    computed once on the subtotal, never per line."""
    subtotal = sum(line_total(unit, qty, currency) for unit, qty in lines)
    tax = (subtotal * tax_bp * 2 + 10000) // 20000
    return subtotal + tax
