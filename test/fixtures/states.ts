import { stateReader, type States } from '../../src/state/vendor-states'

export const STATES: States = {
  "github": {
    "check": {
      "SUCCESS": "passed", "NEUTRAL": "passed", "SKIPPED": "passed", "STALE": "passed", "COMPLETED": "passed",
      "FAILURE": "failed", "ERROR": "failed", "TIMED_OUT": "failed", "CANCELLED": "failed", "ACTION_REQUIRED": "failed", "STARTUP_FAILURE": "failed",
      "REQUESTED": "running", "QUEUED": "running", "IN_PROGRESS": "running", "WAITING": "running", "PENDING": "running", "EXPECTED": "running"
    },
    "review": {
      "APPROVED": "approved", "CHANGES_REQUESTED": "changes", "REVIEW_REQUIRED": "required",
      "PENDING": "none", "COMMENTED": "none", "DISMISSED": "none"
    },
    "mergeable": { "CONFLICTING": "conflicts", "MERGEABLE": "clean", "UNKNOWN": "unknown" },
    "pullRequest": { "open": "open", "closed": "closed", "merged": "merged" }
  },
  "teamcity": {
    "state": { "queued": "queued", "running": "running", "finished": "finished" },
    "status": { "SUCCESS": "passed", "FAILURE": "failed", "ERROR": "failed", "UNKNOWN": "unknown" },
    "type": { "regular": "build", "composite": "checks", "deployment": "deploy" }
  },
  "jira": {
    "category": { "new": "todo", "indeterminate": "progress", "done": "done" },
    "type": { "Story": "story", "Bug": "bug", "Task": "task", "Sub-task": "task", "Subtask": "task", "Epic": "epic" },
    "status": { "Done": "done", "Closed": "done", "Resolved": "done" },
    "resolution": { "Done": "done", "Fixed": "done", "Won't Do": "cancelled", "Duplicate": "cancelled", "Cannot Reproduce": "cancelled" }
  },
  "tests": {
    "trx": { "Passed": "passed", "Failed": "failed", "NotExecuted": "skipped", "Inconclusive": "skipped", "Timeout": "skipped", "Error": "skipped", "Aborted": "skipped" },
    "jest": { "passed": "passed", "failed": "failed", "pending": "skipped", "skipped": "skipped", "todo": "skipped", "disabled": "skipped" }
  }
}

export const read = stateReader(STATES)
