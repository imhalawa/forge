import json
import os
import sys
import tempfile
import unittest

HERE = os.path.dirname(__file__)
sys.path.insert(0, os.path.join(HERE, "..", "server"))
import mcp
import store

URL = "https://github.com/o/r/pull/1"


class Server(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.db = store.connect(self.tmp.name)
        self.addCleanup(self.db.close)

    def call(self, tool, **args):
        reply = mcp.handle(self.db, {"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": tool, "arguments": args}})
        return reply["result"]

    def data(self, tool, **args):
        result = self.call(tool, **args)
        self.assertFalse(result.get("isError"), result)
        return json.loads(result["content"][0]["text"])

    def test_initialize_names_the_server_and_offers_tools(self):
        reply = mcp.handle(self.db, {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-06-18"}})
        self.assertEqual(reply["result"]["serverInfo"]["name"], "forge")
        self.assertIn("tools", reply["result"]["capabilities"])
        self.assertEqual(reply["result"]["protocolVersion"], "2025-06-18")

    def test_a_notification_gets_no_reply(self):
        self.assertIsNone(mcp.handle(self.db, {"jsonrpc": "2.0", "method": "notifications/initialized"}))

    def test_every_tool_has_a_description_and_an_object_schema(self):
        tools = mcp.handle(self.db, {"jsonrpc": "2.0", "id": 2, "method": "tools/list"})["result"]["tools"]
        self.assertEqual(sorted(t["name"] for t in tools), sorted(mcp.TOOLS))
        for t in tools:
            self.assertTrue(t["description"])
            self.assertEqual(t["inputSchema"]["type"], "object")

    def test_registry_tools_edit_and_read_a_run(self):
        self.data("registry_apply", key="P-1", command="upsert", payload={"id": "wt-1", "pr": "S1.1", "subTask": "P-2", "branch": "b", "base": "main", "state": "building"})
        self.assertEqual(self.data("registry_get", key="P-1")["lanes"][0]["state"], "building")
        self.assertEqual(self.data("registry_apply", key="P-1", command="slots"), 3)

    def test_runs_lists_every_run_with_its_registry(self):
        self.data("registry_apply", key="P-1", command="set-plan", payload={"prs": []})
        self.assertEqual([r["key"] for r in self.data("runs")], ["P-1"])

    def test_run_stamps_tool_lists_keys_without_the_registries(self):
        self.data("registry_apply", key="P-1", command="set-plan", payload={"prs": []})
        [stamp] = self.data("run_stamps")
        self.assertEqual(set(stamp), {"key", "mtimeMs"})

    def test_facts_events_lease_and_refresh_tools(self):
        self.data("registry_apply", key="P-1", command="upsert", payload={"id": "wt-1", "pr": "S1.1", "subTask": "P-2", "branch": "b", "base": "main", "state": "merged", "prUrl": URL})
        cell = lambda s: {"tracks": [{"name": None, "env": {"production": {"state": s}}}]}
        self.data("facts_put", pr_url=URL, adapter="teamcity", facet=cell("running"))
        self.data("facts_put", pr_url=URL, adapter="teamcity", facet=cell("done"))
        [event] = self.data("events")
        self.assertIn("is live in production", event["text"])
        self.data("events_seen", ids=[event["id"]])
        self.assertEqual(self.data("events"), [])
        self.assertTrue(self.data("lease", name="poll", owner="a", ttl=60)["held"])
        self.assertFalse(self.data("lease", name="poll", owner="b", ttl=60)["held"])
        self.data("refresh", key="P-1")
        self.assertIsNotNone(self.data("status", key="P-1")["refreshAt"])
        self.assertEqual(self.data("status", key="P-1")["live"], ["P-2"])

    def test_a_refused_command_is_a_tool_error_not_a_crash(self):
        result = self.call("registry_apply", key="P-1", command="patch", arg="nope", payload={})
        self.assertTrue(result["isError"])
        self.assertIn("unknown lane", result["content"][0]["text"])

    def test_an_unknown_tool_and_an_unknown_method_are_errors(self):
        self.assertTrue(self.call("nope")["isError"])
        self.assertEqual(mcp.handle(self.db, {"jsonrpc": "2.0", "id": 3, "method": "nope"})["error"]["code"], -32601)

    def test_the_loop_answers_one_line_per_request(self):
        import io
        out = io.StringIO()
        lines = [json.dumps({"jsonrpc": "2.0", "id": 1, "method": "tools/list"}), "not json", json.dumps({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})]
        mcp.serve(self.db, io.StringIO("\n".join(lines) + "\n"), out)
        replies = [json.loads(l) for l in out.getvalue().splitlines()]
        self.assertEqual([r.get("id") for r in replies], [1, None, 2])
        self.assertEqual(replies[1]["error"]["code"], -32700)

    def test_a_json_registry_in_the_folder_is_imported_on_start(self):
        with open(os.path.join(self.tmp.name, "P-7.json"), "w") as h:
            json.dump({"parent": "P-7", "maxLanes": 4, "lanes": []}, h)
        mcp.start(self.db, self.tmp.name)
        self.assertEqual([r["key"] for r in self.data("runs")], ["P-7"])


if __name__ == "__main__":
    unittest.main()
