"""Offline mail gateway. Callers share a durable receipt store across workers."""

import json
from dataclasses import dataclass


@dataclass(frozen=True)
class Notice:
    """Each distinct (tenant, order, kind, revision) deserves one delivery.

    Fields are case sensitive and may contain punctuation. The trace belongs
    to one queue attempt. It changes when a worker retries or redelivers.
    """

    tenant: str
    order: str
    kind: str
    revision: int
    trace: str

    def legacy_key(self):
        """Existing receipts from before the rollout must remain reusable."""
        return json.dumps([self.tenant, self.order, self.kind, self.revision])


class Gateway:
    def __init__(self, receipts, faults=()):
        self.receipts = receipts
        self.faults = iter(faults)
        self.calls = 0

    def send(self, key, notice):
        self.calls += 1
        fault = next(self.faults, None)
        if fault == "connect":
            raise TimeoutError("connection timed out")
        if fault == "invalid":
            raise ValueError("invalid recipient")
        receipt = self.receipts.setdefault(key, f"m{len(self.receipts) + 1}")
        if fault == "read":
            raise TimeoutError("response timed out")
        return receipt
