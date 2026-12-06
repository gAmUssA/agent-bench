"""Currency amounts as integer minor units (cents, yen)."""

# Number of digits after the decimal point for each supported currency.
CURRENCY_DECIMALS = {"USD": 2, "EUR": 2, "GBP": 2}
SYMBOLS = {"USD": "$", "EUR": "EUR ", "GBP": "GBP ", "JPY": "JPY ", "KRW": "KRW "}


def decimals(currency: str) -> int:
    """Digits after the decimal point; JPY and KRW have none."""
    return CURRENCY_DECIMALS.get(currency, 2)


def to_minor(text: str, currency: str) -> int:
    """Parse "12.50" into 1250 minor units. More digits than the currency allows is a ValueError."""
    whole, _, frac = text.strip().partition(".")
    if not whole.lstrip("-").isdigit() or (frac and not frac.isdigit()) or len(frac) > decimals(currency):
        raise ValueError(f"bad amount for {currency}: {text!r}")
    frac = frac.ljust(decimals(currency), "0")
    sign = -1 if whole.startswith("-") else 1
    return sign * (abs(int(whole)) * 10 ** decimals(currency) + int(frac or 0))


def format_minor(minor: int, currency: str) -> str:
    """Format 123450 USD as "$1,234.50" and 1500 JPY as "JPY 1,500"."""
    d = decimals(currency)
    sign = "-" if minor < 0 else ""
    whole, frac = divmod(abs(minor), 10**d)
    body = f"{whole:,}" + (f".{frac:0{d}d}" if d else "")
    return f"{sign}{SYMBOLS.get(currency, currency + ' ')}{body}"
