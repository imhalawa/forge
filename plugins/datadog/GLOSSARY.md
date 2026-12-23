# Datadog

Questions about your metrics that have a yes or no answer.

## Language

**Metric check**:
A stored question about a metric, with the limit it has to stay above or below.
_Avoid_: Monitor, alert

**Limit**:
The value that decides whether a check holds.
_Avoid_: Threshold

**Window**:
The minutes a check looks at.
_Avoid_: Period, range

**Outcome**:
Holds, fails or no data.
_Avoid_: Status, result
