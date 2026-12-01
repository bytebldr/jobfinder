"""JobScrap Direct-to-Company REST API."""

import csv
import io
import json
import os
import sys
import urllib.request
from typing import Any, Dict, Optional

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi import BackgroundTasks, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response

from jobscrap.catalog.registry import CompanyCatalog
from jobscrap.core.models import JobFilter
from jobscrap.scraper import JobScraper
from jobscrap.storage.store import JobStore

VERSION_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "version.json")


def get_installed_version() -> Dict[str, Any]:
    if os.path.exists(VERSION_FILE):
        try:
            with open(VERSION_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return {
        "version": "v0.5.0-alpha",
        "commit": "d4302f2fbb14ceddc6b4bd2b87244f3d29fa4054",
        "shortCommit": "d4302f2",
        "date": "2026-12-01",
        "message": "JobScrap v0.5.0-alpha",
    }

app = FastAPI(
    title="JobScrap Direct Career API",
    description="Autonomous Direct-to-Company Career & Job Aggregator API",
    version="0.5.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

catalog = CompanyCatalog()
store = JobStore()
scraper = JobScraper(catalog=catalog, store=store)


@app.get("/health")
def health():
    ver = get_installed_version()
    return {
        "status": "ok",
        "engine": "JobScrap Direct Career API",
        "version": ver.get("version", "v0.5.0-alpha"),
        "commit": ver.get("shortCommit", "d4302f2"),
        "catalog_size": len(catalog),
        "stored_jobs": store.stats(),
    }


@app.get("/updater/check")
def check_scraper_update():
    ver = get_installed_version()
    try:
        req = urllib.request.Request(
            "https://api.github.com/repos/bytebldr/jobscrap/commits/main",
            headers={"User-Agent": "JobFinder-Scraper-Updater"},
        )
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            sha = data.get("sha", "")
            msg = data.get("commit", {}).get("message", "").split("\n")[0]
            date = data.get("commit", {}).get("committer", {}).get("date", "")[:10]
            installed_sha = ver.get("commit", "")
            has_update = bool(sha and sha != installed_sha)
            return {
                "installedVersion": ver.get("version", "v0.5.0-alpha"),
                "installedSha": installed_sha,
                "installedShortSha": ver.get("shortCommit", "d4302f2"),
                "latestSha": sha,
                "shortSha": sha[:7] if sha else "",
                "hasUpdate": has_update,
                "latestVersion": "v0.5.0-alpha" if not has_update else "latest",
                "latestMessage": msg,
                "latestDate": date,
            }
    except Exception as e:
        return {
            "installedVersion": ver.get("version", "v0.5.0-alpha"),
            "installedSha": ver.get("commit", ""),
            "installedShortSha": ver.get("shortCommit", "d4302f2"),
            "latestSha": ver.get("commit", ""),
            "shortSha": ver.get("shortCommit", "d4302f2"),
            "hasUpdate": False,
            "error": str(e),
        }


@app.get("/stats")
def get_stats():
    companies = catalog.all()
    by_ats = {}
    by_industry = {}
    for c in companies:
        by_ats[c.ats_type] = by_ats.get(c.ats_type, 0) + 1
        by_industry[c.industry] = by_industry.get(c.industry, 0) + 1
    return {
        "total_companies": len(companies),
        "ats_engines": by_ats,
        "industries": by_industry,
        "jobs": store.stats(),
    }


@app.get("/companies")
def search_companies(
    query: Optional[str] = None,
    industry: Optional[str] = None,
    ats_type: Optional[str] = None,
    limit: int = Query(50, ge=1, le=500),
):
    """Search cataloged company profiles with SQLite FTS5 BM25 search."""
    if query:
        results = catalog.search_fts(query=query, limit=limit, industry=industry, ats_type=ats_type)
    else:
        results = catalog.search(industry=industry, ats_type=ats_type)[:limit]

    return {"count": len(results), "companies": [c.to_dict() for c in results]}


@app.get("/companies/{target}/jobs")
async def get_company_jobs(target: str):
    """Fetch live primary job postings directly from a company's official career portal."""
    try:
        jobs = await scraper.get_company_jobs_async(target)
        return {
            "company": target,
            "count": len(jobs),
            "jobs": [j.to_dict() for j in jobs],
        }
    except Exception as e:
        raise HTTPException(status_code=404, detail=f"Failed to fetch jobs for '{target}': {str(e)}")


@app.get("/search")
async def search_jobs(
    query: Optional[str] = Query(None, description="Comma-separated role/skill keywords"),
    exclude: Optional[str] = Query(None, description="Comma-separated title keywords to exclude"),
    location: Optional[str] = None,
    company: Optional[str] = None,
    industry: Optional[str] = None,
    ats_type: Optional[str] = None,
    tier: Optional[int] = None,
    remote: Optional[bool] = None,
    job_type: Optional[str] = None,
    experience_level: Optional[str] = None,
    min_salary_inr: Optional[int] = None,
    posted_after: Optional[str] = None,
    live: bool = Query(False, description="Set true to sweep live ATS endpoints instead of synced DB"),
    max_companies: int = Query(20, ge=1, le=100, description="Max companies to probe in a single live request"),
    limit: int = Query(25, ge=1, le=100),
):
    """Search for matching jobs in the synced store (instant) or live across company portals."""
    flt = JobFilter(
        keywords=[k.strip() for k in query.split(",") if k.strip()] if query else None,
        exclude_keywords=[e.strip() for e in exclude.split(",") if e.strip()] if exclude else None,
        locations=[l.strip() for l in location.split(",") if l.strip()] if location else None,
        companies=[c.strip() for c in company.split(",") if c.strip()] if company else None,
        industry=industry,
        ats_type=ats_type,
        tier=tier,
        is_remote=remote,
        job_type=job_type,
        experience_level=experience_level,
        min_salary_inr=min_salary_inr,
        posted_after=posted_after,
    )

    if live:
        if not flt.companies:
            candidates = catalog.search(industry=industry, ats_type=ats_type, tier=tier)
            loc_tokens = [l.strip().lower() for l in (location or "").split(",") if l.strip()]
            candidates.sort(
                key=lambda c: (
                    0 if loc_tokens and any(t in (c.hq_location or "").lower() or any(t in tag.lower() for tag in c.tags) for t in loc_tokens) else 1,
                    c.tier,
                )
            )
            if candidates:
                flt.companies = [c.id for c in candidates[:max_companies]]
        sync_res = await scraper.sync_jobs_async(
            job_filter=flt,
            concurrency=20,
            persist=True,
            limit=limit,
        )
        jobs = sync_res.all_matched_jobs
        if not jobs and not location:
            # If strict keyword filter matched 0 in this batch, return recent live synced jobs from store
            rows = store.query_jobs(job_filter=JobFilter(ats_type=ats_type, keywords=flt.keywords), status="live", limit=limit)
            return {"query": query, "mode": "synced_db", "count": len(rows), "jobs": rows}
        return {"query": query, "mode": "live", "count": len(jobs), "jobs": [j.to_dict() for j in jobs]}

    rows = store.query_jobs(job_filter=flt, status="live", limit=limit)
    return {"query": query, "mode": "synced_db", "count": len(rows), "jobs": rows}


@app.post("/sync")
def trigger_sync(
    background_tasks: BackgroundTasks,
    query: Optional[str] = None,
    location: Optional[str] = None,
    industry: Optional[str] = None,
    ats_type: Optional[str] = None,
    tier: Optional[int] = None,
    company: Optional[str] = None,
):
    """Queue an incremental sync across matching companies to discover new openings."""
    flt = JobFilter(
        keywords=[k.strip() for k in query.split(",") if k.strip()] if query else None,
        locations=[l.strip() for l in location.split(",") if l.strip()] if location else None,
        companies=[c.strip() for c in company.split(",") if c.strip()] if company else None,
        industry=industry,
        ats_type=ats_type,
        tier=tier,
    )
    background_tasks.add_task(scraper.sync_jobs, job_filter=flt, persist=True)
    return {"status": "queued", "message": "Incremental company job sync queued."}


@app.get("/export")
def export_companies(format: str = Query("json", pattern="^(json|csv)$")):
    """Export cataloged companies as JSON or CSV."""
    companies = [c.to_dict() for c in catalog.all()]
    if format == "csv":
        output = io.StringIO()
        if companies:
            writer = csv.DictWriter(output, fieldnames=list(companies[0].keys()))
            writer.writeheader()
            writer.writerows(companies)
        return Response(
            content=output.getvalue(),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=companies.csv"},
        )
    return JSONResponse(content=companies)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
