"""SessionStart hook: tells the agent which forge run this session belongs to, without the person typing /forge.

A plain command hook, so it reaches the agent as context whatever the mod chain does to a prompt.compose hook.
"""
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from registry import home_dir

FINAL = {"merged", "dropped"}
KEY = re.compile(r"\b[A-Z][A-Z0-9]+-\d+\b")


def under(path, root):
    return isinstance(path, str) and (path == root or path.startswith(root + "/"))


def holds(path, place):
    return isinstance(path, str) and (under(path, place) or under(place, path))


def prs_of(registry):
    """The plan's PRs, each with its lane when it has one; a dropped PR's later lane wins."""
    rows = (registry.get("plan") or {}).get("prs") or []
    lanes = registry.get("lanes") or []

    def lane_of(pr):
        same = [l for l in lanes if l.get("pr") == pr]
        return next((l for l in same if l.get("state") != "dropped"), same[-1] if same else None)

    planned = [(r.get("pr"), lane_of(r.get("pr"))) for r in rows]
    extra = [(l.get("pr"), l) for l in lanes if not any(r.get("pr") == l.get("pr") for r in rows)]
    return planned + extra


def is_active(registry):
    prs = prs_of(registry)
    return bool(prs) and any(lane is None or lane.get("state") not in FINAL for _, lane in prs)


def touches(registry, place):
    plan_rows = (registry.get("plan") or {}).get("prs") or []
    paths = [p for l in registry.get("lanes") or [] for p in (l.get("repo"), l.get("worktree"))]
    paths += [r.get("repo") for r in plan_rows]
    return any(holds(p, place) for p in paths)


def humanize(branch, parent):
    if not isinstance(branch, str):
        return None
    slug = branch[len(parent) + 1:] if branch.startswith(parent + "-") else branch
    words = re.sub(r"-+", " ", slug).strip()
    return words[:1].upper() + words[1:] if words else None


def name_of(registry, key, lane):
    row = next((r for r in (registry.get("plan") or {}).get("prs") or [] if r.get("pr") == lane.get("pr")), None)
    return (row or {}).get("name") or humanize(lane.get("branch"), key) or lane.get("pr")


def resume_line(registries, place, branch):
    """`registries` maps a ticket key to (mtime, registry). One line for the run this session belongs to, or None."""
    active = {k: (m, r) for k, (m, r) in registries.items() if is_active(r)}
    key = next((k for k in KEY.findall(branch or "") if k in active), None)
    if key is None:
        here = sorted(((m, k) for k, (m, r) in active.items() if touches(r, place)), reverse=True)
        key = here[0][1] if here else None
    if key is None:
        return None
    registry = active[key][1]
    lanes = registry.get("lanes") or []

    def label(lane):
        return f"{lane.get('id')} {name_of(registry, key, lane)} ({lane.get('state')})"

    own = next((l for l in lanes if branch and l.get("branch") == branch), None)
    mine = [l for l in lanes if holds(l.get("repo"), place) or holds(l.get("worktree"), place)]
    if own:
        text = f"this session's lane {label(own)}"
    elif mine:
        text = ", ".join(label(l) for l in mine)
    else:
        counts = {}
        for l in lanes:
            counts[l.get("state")] = counts.get(l.get("state"), 0) + 1
        text = ", ".join(f"{n} {state}" for state, n in counts.items())
    others = sum(1 for k, (m, r) in active.items() if k != key and touches(r, place))
    title = (registry.get("plan") or {}).get("parent", {}).get("title")
    more = f"; {others} other active run{'' if others == 1 else 's'}" if others else ""
    return f"forge: this session works on {key}{f' ({title})' if title else ''}: {text}{more}. Run `/forge {key}` to continue."


def read_registries():
    """Every run in the forge store, as {key: (mtime, registry)}; a registry still in a JSON file is moved in first."""
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "server"))
    import store
    directory = home_dir()
    if not os.path.isdir(directory):
        return {}
    try:
        db = store.connect(directory)
        store.import_json(db, directory)
        return {r["key"]: (r["mtimeMs"] / 1000, r["registry"]) for r in store.runs(db)}
    except (OSError, ValueError):
        return {}


def git(cwd, *args):
    try:
        out = subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True, check=False)
    except OSError:
        return None
    return out.stdout.strip() if out.returncode == 0 and out.stdout.strip() else None


def main():
    try:
        cwd = json.load(sys.stdin).get("cwd")
    except ValueError:
        return
    if not isinstance(cwd, str) or not cwd:
        return
    branch = git(cwd, "rev-parse", "--abbrev-ref", "HEAD")
    place = git(cwd, "rev-parse", "--show-toplevel") or cwd
    line = resume_line(read_registries(), place, None if branch == "HEAD" else branch)
    if line:
        print(json.dumps({"hookSpecificOutput": {"hookEventName": "SessionStart", "additionalContext": line}}))


if __name__ == "__main__":
    main()
