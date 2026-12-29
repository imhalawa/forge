# Datadog

Your metrics, and checks of them against limits.

## Language

**Series**:
The values of one metric over time.
_Avoid_: Timeseries, data

**Metric check**:
A stored question about a metric, with the limit it has to stay above or below.
_Avoid_: Monitor, alert

**Limit**:
The value that decides whether a check passes.
_Avoid_: Threshold

**Window**:
The minutes a query looks at.
_Avoid_: Period, range

**Outcome**:
Passed, failed or no data.
_Avoid_: Status, result
