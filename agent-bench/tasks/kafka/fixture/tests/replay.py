import subprocess
import tempfile
import unittest


class Replay(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        cls.classes = tmp.name
        subprocess.run(
            [
                "javac",
                "--release",
                "17",
                "-proc:none",
                "-d",
                cls.classes,
                "Consumer.java",
                "tests/Store.java",
                "tests/Replay.java",
            ],
            check=True,
            timeout=30,
        )

    def replay(self, *commands):
        return subprocess.run(
            ["java", "-cp", self.classes, "Replay", *commands],
            text=True,
            capture_output=True,
            check=True,
            timeout=15,
        ).stdout.splitlines()
