from tests.replay import Replay


class PaymentTest(Replay):
    def test_delivery_and_success(self):
        self.assertEqual(
            self.replay(
                "assign 0 1", "receive 0 1 7 a 30", "inspect 0", "ok 0 1 7", "inspect 0"
            ),
            ["0 0 []", "8 30 [a]"],
        )

    def test_out_of_order(self):
        self.assertEqual(
            self.replay(
                "assign 0 1",
                "receive 0 1 0 a 20",
                "receive 0 1 1 b 10",
                "ok 0 1 1",
                "inspect 0",
                "ok 0 1 0",
                "inspect 0",
            ),
            ["0 10 [b]", "2 30 [a, b]"],
        )

    def test_retry(self):
        self.assertEqual(
            self.replay(
                "assign 2 1",
                "receive 2 1 9 a 11",
                "fail 2 1 9",
                "inspect 2",
                "ok 2 1 9",
                "inspect 2",
            ),
            ["0 0 []", "10 11 [a]"],
        )

    def test_duplicate_business_event(self):
        self.assertEqual(
            self.replay(
                "assign 0 1",
                "receive 0 1 0 a 3",
                "ok 0 1 0",
                "receive 0 1 1 a 3",
                "ok 0 1 1",
                "inspect 0",
            ),
            ["2 3 [a]"],
        )
