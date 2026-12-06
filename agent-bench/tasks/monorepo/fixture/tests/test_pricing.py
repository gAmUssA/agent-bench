import unittest

from mono import bulk_discount_bp, decimals, format_minor, invoice_total, line_total, to_minor


class MoneyTest(unittest.TestCase):
    def test_usd(self):
        self.assertEqual(to_minor("12.5", "USD"), 1250)
        self.assertEqual(format_minor(123450, "USD"), "$1,234.50")

    def test_yen_has_no_decimals(self):
        self.assertEqual(decimals("JPY"), 0)
        self.assertEqual(to_minor("1500", "JPY"), 1500)
        self.assertEqual(format_minor(1500, "JPY"), "JPY 1,500")

    def test_too_many_digits(self):
        with self.assertRaises(ValueError):
            to_minor("1.234", "USD")
        with self.assertRaises(ValueError):
            to_minor("1.5", "JPY")


class TierTest(unittest.TestCase):
    def test_boundaries(self):
        self.assertEqual([bulk_discount_bp(q) for q in (1, 9, 10, 49, 50, 99, 100, 500)],
                         [0, 0, 500, 500, 1000, 1000, 1500, 1500])


class PricingTest(unittest.TestCase):
    def test_no_discount(self):
        self.assertEqual(line_total(250, 4, "USD"), 1000)

    def test_discount_rounds_half_up(self):
        # 3 * 10 = 30, less 5% = 28.5 -> 29
        self.assertEqual(line_total(3, 10, "USD"), 29)

    def test_invoice_with_tax(self):
        self.assertEqual(invoice_total([(1000, 2), (500, 1)], "USD", tax_bp=1000), 2750)


if __name__ == "__main__":
    unittest.main()
