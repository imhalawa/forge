"""The forge MCP server: JSON-RPC over stdio, one JSON object per line. Standard library only."""
import json
import sys

import store

OBJ = {"type": "object"}


def schema(**props):
    return {"type": "object", "properties": {k: {"type": t} if isinstance(t, str) else t for k, t in props.items()}}


# name -> (description, input schema, function(db, args) -> JSON value)
TOOLS = {
    "registry_get": ("A run's registry: plan, lanes, deploy, verify, cleanup, gaps. Deploy states come from what the adapters read.",
                     schema(key="string"), lambda db, a: store.show(db, a["key"])),
    "registry_apply": ("One registry command on a run, in a transaction: upsert, patch, set-plan, fill, merge, row, slots, restack. "
                       "`arg` is the lane id, row id, record name or merged lane; `payload` is the JSON object.",
                       schema(key="string", command="string", arg="string", payload=OBJ),
                       lambda db, a: store.apply(db, a["key"], a["command"], a.get("arg"), a.get("payload"))),
    "run_stamps": ("Every run's key and change stamp. Read each run with `status`; `runs` is too large for one answer.", schema(), lambda db, a: store.run_stamps(db)),
    "runs": ("Every run with its registry, facts and live sub-tasks, and a change stamp. Large: past a few runs the engine refuses the answer.", schema(), lambda db, a: store.runs(db)),
    "status": ("One run: registry, the sub-tasks live in the last environment, adapter facts per PR, and the last refresh request.",
               schema(key="string"), lambda db, a: store.status(db, a["key"])),
    "facts_put": ("Store what an adapter read for one PR URL. A deploy fact from `teamcity` updates the PR's deploys and may raise an event. "
                  "A failed read has no facet and says why.",
                  schema(pr_url="string", adapter="string", facet=OBJ, ok="boolean", why="string", link="string"),
                  lambda db, a: store.facts_put(db, a["pr_url"], a["adapter"], a.get("facet"), a.get("ok", True), a.get("why"), a.get("link"))),
    "events": ("Events not yet seen: what to tell the person once.", schema(since="integer"), lambda db, a: store.events(db, a.get("since", 0))),
    "events_seen": ("Mark events as seen.", schema(ids={"type": "array", "items": {"type": "integer"}}), lambda db, a: store.events_seen(db, a["ids"])),
    "lease": ("Take or renew a named lease for `ttl` seconds; only one owner holds it at a time. Used so one session polls.",
              schema(name="string", owner="string", ttl="number"), lambda db, a: store.lease(db, a["name"], a["owner"], a["ttl"])),
    "refresh": ("Ask the poller to read this run's PRs now.", schema(key="string"), lambda db, a: store.refresh(db, a["key"])),
}


def _error(id, code, message):
    return {"jsonrpc": "2.0", "id": id, "error": {"code": code, "message": message}}


def _call(db, params):
    name = params.get("name")
    if name not in TOOLS:
        return {"content": [{"type": "text", "text": f"unknown tool {name}"}], "isError": True}
    try:
        value = TOOLS[name][2](db, params.get("arguments") or {})
    except (ValueError, KeyError, TypeError) as error:
        return {"content": [{"type": "text", "text": str(error.args[0] if isinstance(error, KeyError) else error)}], "isError": True}
    return {"content": [{"type": "text", "text": json.dumps(value)}]}


def handle(db, message: dict) -> dict | None:
    method, id = message.get("method"), message.get("id")
    if id is None:
        return None
    if method == "initialize":
        version = (message.get("params") or {}).get("protocolVersion") or "2025-06-18"
        return {"jsonrpc": "2.0", "id": id, "result": {"protocolVersion": version, "capabilities": {"tools": {}},
                                                        "serverInfo": {"name": "forge", "version": "1"}}}
    if method == "tools/list":
        return {"jsonrpc": "2.0", "id": id, "result": {"tools": [
            {"name": n, "description": d, "inputSchema": s} for n, (d, s, _) in TOOLS.items()]}}
    if method == "tools/call":
        return {"jsonrpc": "2.0", "id": id, "result": _call(db, message.get("params") or {})}
    if method == "ping":
        return {"jsonrpc": "2.0", "id": id, "result": {}}
    return _error(id, -32601, f"no method {method}")


def serve(db, source, sink) -> None:
    for line in source:
        if not line.strip():
            continue
        try:
            message = json.loads(line)
        except ValueError:
            reply = _error(None, -32700, "parse error")
        else:
            reply = handle(db, message) if isinstance(message, dict) else _error(None, -32600, "invalid request")
        if reply is not None:
            sink.write(json.dumps(reply) + "\n")
            sink.flush()


def start(db, directory: str) -> None:
    store.import_json(db, directory)


def main() -> None:
    directory = store.home()
    db = store.connect(directory)
    start(db, directory)
    serve(db, sys.stdin, sys.stdout)


if __name__ == "__main__":
    main()
