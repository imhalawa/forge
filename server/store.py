"""The forge store: one SQLite file for what forge can read again from the outside world.

A run's registry stays one JSON document (the shape `scripts/registry.py` edits); the tables beside it hold what is
queried: adapter facts, per-PR deploys, events to raise once, the poller's lease and refresh requests.
"""
import json
import os
import sqlite3
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts"))
import registry as reg

ENVIRONMENTS = ["testing", "acceptance", "production"]
SCHEMA = """
create table if not exists runs (key text primary key, registry text not null, at real not null);
create table if not exists facts (pr_url text not null, adapter text not null, facet text, read_at real not null,
  ok integer not null, why text, link text, primary key (pr_url, adapter));
create table if not exists deploys (pr_url text not null, track text not null, env text not null, state text not null,
  build_number text, build_url text, since real not null, primary key (pr_url, track, env));
create table if not exists events (id integer primary key autoincrement, run text not null, ts real not null,
  kind text not null, text text not null, seen integer not null default 0);
create table if not exists leases (name text primary key, owner text not null, until real not null);
create table if not exists refreshes (key text primary key, at real not null);
"""


def home() -> str:
    return reg.home_dir()


def connect(directory: str | None = None) -> sqlite3.Connection:
    directory = directory or home()
    os.makedirs(directory, exist_ok=True)
    db = sqlite3.connect(os.path.join(directory, "forge.db"), timeout=15, isolation_level=None)
    db.row_factory = sqlite3.Row
    db.execute("pragma journal_mode=wal")
    db.executescript(SCHEMA)
    if "link" not in [c["name"] for c in db.execute("pragma table_info(facts)")]:   # a store made before links
        db.execute("alter table facts add column link text")
    return db


def _load(db, key: str) -> dict:
    row = db.execute("select registry from runs where key=?", (key,)).fetchone()
    return json.loads(row["registry"]) if row else {"parent": None, "maxLanes": 4, "lanes": []}


def _save(db, key: str, registry: dict, now: float | None = None) -> None:
    db.execute("insert into runs(key, registry, at) values(?,?,?) on conflict(key) do update set registry=excluded.registry, at=excluded.at",
               (key, json.dumps(registry), now or time.time()))


COMMANDS = {"upsert", "patch", "set-plan", "fill", "merge", "row", "slots", "restack"}


def apply(db, key: str, command: str, arg, payload):
    """One registry command, in a transaction: nothing is saved when it raises."""
    if command not in COMMANDS:
        raise ValueError(f"unknown command {command}")
    db.execute("begin immediate")
    try:
        registry = _load(db, key)
        result = None
        if command == "upsert":
            reg.upsert(registry, payload)
        elif command == "patch":
            reg.patch(registry, arg, payload)
        elif command == "set-plan":
            reg.set_plan(registry, payload)
        elif command == "fill":
            result = reg.fill(registry, payload)
        elif command == "merge":
            reg.merge(registry, arg, payload)
        elif command == "row":
            reg.patch_row(registry, arg, payload)
        elif command == "slots":
            result = reg.free_slots(registry)
        elif command == "restack":
            result = reg.restack_order(registry, arg)
        if command not in ("slots", "restack"):
            _save(db, key, registry)
        db.execute("commit")
        return result
    except BaseException:
        db.execute("rollback")
        raise


def _prs(registry: dict) -> dict[str, list[tuple[str, str | None]]]:
    """Each sub-task's PRs as (pr id, url): the plan's rows, then lanes the plan lacks. A PR with no URL has no deploy."""
    lanes = registry.get("lanes") or []
    url = lambda pr: next((l.get("prUrl") for l in lanes if l.get("pr") == pr and l.get("state") != "dropped" and l.get("prUrl")), None)
    out: dict[str, list] = {}
    seen = set()
    for row in (registry.get("plan") or {}).get("prs") or []:
        if row.get("subTask") and row.get("pr"):
            out.setdefault(row["subTask"], []).append((row["pr"], url(row["pr"])))
            seen.add(row["pr"])
    for lane in lanes:
        if lane.get("pr") and lane.get("subTask") and lane["pr"] not in seen and lane.get("state") != "dropped":
            out.setdefault(lane["subTask"], []).append((lane["pr"], lane.get("prUrl")))
            seen.add(lane["pr"])
    return out


