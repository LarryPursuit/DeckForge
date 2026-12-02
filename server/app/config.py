import os
from datetime import timedelta


PSYCOPG2_SCHEME = "postgresql+psycopg2://"


def _database_url() -> str:
    """Read DATABASE_URL, pinning Postgres URLs to the psycopg2 driver.

    Render hands out postgres:// URLs. SQLAlchemy 2.1 maps a bare postgresql://
    to the psycopg (v3) driver, but requirements.txt installs psycopg2, so the
    driver is named explicitly.
    """
    url = os.getenv("DATABASE_URL", "sqlite:///deckforge.db")
    for scheme in ("postgres://", "postgresql://"):
        if url.startswith(scheme):
            return PSYCOPG2_SCHEME + url[len(scheme):]
    return url


class Config:
    SQLALCHEMY_DATABASE_URI = _database_url()
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JSON_SORT_KEYS = False

    # No fallback on purpose: the app refuses to start without a real secret.
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=int(os.getenv("JWT_HOURS", "8")))

    # Login/signup attempts allowed per IP address.
    RATELIMIT_ENABLED = True
    RATELIMIT_STORAGE_URI = os.getenv("RATELIMIT_STORAGE_URI", "memory://")
    AUTH_RATE_LIMIT = os.getenv("AUTH_RATE_LIMIT", "10 per minute")
    # Render sits behind a proxy; trust one X-Forwarded-For hop so limits are per user, not per proxy.
    TRUST_PROXY = os.getenv("TRUST_PROXY") == "1"

    CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")

    SCRYFALL_BASE_URL = os.getenv("SCRYFALL_BASE_URL", "https://api.scryfall.com")
    SCRYFALL_USER_AGENT = os.getenv("SCRYFALL_USER_AGENT", "Deckforge/0.1 (student project)")
    # Set SCRYFALL_MODE=fake to run fully offline against a small built-in card list.
    SCRYFALL_MODE = os.getenv("SCRYFALL_MODE", "live")
    CARD_CACHE_HOURS = int(os.getenv("CARD_CACHE_HOURS", "24"))


class TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    JWT_SECRET_KEY = "test-secret-key-that-is-long-enough-32b"
    SCRYFALL_MODE = "live"  # tests mock HTTP with `responses`
    RATELIMIT_ENABLED = False  # one test turns it back on
