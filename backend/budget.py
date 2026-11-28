"""腾讯云请求与 Cloudflare 共用 D1 的月度费用行。"""
import logging
import os
import httpx
from .store import Refused

URL = "https://resume-agent-budget.wuchao441.workers.dev"


async def record(action, rid, **details):
    token = os.getenv("RESUME_BUDGET_TOKEN")
    if not token:
        raise Refused("budget_unavailable", 503)
    async with httpx.AsyncClient(proxy=os.environ["OPENAI_HTTPS_PROXY"], trust_env=False, timeout=12) as client:
        response = await client.post(
            f"{URL}/{action}",
            headers={"Authorization": f"Bearer {token}"},
            json={"id": rid, **details},
        )
    if response.status_code == 429:
        raise Refused("monthly_budget", 429)
    if response.status_code != 204:
        raise Refused("budget_unavailable", 503)


async def reserve(rid):
    try:
        await record("reserve", rid)
    except httpx.HTTPError as exc:
        raise Refused("budget_unavailable", 503) from exc


async def settle(rid, usage, known_free):
    try:
        await record("settle", rid, usage=usage, knownFree=known_free)
    except (httpx.HTTPError, Refused):
        logging.getLogger(__name__).warning("费用结算待核对，请求 %s", rid)
