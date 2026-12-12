#!/usr/bin/env python3
"""Send one dev.to article for the UTC day on the account list's Date header.

One article. The canonical on datanika.io must return 200, and the served
text must match this checkout (gate 5). A day that already has an article
is left alone. Nothing here uploads a batch or sets a publication timestamp
on the payload.
"""

from __future__ import annotations

import email.utils
import importlib.util
import json
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BLOG = ROOT / "src" / "content" / "blog"
GUARD = ROOT / "tests" / "byte-pricing-surface-inventory.test.ts"
SITE = "https://datanika.io"
API = "https://dev.to/api/articles"
ACCOUNT = "eu_ti_f127c5b5d7535b7174f"
ACCOUNT_ID = 4102419
# Same tag choices as the manual sender. A slug absent from this map
# derives tags from its own frontmatter.
TAGS = {
    "why-reflex": ["python", "webdev", "opensource", "showdev"],
    "green-tests-broken-connectors": ["testing", "python", "programming", "opensource"],
    "multitenancy-mistake": ["architecture", "postgres", "saas", "python"],
    "dbt-per-tenant": ["dataengineering", "sql", "python", "architecture"],
    "temp-file-cleanup": ["python", "devops", "dataengineering", "debugging"],
    "mongodb-authentication-failed-authsource": ["mongodb", "database", "debugging", "devops"],
    "open-core-plugin": ["opensource", "saas", "architecture", "python"],
    "solo-etl-platform-18-phases": ["opensource", "python", "tdd", "startup"],
    "32-connectors-most-took-a-day": ["dataengineering", "python", "opensource", "api"],
    "datanika-rest-api-v1": ["api", "rest", "webdev", "python"],
    "security-tests-before-launch": ["security", "testing", "python", "devops"],
    "slack-alerts-pipeline-failures": ["devops", "python", "dataengineering", "monitoring"],
    "postgresql-to-bigquery": ["postgres", "dataengineering", "sql", "python"],
    "new-connectors-oracle-pipedrive-freshdesk-asana": ["dataengineering", "api", "python", "opensource"],
    "ai-agent-native": ["ai", "api", "python", "opensource"],
    "stripe-revenue-dashboard-dbt": ["tutorial", "dbt", "dataengineering", "stripe"],
}
HELD = {
    "datanika-vs-modern-data-stack",
    "email-change-confirmed-at-the-new-address",
}
UA = "datanika-growth/1.0"
# Later than the 15:07 UTC liveness check. The workflow also waits a random time.
WINDOW_HOUR = 15
WINDOW_MINUTE = 7


def load_key() -> str:
    raw = os.environ.get("DEVTO_API_KEY", "").strip()
    if not raw:
        raise SystemExit("FAIL DEVTO_API_KEY is empty")
    if re.fullmatch(r"[A-Za-z0-9_]+=.*", raw):
        raw = raw.split("=", 1)[1].strip().strip('"').strip("'")
    if not raw or any(c in raw for c in "\r\n\t "):
        raise SystemExit("FAIL DEVTO_API_KEY is not a single token")
    return raw


def redact(text: str, key: str) -> str:
    if key and key in text:
        return text.replace(key, "[redacted]")
    return text


