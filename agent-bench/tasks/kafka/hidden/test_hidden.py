from tests.replay import Replay


class RecoveryTest(Replay):
    def test_sparse_prefix(self):
        self.assertEqual(
            self.replay(
                "assign 1 4",
                "receive 1 4 3 a 2",
                "receive 1 4 9 b 4",
                "receive 1 4 17 c 8",
                "ok 1 4 17",
                "ok 1 4 3",
                "inspect 1",
                "ok 1 4 9",
                "inspect 1",
            ),
            ["4 10 [a, c]", "18 14 [a, b, c]"],
        )

    def test_same_offsets_different_partitions(self):
        self.assertEqual(
            self.replay(
                "assign 0 1",
                "receive 0 1 4 a 5",
                "assign 1 2",
                "receive 1 2 4 b -2",
                "ok 1 2 4",
                "inspect 0",
                "inspect 1",
                "ok 0 1 4",
                "inspect 0",
            ),
            ["0 -2 [b]", "5 -2 [b]", "5 3 [a, b]"],
        )

    def test_revocation_is_local(self):
        self.assertEqual(
            self.replay(
                "assign 0 7",
                "assign 1 7",
                "receive 0 7 0 a 9",
                "receive 1 7 0 b 5",
                "revoke 0 7",
                "ok 0 7 0",
                "ok 1 7 0",
                "inspect 0",
                "inspect 1",
            ),
            ["0 5 [b]", "1 5 [b]"],
        )

    def test_stale_callbacks(self):
        self.assertEqual(
            self.replay(
                "assign 0 1",
                "receive 0 1 4 a 8",
                "assign 0 2",
                "receive 0 2 4 a 8",
                "ok 0 1 4",
                "inspect 0",
                "revoke 0 1",
                "ok 0 2 4",
                "inspect 0",
            ),
            ["0 0 []", "5 8 [a]"],
        )

    def test_restart_with_uncommitted_success(self):
        self.assertEqual(
            self.replay(
                "assign 3 1",
                "receive 3 1 0 a 2",
                "receive 3 1 8 b 9",
                "ok 3 1 8",
                "restart",
                "inspect 3",
                "assign 3 2",
                "receive 3 2 0 a 2",
                "receive 3 2 8 b 9",
                "ok 3 2 0",
                "inspect 3",
                "ok 3 2 8",
                "inspect 3",
            ),
            ["0 9 [b]", "1 11 [a, b]", "9 11 [a, b]"],
        )

    def test_cross_partition_duplicate(self):
        self.assertEqual(
            self.replay(
                "assign 0 2",
                "receive 0 2 6 a 40",
                "ok 0 2 6",
                "restart",
                "assign 1 3",
                "receive 1 3 1 a 40",
                "inspect 1",
                "ok 1 3 1",
                "inspect 1",
            ),
            ["0 40 [a]", "2 40 [a]"],
        )

    def test_unknown_and_late(self):
        self.assertEqual(
            self.replay(
                "receive 0 2 0 a 2",
                "ok 0 2 0",
                "assign 0 3",
                "ok 0 3 1",
                "receive 0 2 1 b 1",
                "ok 0 2 1",
                "inspect 0",
                "revoke 0 3",
                "receive 0 3 4 c 3",
                "ok 0 3 4",
                "inspect 0",
            ),
            ["0 0 []", "0 0 []"],
        )

    def test_duplicate_delivery_and_failed_gap(self):
        self.assertEqual(
            self.replay(
                "assign 0 1",
                "receive 0 1 0 a 1",
                "receive 0 1 3 b 2",
                "fail 0 1 0",
                "ok 0 1 3",
                "receive 0 1 3 b 2",
                "fail 0 1 3",
                "inspect 0",
                "ok 0 1 0",
                "ok 0 1 3",
                "inspect 0",
            ),
            ["0 2 [b]", "4 3 [a, b]"],
        )

    def test_committed_replay_and_long_offsets(self):
        self.assertEqual(
            self.replay(
                "assign 0 1",
                "receive 0 1 9000000000 a 5000000000",
                "ok 0 1 9000000000",
                "restart",
                "assign 0 2",
                "receive 0 2 9000000000 a 5000000000",
                "receive 0 2 9000000005 b -1",
                "ok 0 2 9000000005",
                "inspect 0",
            ),
            ["9000000006 4999999999 [a, b]"],
        )
