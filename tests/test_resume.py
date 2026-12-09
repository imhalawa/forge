import json
import os
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
from resume import resume_line

SCRIPT = os.path.join(os.path.dirname(__file__), "..", "scripts", "resume.py")


def lane(id, pr, sub_task, state, **extra):
    return {"id": id, "pr": pr, "subTask": sub_task, "branch": f"PROJ-1-{id}", "base": "main", "state": state, **extra}


PLAN = {
    "parent": {"key": "PROJ-1", "title": "Retire the old card readers"},
    "prs": [
        {"pr": "S1·1", "subTask": "PROJ-2", "title": "Remove config", "name": "Remove the config", "base": "main"},
        {"pr": "S2·1", "subTask": "PROJ-3", "title": "Remove scope", "base": "main"},
    ],
}
UNDER_PLACE = {"parent": "PROJ-1", "plan": PLAN, "lanes": [
    lane("wt-1", "S1·1", "PROJ-2", "merged"),
    lane("wt-2", "S2·1", "PROJ-3", "building", repo="/r/app"),
]}
FINISHED = {"parent": "PROJ-1", "plan": PLAN, "lanes": [
    lane("wt-1", "S1·1", "PROJ-2", "merged"),
    lane("wt-2", "S2·1", "PROJ-3", "merged"),
]}
SHARED_PR = {"parent": "PROJ-1", "plan": PLAN, "lanes": [
    lane("wt-2", "S2·1", "PROJ-3", "merged", repo="/r/app"),
    lane("wt-3", "S2·1", "PROJ-3", "building", repo="/r/app"),
]}
NO_REPOS = {"parent": "PROJ-1", "plan": PLAN, "lanes": [
    lane("wt-1", "S1·1", "PROJ-2", "merged"),
    lane("wt-2", "S2·1", "PROJ-3", "building"),
]}


class ResumeLine(unittest.TestCase):
    def test_no_registries_gives_no_line(self):
        self.assertIsNone(resume_line({}, "/r", None))

    def test_a_finished_run_gives_no_line(self):
        self.assertIsNone(resume_line({"PROJ-1": (1, FINISHED)}, "/r/app", None))

    def test_names_the_ticket_its_title_and_only_the_lanes_under_the_place(self):
        line = resume_line({"PROJ-1": (1, UNDER_PLACE)}, "/r", None)
        self.assertIn("PROJ-1", line)
        self.assertIn("Retire the old card readers", line)
        self.assertIn("building", line)
        self.assertNotIn("Remove the config", line)

    def test_counts_the_lanes_by_state_when_none_sits_under_the_place(self):
        line = resume_line({"PROJ-1": (1, NO_REPOS)}, "/elsewhere", None)
        self.assertIsNone(line)  # a run that touches no lane of this place is not this session's

    def test_a_run_whose_lanes_hold_no_path_is_not_matched_by_place(self):
        # no repo, no worktree, no plan repo: only the branch can match it
        line = resume_line({"PROJ-1": (1, NO_REPOS)}, "/r", "PROJ-1-wt-2")
        self.assertIn("1 merged", resume_line({"PROJ-1": (1, NO_REPOS)}, "/r", "PROJ-1-other"))
        self.assertIn("this session's lane wt-2", line)

    def test_counts_other_active_runs_touching_the_place(self):
        regs = {"PROJ-1": (2, UNDER_PLACE), "PROJ-9": (1, UNDER_PLACE)}
        self.assertIn("1 other active run", resume_line(regs, "/r", None))

    def test_the_most_recent_run_is_named(self):
        regs = {"PROJ-1": (1, UNDER_PLACE), "PROJ-9": (2, UNDER_PLACE)}
        self.assertIn("PROJ-9", resume_line(regs, "/r", None))

    def test_lanes_that_share_a_pull_request_are_told_apart(self):
        line = resume_line({"PROJ-1": (1, SHARED_PR)}, "/r", None)
        self.assertIn("wt-2", line)
        self.assertIn("wt-3", line)

    def test_the_sessions_own_lane_is_named_when_the_branch_matches(self):
        line = resume_line({"PROJ-1": (1, SHARED_PR)}, "/r", "PROJ-1-wt-3")
        self.assertIn("this session's lane wt-3", line)
        self.assertNotIn("wt-2", line)

    def test_the_ticket_in_the_branch_picks_the_run_before_the_place(self):
        regs = {"PROJ-1": (1, UNDER_PLACE), "PROJ-9": (2, UNDER_PLACE)}
        self.assertIn("PROJ-1", resume_line(regs, "/r", "PROJ-1-something"))

    def test_a_non_string_path_does_not_break_it(self):
        broken = {"parent": "PROJ-1", "plan": PLAN, "lanes": [lane("wt-2", "S2·1", "PROJ-3", "building", repo=5)]}
        self.assertIsNone(resume_line({"PROJ-1": (1, broken)}, "/r", None))


