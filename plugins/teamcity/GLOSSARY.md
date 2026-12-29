# TeamCity

Which environments a merged change is deployed to.

## Language

**Deploy**:
The progress of one merged change through all environments.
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
A build that contains the merged change, even if a later change triggered it.
_Avoid_: Matching build

**Waiting**:
The state of a step that starts only when you start it.
_Avoid_: Blocked, pending
