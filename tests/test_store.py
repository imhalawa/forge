import json
import os
import sys
import tempfile
import threading
import unittest

HERE = os.path.dirname(__file__)
sys.path.insert(0, os.path.join(HERE, "..", "server"))
sys.path.insert(0, os.path.join(HERE, "..", "scripts"))
import store

PLAN = {"parent": {"key": "PROJ-1", "title": "T"}, "prs": [
    {"pr": "S1.1", "subTask": "PROJ-2", "name": "Add the queue", "base": "main"},
    {"pr": "S1.2", "subTask": "PROJ-3", "name": "Switch the stream", "base": "main"}]}
URL1, URL2 = "https://github.com/o/r/pull/1", "https://github.com/o/r/pull/2"


def lane(id, pr, sub, url, state="merged"):
    return {"id": id, "pr": pr, "subTask": sub, "branch": "b" + id, "base": "main", "state": state, "prUrl": url}


def facet(**envs):
    return {"tracks": [{"name": None, "env": {e: {"state": s, "build": {"number": "7", "url": "https://tc/7"}} for e, s in envs.items()}}]}


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.db = store.connect(self.tmp.name)
        self.addCleanup(self.db.close)

    def seed(self):
        store.apply(self.db, "PROJ-1", "set-plan", None, PLAN)
        store.apply(self.db, "PROJ-1", "upsert", None, lane("wt-1", "S1.1", "PROJ-2", URL1))
        store.apply(self.db, "PROJ-1", "upsert", None, lane("wt-2", "S1.2", "PROJ-3", URL2))


class Registry(Base):
    def test_a_new_run_starts_empty(self):
        self.assertEqual(store.show(self.db, "PROJ-9"), {"parent": None, "maxLanes": 4, "lanes": []})

    def test_commands_change_the_run_and_survive_a_reconnect(self):
        self.seed()
        store.apply(self.db, "PROJ-1", "patch", "wt-1", {"state": "ci"})
        again = store.connect(self.tmp.name)
        self.addCleanup(again.close)
        self.assertEqual([l["state"] for l in store.show(again, "PROJ-1")["lanes"]], ["ci", "merged"])

    def test_a_refused_command_changes_nothing(self):
        self.seed()
        with self.assertRaises(ValueError):
            store.apply(self.db, "PROJ-1", "patch", "nope", {"state": "ci"})
        self.assertEqual(len(store.show(self.db, "PROJ-1")["lanes"]), 2)

    def test_fill_returns_what_it_set(self):
        self.seed()
        self.assertEqual(store.apply(self.db, "PROJ-1", "fill", None, {"trackerUrl": "https://x.atlassian.net"}), ["trackerUrl"])

    def test_slots_and_restack_read_the_run(self):
        self.seed()
        self.assertEqual(store.apply(self.db, "PROJ-1", "slots", None, None), 4)
        self.assertEqual(store.apply(self.db, "PROJ-1", "restack", "wt-1", None), [])

    def test_unknown_command_is_refused(self):
        with self.assertRaises(ValueError):
            store.apply(self.db, "PROJ-1", "drop-table", None, {})

    def test_two_writers_both_land(self):
        self.seed()
        def write(i):
            db = store.connect(self.tmp.name)
            for n in range(10):
                store.apply(db, "PROJ-1", "merge", "gaps", {f"{i}-{n}": {"gap": "x"}})
            db.close()
        threads = [threading.Thread(target=write, args=(i,)) for i in range(3)]
        [t.start() for t in threads]
        [t.join() for t in threads]
        self.assertEqual(len(store.show(self.db, "PROJ-1")["gaps"]), 30)


