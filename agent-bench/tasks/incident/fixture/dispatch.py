"""Send a notice under the current rollout settings."""

import json
from dataclasses import replace
from pathlib import Path

from gateway import Gateway, Notice

SETTINGS = json.loads(Path(__file__).with_name("rollout.json").read_text())["current"]


def deliver(gateway: Gateway, notice: Notice, attempts=SETTINGS["attempts"]):
    """Return the receipt. Retry only timeouts up to attempts total calls.

    Reject nonpositive budgets before sending and propagate the last failure
    if the budget runs out. Queue replays can arrive at another worker.
    """
    if attempts <= 0:
        raise ValueError("no attempts")
    for index in range(attempts):
        attempt = replace(notice, trace=f"{notice.trace}.{index}")
        key = (
            attempt.trace if SETTINGS["key_source"] == "trace" else notice.legacy_key()
        )
        try:
            return gateway.send(key, attempt)
        except TimeoutError:
            if index + 1 == attempts:
                raise
