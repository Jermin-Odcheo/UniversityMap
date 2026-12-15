"""Shared download and publication rules for national education datasets."""
import json
import os
import time
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile


def archive(name, url, timeout=90, pause=0):
    path = Path("scripts/cache/profiles") / name
    path.parent.mkdir(parents=True, exist_ok=True)
    if os.environ.get("UNIMAP_OFFLINE") == "1":
        if not path.is_file():
            raise FileNotFoundError(f"Offline mode requires {path}")
        return path
    if path.exists() and time.time() - path.stat().st_mtime <= 180 * 86400:
        return path
    tmp = path.with_suffix(path.suffix + ".tmp")
    try:
        with urlopen(url, timeout=timeout) as response:
            tmp.write_bytes(response.read())
        with ZipFile(tmp) as book:
            if book.testzip():
                raise ValueError(f"Corrupt archive: {name}")
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)
    time.sleep(pause)
    return path


def save_json(path, result):
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    tmp.replace(path)