class Import(Base):
    def test_a_json_registry_is_imported_once_and_kept_as_imported(self):
        path = os.path.join(self.tmp.name, "PROJ-5.json")
        with open(path, "w") as h:
            json.dump({"parent": "PROJ-5", "maxLanes": 4, "lanes": [lane("wt-1", "S1.1", "PROJ-6", URL1)]}, h)
        self.assertEqual(store.import_json(self.db, self.tmp.name), ["PROJ-5"])
        self.assertEqual(store.show(self.db, "PROJ-5")["lanes"][0]["id"], "wt-1")
        self.assertTrue(os.path.exists(path + ".imported"))
        self.assertFalse(os.path.exists(path))
        self.assertEqual(store.import_json(self.db, self.tmp.name), [])

    def test_a_run_already_in_the_store_is_not_overwritten_by_a_late_file(self):
        store.apply(self.db, "PROJ-5", "upsert", None, lane("wt-1", "S1.1", "PROJ-6", URL1, state="review"))
        path = os.path.join(self.tmp.name, "PROJ-5.json")
        with open(path, "w") as h:
            json.dump({"parent": "PROJ-5", "maxLanes": 4, "lanes": [lane("wt-1", "S1.1", "PROJ-6", URL1, state="building")]}, h)
        self.assertEqual(store.import_json(self.db, self.tmp.name), [])
        self.assertEqual(store.show(self.db, "PROJ-5")["lanes"][0]["state"], "review")
        self.assertTrue(os.path.exists(path + ".imported"))

    def test_a_file_another_process_already_moved_is_no_error(self):
        path = os.path.join(self.tmp.name, "PROJ-5.json")
        with open(path, "w") as h:
            json.dump({"parent": "PROJ-5", "maxLanes": 4, "lanes": []}, h)
        original = os.replace
        def race(src, dst):
            original(src, dst)   # the other process wins the rename
            return original(src, dst)
        os.replace = race
        try:
            self.assertEqual(store.import_json(self.db, self.tmp.name), ["PROJ-5"])
        finally:
            os.replace = original

    def test_a_corrupt_file_is_left_alone(self):
        path = os.path.join(self.tmp.name, "PROJ-5.json")
        with open(path, "w") as handle:
            handle.write("{")
        self.assertEqual(store.import_json(self.db, self.tmp.name), [])
        self.assertTrue(os.path.exists(path))


class Facts(Base):
    def test_a_deploy_fact_rolls_up_to_its_sub_task(self):
        self.seed()
        store.facts_put(self.db, URL1, "teamcity", facet(testing="done", acceptance="running", production="pending"))
        self.assertEqual(store.show(self.db, "PROJ-1")["deploy"]["PROJ-2"],
                         {"testing": "done", "acceptance": "running", "production": "pending"})

    def test_a_sub_task_is_in_an_environment_only_when_every_pr_is(self):
        self.seed()
        store.apply(self.db, "PROJ-1", "upsert", None, lane("wt-3", "S1.3", "PROJ-2", "https://github.com/o/r/pull/3"))
        store.facts_put(self.db, URL1, "teamcity", facet(testing="done"))
        store.facts_put(self.db, "https://github.com/o/r/pull/3", "teamcity", facet(testing="queued"))
        self.assertEqual(store.show(self.db, "PROJ-1")["deploy"]["PROJ-2"]["testing"], "running")

    def test_every_track_must_be_done(self):
        self.seed()
        two = {"tracks": [{"name": "api", "env": {"testing": {"state": "done"}}}, {"name": "lambda", "env": {"testing": {"state": "failed"}}}]}
        store.facts_put(self.db, URL1, "teamcity", two)
        self.assertEqual(store.show(self.db, "PROJ-1")["deploy"]["PROJ-2"]["testing"], "failed")

    def test_status_lists_the_sub_tasks_live_in_the_last_environment(self):
        self.seed()
        store.facts_put(self.db, URL1, "teamcity", facet(testing="done", acceptance="done", production="done"))
        store.facts_put(self.db, URL2, "teamcity", facet(testing="done", acceptance="done", production="running"))
        self.assertEqual(store.status(self.db, "PROJ-1")["live"], ["PROJ-2"])

    def test_the_plans_own_environment_names_decide_what_live_is(self):
        self.seed()
        store.apply(self.db, "PROJ-1", "set-plan", None, {**PLAN, "environments": ["staging", "prod"]})
        store.facts_put(self.db, URL1, "teamcity", facet(staging="done", prod="done"))
        self.assertEqual(store.status(self.db, "PROJ-1")["live"], ["PROJ-2"])

    def test_a_fact_is_stored_with_its_read_time(self):
        store.facts_put(self.db, URL1, "github", {"ci": "passing"}, now=100)
        self.assertEqual(store.fact(self.db, URL1, "github"), {"facet": {"ci": "passing"}, "readAt": 100, "ok": True, "why": None, "link": None})

    def test_a_failed_read_keeps_the_last_facet_and_says_why(self):
        store.facts_put(self.db, URL1, "github", {"ci": "passing"}, now=100)
        store.facts_put(self.db, URL1, "github", None, ok=False, why="unreachable", now=200)
        self.assertEqual(store.fact(self.db, URL1, "github"), {"facet": {"ci": "passing"}, "readAt": 200, "ok": False, "why": "unreachable", "link": None})

    def test_a_failed_read_can_carry_a_link_to_fix_it(self):
        store.facts_put(self.db, URL1, "teamcity", None, ok=False, why="notoken", link="https://tc/profile.html?item=accessTokens", now=100)
        self.assertEqual(store.fact(self.db, URL1, "teamcity")["link"], "https://tc/profile.html?item=accessTokens")
        store.facts_put(self.db, URL1, "teamcity", {"tracks": []}, now=200)
        self.assertIsNone(store.fact(self.db, URL1, "teamcity")["link"])

    def test_a_store_made_before_links_gets_the_column(self):
        import sqlite3
        d = tempfile.mkdtemp()
        old = sqlite3.connect(os.path.join(d, "forge.db"))
        old.execute("create table facts (pr_url text not null, adapter text not null, facet text, read_at real not null, ok integer not null, why text, primary key (pr_url, adapter))")
        old.execute("insert into facts values ('u','github',null,1,0,'unknown')")
        old.commit(); old.close()
        db = store.connect(d)
        self.assertEqual(store.fact(db, "u", "github")["link"], None)
        store.facts_put(db, "u", "github", None, ok=False, why="notoken", link="x", now=2)
        self.assertEqual(store.fact(db, "u", "github")["link"], "x")


