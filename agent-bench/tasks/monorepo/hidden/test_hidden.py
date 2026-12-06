import unittest

from mono import bulk_discount_bp, decimals, format_minor, invoice_total, line_total, to_minor


class HiddenTest(unittest.TestCase):
    def test_krw_and_unknown_currency(self):
        self.assertEqual(decimals("KRW"), 0)
        self.assertEqual(to_minor("-2500", "KRW"), -2500)
        self.assertEqual(decimals("CHF"), 2)

    def test_yen_line_with_discount(self):
        # 130 yen * 50 = 6500, less 10% = 5850 exactly
        self.assertEqual(line_total(130, 50, "JPY"), 5850)

    def test_half_up_on_even_floor(self):
        # 5 * 10 = 50, less 5% = 47.5 -> 48 ; 30 -> 28.5 -> 29 ; 10 * 10 -> 95 exactly
        self.assertEqual(line_total(5, 10, "USD"), 48)
        self.assertEqual(line_total(3, 10, "USD"), 29)
        self.assertEqual(line_total(10, 10, "USD"), 95)

    def test_tier_edges_in_pricing(self):
        self.assertEqual(line_total(100, 50, "USD"), 4500)    # 50 units: 10% off
        self.assertEqual(line_total(100, 100, "USD"), 8500)   # 100 units: 15% off

    def test_invoice_rounds_tax_once(self):
        # lines 1 * 1, three times: subtotal 3, tax 3 * 1500 / 10000 = 0.45 -> 0
        self.assertEqual(invoice_total([(1, 1), (1, 1), (1, 1)], "USD", tax_bp=1500), 3)

    def test_invoice_yen(self):
        self.assertEqual(invoice_total([(1000, 10)], "JPY", tax_bp=1000), 9500 + 950)


if __name__ == "__main__":
    unittest.main()