def api(method: str, url: str, key: str, payload: dict | None = None):
    data = None if payload is None else json.dumps(payload).encode()
    req = urllib.request.Request(
        url,
        data=data,
        method=method,
        headers={
            "api-key": key,
            "Accept": "application/vnd.forem.api-v1+json",
            "User-Agent": UA,
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return resp.status, dict(resp.headers), resp.read()
    except urllib.error.HTTPError as exc:
        return exc.code, dict(exc.headers or {}), exc.read()


def header_clock(headers: dict) -> datetime:
    raw = None
    for k, v in headers.items():
        if str(k).lower() == "date":
            raw = v
            break
    if not raw:
        raise SystemExit("FAIL the account list returned no Date header")
    parsed = email.utils.parsedate_to_datetime(str(raw))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def list_account(key: str):
    articles = []
    headers = {}
    for page in range(1, 21):
        code, headers, raw = api(
            "GET",
            "https://dev.to/api/articles/me/all?per_page=1000&page=%d" % page,
            key,
        )
        if code != 200:
            body = redact(raw.decode("utf-8", "replace")[:300], key)
            raise SystemExit("FAIL account list HTTP %s %s" % (code, body))
        batch = json.loads(raw.decode())
        if not isinstance(batch, list):
            raise SystemExit("FAIL account list was not a list")
        articles.extend(batch)
        if len(batch) < 1000:
            break
    else:
        raise SystemExit("FAIL account list did not end")
    return articles, headers


def day_ids(articles, day) -> list:
    found = []
    for article in articles:
        stamp = article.get("published_at")
        if not stamp:
            continue
        published = datetime.fromisoformat(str(stamp).replace("Z", "+00:00")).astimezone(
            timezone.utc
        )
        if published.date() == day:
            found.append(article.get("id"))
    return found


def syndicated(articles) -> set:
    slugs = set()
    for article in articles:
        url = str(article.get("canonical_url") or "")
        match = re.search(r"datanika\.io/blog/([a-z0-9-]+)/?", url)
        if match:
            slugs.add(match.group(1))
    return slugs


def withheld() -> set:
    text = GUARD.read_text(encoding="utf-8")
    block = re.search(
        r"const WITHHELD_FROM_SYNDICATION: string\[\] = \[(.*?)\];",
        text,
        re.S,
    )
    if not block:
        raise SystemExit("FAIL could not parse WITHHELD_FROM_SYNDICATION")
    return set(re.findall(r'"/blog/([a-z0-9-]+)"', block.group(1)))


def frontmatter(text: str):
    if not text.startswith("---"):
        return {}, text
    _, fm, body = text.split("---", 2)
    out = {}
    for line in fm.splitlines():
        match = re.match(r"^(\w+):\s*(.+)$", line)
        if match:
            out[match.group(1)] = match.group(2).strip().strip('"').strip("'")
    return out, body.lstrip("\n")


def publish_day(fm: dict) -> str:
    return fm.get("publishedAt") or fm.get("date") or ""


def candidates(today) -> list:
    rows = []
    for path in sorted(BLOG.glob("*.md")):
        slug = path.stem
        if not re.fullmatch(r"[a-z0-9-]+", slug):
            continue
        fm, body = frontmatter(path.read_text(encoding="utf-8"))
        if fm.get("draft", "").lower() == "true":
            continue
        if slug in HELD:
            continue
        day = publish_day(fm)
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", day):
            continue
        if day > today.isoformat():
            continue
        rows.append((day, slug, fm, body))
    rows.sort(key=lambda row: (row[0], row[1]))
    return rows


def tags_for(slug: str, fm: dict) -> list:
    known = TAGS.get(slug)
    if known:
        return list(known)
    tags = []
    for part in fm.get("tags", "").strip("[]").split(","):
        tag = re.sub(r"[^a-z0-9]", "", part.strip().strip('"').strip("'").lower())
        if tag and tag not in tags:
            tags.append(tag)
    return tags[:4]


def absolutize(body: str) -> str:
    def repl(match):
        path, frag = match.group(1), match.group(2) or ""
        last = path.rstrip("/").split("/")[-1]
        if "." in last:
            return "](%s%s%s)" % (SITE, path, frag)
        if not path.endswith("/"):
            path += "/"
        return "](%s%s%s)" % (SITE, path, frag)

    return re.sub(r"\]\((/[^)#\s]*)(#[^)\s]*)?\)", repl, body)


def status_of(url: str) -> int:
    req = urllib.request.Request(url, method="GET", headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            resp.read()
            return resp.status
    except urllib.error.HTTPError as exc:
        return exc.code
    except urllib.error.URLError:
        return 0


def gate5():
    spec = importlib.util.spec_from_file_location(
        "devto_gate5", ROOT / "scripts" / "devto_gate5.py"
    )
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def article_payload(slug: str, fm: dict, body: str) -> dict:
    rewritten = absolutize(body)
    leftover = re.findall(r"\]\(/[^)]*\)", rewritten)
    if leftover:
        raise SystemExit("FAIL relative links survived rewriting for %s" % slug)
    links = sorted(set(re.findall(r"\]\((%s/[^)\s]+)\)" % re.escape(SITE), rewritten)))
    bad = [(url, status_of(url)) for url in links]
    bad = [(url, code) for url, code in bad if code != 200]
    if bad:
        raise SystemExit("FAIL internal links not 200 for %s: %s" % (slug, bad[:5]))
    tags = tags_for(slug, fm)
    if not tags:
        raise SystemExit("FAIL no usable tags for %s" % slug)
    article = {
        "title": fm.get("title", "").strip(),
        "body_markdown": rewritten.strip(),
        "published": True,
        "canonical_url": "%s/blog/%s/" % (SITE, slug),
        "main_image": "%s/og/blog/%s.png" % (SITE, slug),
        "description": fm.get("description", "")[:250],
        "tags": tags,
    }
    if "published_at" in article:
        raise SystemExit("FAIL outbound article carries a publication timestamp")
    return {"article": article}


def before_window(clock: datetime) -> bool:
    return (clock.hour, clock.minute) < (WINDOW_HOUR, WINDOW_MINUTE)


def identity(key: str) -> None:
    code, _, raw = api("GET", "https://dev.to/api/users/me", key)
    if code != 200:
        raise SystemExit("FAIL identity HTTP %s" % code)
    me = json.loads(raw.decode())
    if me.get("username") != ACCOUNT or me.get("id") != ACCOUNT_ID:
        raise SystemExit("FAIL identity is not the expected account")


def choose(today, already: set):
    blocked = withheld()
    module = gate5()
    for _day, slug, fm, body in candidates(today):
        if slug in already or slug in blocked:
            continue
        decision_response = module.live_response(slug)
        # The full file, including frontmatter. An empty diff is correct
        # because the job checks out main, which is the ref gate 5 compares.
        decision = module.gate5_decision(
            "",
            (BLOG / ("%s.md" % slug)).read_text(encoding="utf-8"),
            decision_response,
        )
        if not decision["ok"]:
            reason = decision.get("reason") or ""
            if reason.startswith("canonical status") or reason == "canonical could not be read":
                continue
            raise SystemExit("FAIL gate 5 for %s: %s" % (slug, reason))
        return slug, fm, body
    return None


def main() -> int:
    key = load_key()
    identity(key)
    articles, headers = list_account(key)
    clock = header_clock(headers)
    if before_window(clock):
        print("before_window=1")
        return 0
    occupied = day_ids(articles, clock.date())
    if occupied:
        print("already_has=%s" % occupied[0])
        return 0
    chosen = choose(clock.date(), syndicated(articles))
    if chosen is None:
        print("no_eligible=1")
        return 0
    slug, fm, body = chosen
    payload = article_payload(slug, fm, body)
    # The list above selected the slug. Read the account again immediately
    # before the single POST, and use that response's Date header.
    articles, headers = list_account(key)
    clock = header_clock(headers)
    if before_window(clock):
        print("before_window=1")
        return 0
    occupied = day_ids(articles, clock.date())
    if occupied:
        print("already_has=%s" % occupied[0])
        return 0
    if slug in syndicated(articles):
        print("no_eligible=1")
        return 0
    code, _, raw = api("POST", API, key, payload)
    if code not in (200, 201):
        detail = redact(raw.decode("utf-8", "replace")[:300], key)
        raise SystemExit("FAIL create HTTP %s %s" % (code, detail))
    created = json.loads(raw.decode())
    article_id = created.get("id")
    if not isinstance(article_id, int):
        raise SystemExit("FAIL create response had no article id")
    print("send_id=%s" % article_id)
    print("send_slug=%s" % slug)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except SystemExit:
        raise
    except Exception as exc:
        print("FAIL %s" % type(exc).__name__, file=sys.stderr)
        sys.exit(1)
