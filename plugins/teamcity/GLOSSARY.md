# TeamCity

How far a merged change has come through your environments.

## Language

**Deploy**:
The way of one merged change through all environments.
_Avoid_: Release, rollout

**Step**:
One environment within a deploy.
_Avoid_: Stage

**Track**:
One of several pipelines that deploy the same repository.
_Avoid_: Lane, variant

**Pipeline**:
The TeamCity project that deploys a repository.
_Avoid_: Job

**Carrying build**:
A build that contains the merged change, also when a later change started it.
_Avoid_: Matching build

**Waiting**:
The state of a step that only starts when you say so.
_Avoid_: Blocked, pending