def _envs(registry: dict) -> list[str]:
    return (registry.get("plan") or {}).get("environments") or ENVIRONMENTS


def _rollup(states: list[str]) -> str:
    if all(s == "done" for s in states):
        return "done"
    for word, hit in (("failed", {"failed"}), ("running", {"running", "queued"}), ("waiting", {"waiting"})):
        if hit & set(states):
            return word
    return "pending"


def _deploys(db, registry: dict) -> dict[str, dict[str, str]]:
    envs = _envs(registry)
    out = {}
    for sub, prs in _prs(registry).items():
        urls = [u for _, u in prs if u]
        marks = ",".join("?" * len(urls))
        rows = db.execute(f"select pr_url, env, state from deploys where pr_url in ({marks})", urls).fetchall() if urls else []
        if not rows:
            continue
        by = {}
        for r in rows:
            by.setdefault((r["pr_url"], r["env"]), []).append(r["state"])
        out[sub] = {env: _rollup([s for _, u in prs for s in (by.get((u, env)) if u and by.get((u, env)) else ["pending"])]) for env in envs}
    return out


def show(db, key: str) -> dict:
    """The run's registry, with `deploy` read from what the adapters found where they found anything."""
    registry = _load(db, key)
    derived = _deploys(db, registry)
    if derived:
        registry["deploy"] = {**(registry.get("deploy") or {}), **derived}
    return registry


def fact(db, url: str, adapter: str) -> dict | None:
    r = db.execute("select * from facts where pr_url=? and adapter=?", (url, adapter)).fetchone()
    return r and {"facet": json.loads(r["facet"]) if r["facet"] else None, "readAt": r["read_at"], "ok": bool(r["ok"]), "why": r["why"], "link": r["link"]}


def _facts(db, registry: dict) -> dict:
    urls = [u for prs in _prs(registry).values() for _, u in prs if u]
    return {u: {a: fact(db, u, a) for (a,) in db.execute("select adapter from facts where pr_url=?", (u,)).fetchall()} for u in urls}


def status(db, key: str) -> dict:
    registry = show(db, key)
    envs = _envs(registry)
    deploy = registry.get("deploy") or {}
    live = [sub for sub in _prs(registry) if (deploy.get(sub) or {}).get(envs[-1]) == "done"]
    at = db.execute("select at from refreshes where key=?", (key,)).fetchone()
    return {"registry": registry, "live": live, "facts": _facts(db, registry), "refreshAt": at and at["at"]}


def _owner(db, url: str):
    for r in db.execute("select key, registry from runs").fetchall():
        registry = json.loads(r["registry"])
        for lane in registry.get("lanes") or []:
            if lane.get("prUrl") == url:
                row = next((x for x in (registry.get("plan") or {}).get("prs") or [] if x.get("pr") == lane.get("pr")), {})
                return r["key"], row.get("name") or lane.get("pr"), _envs(registry)
    return None


def _say(name: str, env: str, state: str, last: bool) -> str | None:
    if state == "failed":
        return f"{name} failed in {env}."
    if state == "waiting":
        return f"{name} is merged, but nobody started its deploy in {env}."
    if state == "done" and last:
        return f"{name} is live in {env}."
    return None


def facts_put(db, url: str, adapter: str, facet, ok: bool = True, why: str | None = None, link: str | None = None, now: float | None = None) -> None:
    now = time.time() if now is None else now
    db.execute("begin immediate")
    try:
        old = db.execute("select facet from facts where pr_url=? and adapter=?", (url, adapter)).fetchone()
        kept = facet if facet is not None else (json.loads(old["facet"]) if old and old["facet"] else None)
        db.execute("insert into facts(pr_url, adapter, facet, read_at, ok, why, link) values(?,?,?,?,?,?,?) "
                   "on conflict(pr_url, adapter) do update set facet=excluded.facet, "
                   "read_at=excluded.read_at, ok=excluded.ok, why=excluded.why, link=excluded.link",
                   (url, adapter, json.dumps(kept) if kept is not None else None, now, int(ok), why, link))
        if adapter == "teamcity" and facet is not None:
            _sync_deploys(db, url, facet, now)
        db.execute("commit")
    except BaseException:
        db.execute("rollback")
        raise


