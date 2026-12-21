"""Multi-scraper installation and preference manager stored under backend/scrapers/."""

from datetime import datetime, timezone
import io
import json
import os
from pathlib import Path
import re
import shutil
from typing import Any, Dict, Optional
import urllib.request
import zipfile

from jobscrap.core.session import is_safe_url

BACKEND_ROOT = Path(__file__).resolve().parent
SCRAPERS_DIR = BACKEND_ROOT / "scrapers"
REGISTRY_PATH = SCRAPERS_DIR / "registry.json"
OFFICIAL_JOBSCRAP_REPO = "https://github.com/bytebldr/jobscrap"

_SAFE_ID_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{0,47}$")


def _ensure_dir() -> None:
    SCRAPERS_DIR.mkdir(parents=True, exist_ok=True)


def _sanitize_id(raw_id: str) -> str:
    slug = re.sub(r"[^a-z0-9_-]+", "-", (raw_id or "").strip().lower()).strip("-_")
    if not slug or not _SAFE_ID_RE.match(slug):
        raise ValueError("Scraper ID must use lowercase letters, numbers, hyphens, or underscores.")
    return slug


def _github_zip_url(repo_url: str, branch: str = "main") -> str:
    clean = repo_url.strip().rstrip("/")
    if clean.endswith(".git"):
        clean = clean[:-4]
    if not is_safe_url(clean) or not clean.startswith("https://github.com/"):
        raise ValueError("Only public https://github.com/<owner>/<repo> URLs are supported.")
    return f"{clean}/archive/refs/heads/{branch}.zip"


def load_registry() -> Dict[str, Any]:
    _ensure_dir()
    if REGISTRY_PATH.exists():
        try:
            data = json.loads(REGISTRY_PATH.read_text(encoding="utf-8"))
            if isinstance(data, dict) and isinstance(data.get("scrapers"), dict):
                return data
        except Exception:
            pass
    default_data = {
        "active_scraper": "jobscrap",
        "scrapers": {
            "jobscrap": {
                "id": "jobscrap",
                "name": "JobScrap (Official Direct-to-Company)",
                "repo_url": OFFICIAL_JOBSCRAP_REPO,
                "path": str(BACKEND_ROOT / "jobscrap"),
                "builtin": True,
                "installed": True,
                "installed_at": datetime.now(timezone.utc).isoformat(),
            }
        },
    }
    save_registry(default_data)
    return default_data


def save_registry(data: Dict[str, Any]) -> None:
    _ensure_dir()
    REGISTRY_PATH.write_text(json.dumps(data, indent=2), encoding="utf-8")


def list_scrapers() -> Dict[str, Any]:
    reg = load_registry()
    return {
        "scrapers_dir": str(SCRAPERS_DIR),
        "active_scraper": reg.get("active_scraper", "jobscrap"),
        "scrapers": list(reg.get("scrapers", {}).values()),
    }


def install_scraper(
    scraper_id: str,
    name: Optional[str] = None,
    repo_url: Optional[str] = None,
    activate: bool = True,
) -> Dict[str, Any]:
    sid = _sanitize_id(scraper_id)
    url = (repo_url or (OFFICIAL_JOBSCRAP_REPO if sid == "jobscrap" else "")).strip()
    if not url:
        raise ValueError("repo_url is required to install a scraper.")

    target_dir = (SCRAPERS_DIR / sid).resolve()
    if SCRAPERS_DIR.resolve() not in target_dir.parents:
        raise ValueError("Invalid scraper directory path.")

    zip_bytes = None
    last_err: Optional[Exception] = None
    for branch in ("main", "master"):
        try:
            req = urllib.request.Request(_github_zip_url(url, branch), headers={"User-Agent": "JobFinder-Scraper-Manager"})
            with urllib.request.urlopen(req, timeout=30) as resp:
                zip_bytes = resp.read()
            break
        except Exception as exc:
            last_err = exc

    if zip_bytes is None:
        raise RuntimeError(f"Failed to download scraper archive from {url}: {last_err}")

    if target_dir.exists():
        shutil.rmtree(target_dir)
    target_dir.mkdir(parents=True, exist_ok=True)

    extracted = 0
    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
        for member in zf.infolist():
            if member.is_dir():
                continue
            parts = member.filename.split("/", 1)
            rel = parts[1] if len(parts) > 1 else parts[0]
            if not rel:
                continue
            dest = (target_dir / rel).resolve()
            if target_dir not in dest.parents and dest != target_dir:
                continue
            dest.parent.mkdir(parents=True, exist_ok=True)
            with zf.open(member) as src, open(dest, "wb") as dst:
                dst.write(src.read())
            extracted += 1

    reg = load_registry()
    reg["scrapers"][sid] = {
        "id": sid,
        "name": (name or sid).strip(),
        "repo_url": url,
        "path": str(target_dir),
        "builtin": sid == "jobscrap",
        "installed": True,
        "files_count": extracted,
        "installed_at": datetime.now(timezone.utc).isoformat(),
    }
    if activate:
        reg["active_scraper"] = sid
    save_registry(reg)
    return {
        "status": "installed",
        "scraper": reg["scrapers"][sid],
        "active_scraper": reg["active_scraper"],
    }


def select_scraper(scraper_id: str) -> Dict[str, Any]:
    sid = _sanitize_id(scraper_id)
    reg = load_registry()
    if sid not in reg["scrapers"]:
        raise KeyError(f"Scraper '{sid}' is not installed.")
    reg["active_scraper"] = sid
    save_registry(reg)
    return {"status": "selected", "active_scraper": sid, "scraper": reg["scrapers"][sid]}


def delete_scraper(scraper_id: str) -> Dict[str, Any]:
    sid = _sanitize_id(scraper_id)
    reg = load_registry()
    entry = reg["scrapers"].get(sid)
    if not entry:
        raise KeyError(f"Scraper '{sid}' is not installed.")
    if entry.get("builtin"):
        raise ValueError("Built-in 'jobscrap' engine cannot be deleted.")

    target_dir = (SCRAPERS_DIR / sid).resolve()
    if target_dir.exists() and SCRAPERS_DIR.resolve() in target_dir.parents:
        shutil.rmtree(target_dir)

    del reg["scrapers"][sid]
    if reg.get("active_scraper") == sid:
        reg["active_scraper"] = "jobscrap"
    save_registry(reg)
    return {"status": "deleted", "deleted": sid, "active_scraper": reg["active_scraper"]}