class Events(Base):
    def test_a_first_read_raises_nothing(self):
        self.seed()
        store.facts_put(self.db, URL1, "teamcity", facet(testing="done", acceptance="done", production="done"))
        self.assertEqual(store.events(self.db), [])

    def test_going_live_raises_one_event_in_plain_words(self):
        self.seed()
        store.facts_put(self.db, URL1, "teamcity", facet(production="running"))
        store.facts_put(self.db, URL1, "teamcity", facet(production="done"))
        store.facts_put(self.db, URL1, "teamcity", facet(production="done"))
        [event] = store.events(self.db)
        self.assertEqual((event["run"], event["kind"], event["text"]), ("PROJ-1", "deploy", "Add the queue is live in production."))

    def test_a_failure_and_a_forgotten_deploy_are_raised(self):
        self.seed()
        store.facts_put(self.db, URL1, "teamcity", facet(acceptance="running"))
        store.facts_put(self.db, URL1, "teamcity", facet(acceptance="failed"))
        store.facts_put(self.db, URL2, "teamcity", facet(testing="pending"))
        store.facts_put(self.db, URL2, "teamcity", facet(testing="waiting"))
        self.assertEqual([e["text"] for e in store.events(self.db)],
                         ["Add the queue failed in acceptance.", "Switch the stream is merged, but nobody started its deploy in testing."])

    def test_a_seen_event_is_not_listed_again(self):
        self.seed()
        store.facts_put(self.db, URL1, "teamcity", facet(production="running"))
        store.facts_put(self.db, URL1, "teamcity", facet(production="done"))
        store.events_seen(self.db, [e["id"] for e in store.events(self.db)])
        self.assertEqual(store.events(self.db), [])


class Lease(Base):
    def test_one_owner_holds_it_until_it_expires(self):
        self.assertTrue(store.lease(self.db, "poll", "a", 60, now=0)["held"])
        self.assertFalse(store.lease(self.db, "poll", "b", 60, now=30)["held"])
        self.assertTrue(store.lease(self.db, "poll", "a", 60, now=40)["held"])
        self.assertTrue(store.lease(self.db, "poll", "b", 60, now=101)["held"])

    def test_refresh_is_visible_in_status_until_a_newer_read(self):
        self.seed()
        store.refresh(self.db, "PROJ-1", now=500)
        self.assertEqual(store.status(self.db, "PROJ-1")["refreshAt"], 500)


class Runs(Base):
    def test_runs_lists_each_registry_with_a_change_stamp(self):
        self.seed()
        [run] = store.runs(self.db)
        self.assertEqual(run["key"], "PROJ-1")
        self.assertEqual(len(run["registry"]["lanes"]), 2)
        self.assertIsInstance(run["mtimeMs"], (int, float))

    def test_runs_carry_the_refresh_request_the_poller_answers(self):
        self.seed()
        self.assertIsNone(store.runs(self.db)[0]["refreshAt"])
        store.refresh(self.db, "PROJ-1", now=500)
        self.assertEqual(store.runs(self.db)[0]["refreshAt"], 500)

    def test_a_fact_changes_the_stamp_of_its_run(self):
        self.seed()
        before = store.runs(self.db)[0]["mtimeMs"]
        store.facts_put(self.db, URL1, "teamcity", facet(testing="done"), now=before / 1000 + 5)
        self.assertGreater(store.runs(self.db)[0]["mtimeMs"], before)


class Stamps(Base):
    def test_run_stamps_are_small_and_follow_the_runs_stamp(self):
        self.seed()
        [stamp] = store.run_stamps(self.db)
        self.assertEqual(set(stamp), {"key", "mtimeMs"})
        self.assertEqual(stamp["key"], "PROJ-1")
        self.assertEqual(stamp["mtimeMs"], store.runs(self.db)[0]["mtimeMs"])


if __name__ == "__main__":
    unittest.main()
