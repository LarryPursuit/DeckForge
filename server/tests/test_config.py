"""DATABASE_URL normalisation.

SQLAlchemy 2.1 maps a bare postgresql:// URL to the psycopg (v3) driver, but
requirements.txt installs psycopg2. The URL must name the driver explicitly or
the app fails to import on Render.
"""

import pytest

from app.config import _database_url

PSYCOPG2 = "postgresql+psycopg2://user:pw@host:5432/deckforge"


@pytest.mark.parametrize(
    "given",
    [
        "postgres://user:pw@host:5432/deckforge",  # what Render hands out
        "postgresql://user:pw@host:5432/deckforge",
        PSYCOPG2,
    ],
)
def test_postgres_urls_use_psycopg2(monkeypatch, given):
    monkeypatch.setenv("DATABASE_URL", given)
    assert _database_url() == PSYCOPG2


def test_other_urls_are_left_alone(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "sqlite:///other.db")
    assert _database_url() == "sqlite:///other.db"


def test_defaults_to_local_sqlite(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    assert _database_url() == "sqlite:///deckforge.db"
