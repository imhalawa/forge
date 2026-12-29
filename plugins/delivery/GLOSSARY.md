# Delivery

How one ticket is being delivered. It stores what no other tool records: which part became which pull request, who builds it, and what comes next. The ticket itself belongs to its tracker.

## Language

**Run**:
All stored data about delivering one ticket.
_Avoid_: Registry, record, state file

**Part**:
A piece of the work that becomes one pull request.
_Avoid_: Row, slice

**Lane**:
The place where one part is being built: a branch, a working folder and a session.
_Avoid_: Slot, worker

**Plan**:
The parts of a run and the order they are built in.

**Next action**:
What happens next, and who does it: Forge, an agent or you.
_Avoid_: Step, to-do

**Question**:
A choice that only you can make.
_Avoid_: Prompt, approval

**Proof**:
Whether an acceptance criterion passed when it was checked.
_Avoid_: Verification result

**Missing part**:
Work the plan missed, found during building.
_Avoid_: Gap, missing piece
