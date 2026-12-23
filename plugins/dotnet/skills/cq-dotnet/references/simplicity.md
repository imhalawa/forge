# Simplicity

- The simplest code that meets the behaviour: the SDK's high-level API over hand-built low-level requests. Never re-implement what the SDK does.
- A rule's logic lives in the rule that owns it. Never a catch-all extensions class for a domain type (`PaymentMethodExtensions`) to hold rule logic: it inflates the extensions.
