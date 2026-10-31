"""Dependency-free request validation and shared-worker quota storage."""
import hashlib
import re
import sqlite3
import time
from contextlib import closing
from pathlib import Path


def read_env_file(path):
    """Read single-line .env settings without changing the process environment.

    Supports optional export, quoted values, comments, and Windows UTF-8 BOM.
    Values are literal: shell expansion and multiline values are not supported.
    """
    if not path.is_file():
        return {}
    settings = {}
    for number, line in enumerate(path.read_text(encoding="utf-8-sig").splitlines(), 1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        match = re.fullmatch(r"(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)", line)
        if not match:
            raise ValueError(f"Invalid .env setting on line {number}")
        name, value = match.groups()
        if value.startswith(("'", '"')):
            quoted = re.fullmatch(r"(['\"])(.*?)\1\s*(?:#.*)?", value)
            if not quoted:
                raise ValueError(f"Invalid .env quoted value on line {number}")
            value = quoted.group(2)
        else:
            value = re.sub(r"\s+#.*$", "", value).strip()
        settings[name] = value
    return settings


def validate_chat(data):
    if not isinstance(data, dict):
        raise ValueError("Please send a JSON object.")
    message, history = data.get("message"), data.get("history", [])
    if not isinstance(message, str) or not 1 <= len(message.strip()) <= 1000:
        raise ValueError("Please enter a message between 1 and 1,000 characters.")
    if not isinstance(history, list) or len(history) > 8 or len(history) % 2:
        raise ValueError("Invalid history. Please start a new chat.")
    for i, item in enumerate(history):
        if (not isinstance(item, dict)
                or item.get("role") != ("user" if i % 2 == 0 else "assistant")
                or not isinstance(item.get("content"), str)
                or not item["content"].strip()
                or len(item["content"]) > (1000 if i % 2 == 0 else 3000)):
            raise ValueError("Invalid history. Please start a new chat.")
    if sum(len(h["content"]) for h in history) > 8000:
        raise ValueError("Conversation is too long. Please start a new chat.")
    return message.strip(), [{"role": h["role"], "content": h["content"]} for h in history]


def reserve_request(config, address):
    """Atomic fixed-window quotas shared by Passenger workers on local disk."""
    path = Path(config["RATE_DB"])
    path.parent.mkdir(parents=True, exist_ok=True)
    now = int(time.time())
    client = hashlib.sha256(address.encode()).hexdigest()
    limits = [(client, 60, config["CLIENT_PER_MINUTE"]),
              ("global", 60, config["GLOBAL_PER_MINUTE"]),
              ("global", 86400, config["GLOBAL_PER_DAY"])]
    with closing(sqlite3.connect(path, timeout=3)) as db, db:
        db.execute("CREATE TABLE IF NOT EXISTS quota (key TEXT PRIMARY KEY, count INTEGER, expires INTEGER)")
        db.execute("BEGIN IMMEDIATE")
        db.execute("DELETE FROM quota WHERE expires <= ?", (now,))
        keys, retry = [], 0
        for identity, window, limit in limits:
            expires = (now // window + 1) * window
            key = f"{identity}:{window}:{now // window}"
            row = db.execute("SELECT count FROM quota WHERE key = ?", (key,)).fetchone()
            if row and row[0] >= limit:
                retry = max(retry, expires - now)
            keys.append((key, expires))
        if retry:
            return retry
        for key, expires in keys:
            db.execute("INSERT INTO quota VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count=count+1", (key, expires))
    return 0
