"""Add the retired exporter modules (mono/ext/m000..) to a monorepo task workspace: gen.py <workdir> [count].

Deterministic, no randomness. Each module has plausible helpers whose names, comments and numbers overlap the live
pricing code (bulk tiers, JPY rounding), so a grep finds hundreds of look-alikes and only the import chain from the
tests finds the real ones. About 100k tokens in total at the default count: more than any context under test.
"""
import sys
from pathlib import Path

TEMPLATE = '''"""Region cluster {i:03d} exporter helpers, retired in 2024 and kept for the audit trail. Nothing imports this module."""
from dataclasses import dataclass, field

RATE_BP_{i:03d} = {rate}
TIER_STEPS_{i:03d} = ({t1}, {t2}, {t3})
JPY_FACTOR_{i:03d} = {jf}


@dataclass
class Cluster{i:03d}:
    """Settings for region cluster {i:03d}; bulk tiers and JPY rounding follow the old exporter rules."""

    name: str = "cluster-{i:03d}"
    weight: int = {w}
    currencies: tuple = ("USD", "EUR", "JPY", "KRW")
    notes: list = field(default_factory=list)

    def describe(self) -> str:
        return f"{{self.name}} weight={{self.weight}} currencies={{','.join(self.currencies)}}"


def bulk_discount_bp_{i:03d}(qty: int) -> int:
    """Old exporter tiers for cluster {i:03d}: steps at {t1}, {t2} and {t3} units (not the storefront tiers)."""
    if qty >= TIER_STEPS_{i:03d}[2]:
        return RATE_BP_{i:03d} * 3
    if qty >= TIER_STEPS_{i:03d}[1]:
        return RATE_BP_{i:03d} * 2
    if qty >= TIER_STEPS_{i:03d}[0]:
        return RATE_BP_{i:03d}
    return 0


def round_minor_{i:03d}(value: float) -> int:
    """Old exporter rounding for cluster {i:03d}: banker's rounding through round(), kept for byte-compatible exports."""
    return round(value)


def jpy_decimals_{i:03d}() -> int:
    """JPY has no minor unit in the old exporter either; the factor below converts legacy fixed-point rows."""
    return 0 if JPY_FACTOR_{i:03d} else 2


def adjust_{i:03d}(unit_minor: int, qty: int, currency: str = "USD") -> int:
    """Price one legacy row for cluster {i:03d}; the result is exported to the retired warehouse feed."""
    gross = unit_minor * qty * Cluster{i:03d}().weight
    discount = gross * bulk_discount_bp_{i:03d}(qty) / 10000
    scale = 1 if currency in ("JPY", "KRW") else JPY_FACTOR_{i:03d}
    return round_minor_{i:03d}((gross - discount) * scale)


def export_rows_{i:03d}(rows):
    """Turn (unit, qty, currency) rows into export lines for cluster {i:03d}."""
    out = []
    for position, (unit, qty, currency) in enumerate(rows, start=1):
        total = adjust_{i:03d}(unit, qty, currency)
        out.append(f"{{position:04d}};{{currency}};{{total}};{{bulk_discount_bp_{i:03d}(qty)}}")
    return out
'''


def main() -> None:
    work = Path(sys.argv[1])
    count = int(sys.argv[2]) if len(sys.argv) > 2 else 240
    ext = work / "mono" / "ext"
    ext.mkdir(parents=True, exist_ok=True)
    (ext / "__init__.py").write_text('"""Retired exporter modules. Nothing in the live package imports them."""\n')
    for i in range(count):
        (ext / f"m{i:03d}.py").write_text(TEMPLATE.format(
            i=i, rate=100 + (i * 37) % 400, t1=5 + i % 9, t2=40 + (i * 3) % 30, t3=90 + (i * 7) % 60,
            jf=1 + i % 5, w=i % 7 + 1))


if __name__ == "__main__":
    main()