class Script(unittest.TestCase):
    def run_script(self, stdin, registries=None):
        with tempfile.TemporaryDirectory() as home:
            for key, registry in (registries or {}).items():
                with open(os.path.join(home, f"{key}.json"), "w") as handle:
                    json.dump(registry, handle)
            return subprocess.run([sys.executable, SCRIPT], input=stdin, capture_output=True, text=True,
                                  env={**os.environ, "FORGE_REGISTRY_DIR": home})

    def test_prints_the_line_as_session_start_context(self):
        with tempfile.TemporaryDirectory() as repo:
            registry = {**UNDER_PLACE, "lanes": [lane("wt-2", "S2·1", "PROJ-3", "building", repo=repo)]}
            out = self.run_script(json.dumps({"cwd": repo}), {"PROJ-1": registry})
        self.assertEqual(out.returncode, 0)
        context = json.loads(out.stdout)["hookSpecificOutput"]
        self.assertEqual(context["hookEventName"], "SessionStart")
        self.assertIn("PROJ-1", context["additionalContext"])

    def test_a_run_kept_in_the_store_is_found_too(self):
        with tempfile.TemporaryDirectory() as home, tempfile.TemporaryDirectory() as repo:
            registry = {**UNDER_PLACE, "lanes": [lane("wt-2", "S2·1", "PROJ-3", "building", repo=repo)]}
            path = os.path.join(home, "PROJ-1.json")
            subprocess.run([sys.executable, os.path.join(os.path.dirname(SCRIPT), "registry.py"), path, "set-plan"],
                           input=json.dumps(registry["plan"]), text=True, check=True)
            subprocess.run([sys.executable, os.path.join(os.path.dirname(SCRIPT), "registry.py"), path, "upsert"],
                           input=json.dumps(registry["lanes"][0]), text=True, check=True)
            out = subprocess.run([sys.executable, SCRIPT], input=json.dumps({"cwd": repo}), capture_output=True, text=True,
                                 env={**os.environ, "FORGE_REGISTRY_DIR": home})
        self.assertIn("PROJ-1", json.loads(out.stdout)["hookSpecificOutput"]["additionalContext"])

    def test_prints_nothing_when_no_run_matches_or_the_input_is_bad(self):
        self.assertEqual(self.run_script(json.dumps({"cwd": "/nowhere"}), {"PROJ-1": UNDER_PLACE}).stdout, "")
        bad = self.run_script("not json", {"PROJ-1": UNDER_PLACE})
        self.assertEqual((bad.returncode, bad.stdout), (0, ""))

    def test_a_corrupt_registry_file_is_skipped(self):
        with tempfile.TemporaryDirectory() as home:
            with open(os.path.join(home, "PROJ-1.json"), "w") as handle:
                handle.write("{broken")
            out = subprocess.run([sys.executable, SCRIPT], input=json.dumps({"cwd": "/r"}), capture_output=True, text=True,
                                 env={**os.environ, "FORGE_REGISTRY_DIR": home})
        self.assertEqual((out.returncode, out.stdout), (0, ""))


if __name__ == "__main__":
    unittest.main()
