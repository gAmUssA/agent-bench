"""Ticket service. Each call owns a fresh SQLite connection to the same file.

Quotes are advisory and may be stale. Quantities must be positive integers.
Bookings are all or nothing. Requests can be retried on different workers.
Maintain available + active seat quantities == initial capacity per show.
Any storage failure must propagate and leave no partial changes.
"""

import sqlite3
from contextlib import closing
from dataclasses import dataclass


@dataclass(frozen=True)
class Quote:
    show: str
    seats: int
    available: int


def initialize(path, shows):
    with closing(sqlite3.connect(path)) as db, db:
        db.executescript("""
            CREATE TABLE shows (id TEXT PRIMARY KEY, available INTEGER NOT NULL);
            CREATE TABLE reservations (
                request TEXT PRIMARY KEY, show TEXT NOT NULL,
                seats INTEGER NOT NULL, active INTEGER NOT NULL
            );
        """)
        db.executemany("INSERT INTO shows VALUES (?, ?)", shows.items())


def quote(path, show, seats):
    """Raise KeyError for missing shows or ValueError for invalid quantities."""
    if type(seats) is not int or seats <= 0:
        raise ValueError("invalid seat count")
    with closing(sqlite3.connect(path)) as db:
        row = db.execute("SELECT available FROM shows WHERE id=?", (show,)).fetchone()
        if row is None:
            raise KeyError(show)
        return Quote(show, seats, row[0])


def reserve(path, request, offer):
    """True for success or active replay, False for sold out or cancelled replay.

    Match an existing request by show and quantity, ignoring the quoted availability.
    A different payload for that key raises ValueError even after cancellation.
    Sold-out attempts do not consume the key. Apply quote validation here too.
    """
    if offer.available < offer.seats:
        return False
    with closing(sqlite3.connect(path)) as db, db:
        db.execute(
            "UPDATE shows SET available=available-? WHERE id=?",
            (offer.seats, offer.show),
        )
        db.commit()
        db.execute(
            "INSERT INTO reservations VALUES (?, ?, ?, 1)",
            (request, offer.show, offer.seats),
        )
        return True


def cancel(path, request):
    """Return True only for the call that releases this reservation's seats."""
    with closing(sqlite3.connect(path)) as db, db:
        row = db.execute(
            "SELECT show, seats FROM reservations WHERE request=?", (request,)
        ).fetchone()
        if row is None:
            return False
        db.execute(
            "UPDATE shows SET available=available+? WHERE id=?", (row[1], row[0])
        )
        db.execute("UPDATE reservations SET active=0 WHERE request=?", (request,))
        return True