def _sync_deploys(db, url: str, facet: dict, now: float) -> None:
    before = {(r["track"], r["env"]): r["state"] for r in db.execute("select track, env, state from deploys where pr_url=?", (url,))}
    db.execute("delete from deploys where pr_url=?", (url,))
    owner = _owner(db, url)
    for track in facet.get("tracks") or []:
        for env, cell in (track.get("env") or {}).items():
            name = track.get("name") or ""
            state, build = cell.get("state"), cell.get("build") or {}
            was = before.get((name, env))
            db.execute("insert into deploys values(?,?,?,?,?,?,?)", (url, name, env, state, build.get("number"), build.get("url"), now))
            if owner and was is not None and was != state:
                text = _say(owner[1], env, state, env == owner[2][-1])
                if text:
                    db.execute("insert into events(run, ts, kind, text) values(?,?,?,?)", (owner[0], now, "deploy", text))


def events(db, since: int = 0) -> list[dict]:
    rows = db.execute("select id, run, ts, kind, text from events where seen=0 and id>? order by id", (since,))
    return [dict(r) for r in rows]


def events_seen(db, ids: list[int]) -> None:
    db.executemany("update events set seen=1 where id=?", [(i,) for i in ids])


def lease(db, name: str, owner: str, ttl: float, now: float | None = None) -> dict:
    now = time.time() if now is None else now
    db.execute("begin immediate")
    try:
        r = db.execute("select owner, until from leases where name=?", (name,)).fetchone()
        if r is None or r["owner"] == owner or r["until"] <= now:
            db.execute("insert into leases values(?,?,?) on conflict(name) do update set owner=excluded.owner, until=excluded.until",
                       (name, owner, now + ttl))
            out = {"held": True, "owner": owner, "until": now + ttl}
        else:
            out = {"held": False, "owner": r["owner"], "until": r["until"]}
        db.execute("commit")
        return out
    except BaseException:
        db.execute("rollback")
        raise


def refresh(db, key: str, now: float | None = None) -> None:
    db.execute("insert into refreshes values(?,?) on conflict(key) do update set at=excluded.at", (key, time.time() if now is None else now))


def run_stamps(db) -> list[dict]:
    """Each run's key and change stamp, small enough to list in one answer."""
    out = []
    for r in db.execute("select key, at from runs order by key").fetchall():
        urls = list(status(db, r["key"])["facts"])
        marks = ",".join("?" * len(urls))
        newest = db.execute(f"select max(read_at) m from facts where pr_url in ({marks})", urls).fetchone()["m"] if urls else None
        out.append({"key": r["key"], "mtimeMs": max(r["at"], newest or 0) * 1000})
    return out


def runs(db) -> list[dict]:
    out = []
    for r in db.execute("select key, at from runs order by key").fetchall():
        status_ = status(db, r["key"])
        urls = list(status_["facts"])
        marks = ",".join("?" * len(urls))
        newest = db.execute(f"select max(read_at) m from facts where pr_url in ({marks})", urls).fetchone()["m"] if urls else None
        out.append({"key": r["key"], "mtimeMs": max(r["at"], newest or 0) * 1000, "registry": status_["registry"],
                    "facts": status_["facts"], "live": status_["live"], "refreshAt": status_["refreshAt"]})
    return out


def import_json(db, directory: str) -> list[str]:
    """Moves each `<KEY>.json` registry in the folder into the store; the file stays as `<KEY>.json.imported`."""
    done = []
    for name in sorted(os.listdir(directory)):
        if not name.endswith(".json"):
            continue
        key, path = name[:-5], os.path.join(directory, name)
        try:
            with open(path) as handle:
                registry = json.load(handle)
            mtime = os.path.getmtime(path)
        except (OSError, ValueError):
            continue
        if not isinstance(registry, dict) or not isinstance(registry.get("lanes"), list):
            continue
        # Checked and written under one lock, so two processes starting together import a run once.
        db.execute("begin immediate")
        try:
            fresh = db.execute("select 1 from runs where key=?", (key,)).fetchone() is None
            if fresh:
                _save(db, key, registry, mtime)
            db.execute("commit")
        except BaseException:
            db.execute("rollback")
            raise
        try:
            os.replace(path, path + ".imported")
        except FileNotFoundError:
            pass
        if fresh:
            done.append(key)
    return done
