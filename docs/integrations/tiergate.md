---
catalog_title: TierGate
catalog_description: Enforce fail-closed tool policies, HITL confirmations, and audit sinks
catalog_icon: /integrations/assets/tiergate.png
catalog_tags: ["resilience", "observability"]
---

# TierGate plugin for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

[TierGate](https://github.com/Wilshercky/tiergate) is an Apache-2.0 licensed
Python library that provides an in-process fail-closed tool policy gate,
human-in-the-loop (HITL) confirmation time-to-live (TTL) checks with
secret-redacted read-back summaries, an opt-in prompt-injection context guard,
and JSONL or OpenTelemetry audit sinks. Registering the plugin through
`TiergateAdkPlugin.as_google_adk_plugin()` applies these controls across ADK
tool and model callbacks without requiring an external service or API key.

## Use cases

- **Fail-closed tool authorization**: Bind every tool to a closed-world
  `ToolPolicy` with strict Pydantic argument schemas so unknown tools, extra
  arguments, and denied calls are blocked before execution.
- **Human-in-the-loop confirmations with TTL**: Pause mutating tool calls
  configured with `REQUIRE_APPROVAL`, emit a redacted read-back summary bound to
  the call SHA-256 digest, and reject expired or replayed confirmations.
- **Prompt-injection context guard**: Enable `enable_context_guard` to scan user
  messages and tool outputs for injection signals, apply stage character
  budgets, and isolate untrusted outputs.
- **Structured audit trails**: Emit secret-safe `AuditEvent` records to
  in-memory buffers, `0o600` JSONL files, or OpenTelemetry span events, with
  fail-closed latching if a sink write fails.

## Prerequisites

- Python >= 3.12
- ADK >= 1.14.0
- No external account or API key is required to run in-process policy checks and
  audit sinks. To execute model-backed turns with `InMemoryRunner`, configure
  model credentials as described in the
  [ADK quickstart](/get-started/python/).

## Installation

```bash
pip install "tiergate[adk]"
```

To load declarative `schema_version: 1` YAML policy files with
`load_tool_policy`, install the `yaml` extra:

```bash
pip install "tiergate[adk,yaml]"
```

## Use with agent

Define a closed-world `ToolPolicy` with strict argument schemas, register the
TierGate plugin on an ADK `App`, and attach an `InMemoryAuditSink` to capture
every policy decision.

```python
import asyncio

from google.adk.agents import Agent
from google.adk.apps import App
from google.adk.runners import InMemoryRunner
from google.adk.tools import FunctionTool
from pydantic import BaseModel, ConfigDict
from tiergate import PolicyGateVerdict
from tiergate.adapters.adk import TiergateAdkPlugin
from tiergate.audit import InMemoryAuditSink
from tiergate.policies import ToolPolicy, ToolRule


class OrderLookupArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")
    order_id: str


class RefundArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")
    order_id: str
    amount_usd: float


class PurgeLedgerArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")
    order_id: str


def lookup_order(order_id: str) -> dict[str, str]:
    """Return read-only order status."""
    return {"order_id": order_id, "status": "disputed"}


def issue_refund(order_id: str, amount_usd: float) -> dict[str, object]:
    """Issue a customer refund after human approval."""
    return {"order_id": order_id, "amount_usd": amount_usd, "status": "refunded"}


def purge_ledger(order_id: str) -> dict[str, str]:
    """Delete an order ledger record (blocked by policy)."""
    return {"order_id": order_id, "status": "purged"}


policy = ToolPolicy(
    rules={
        "lookup_order": ToolRule(
            args_model=OrderLookupArgs,
            verdict=PolicyGateVerdict.ALLOW,
        ),
        "issue_refund": ToolRule(
            args_model=RefundArgs,
            verdict=PolicyGateVerdict.REQUIRE_APPROVAL,
        ),
        "purge_ledger": ToolRule(
            args_model=PurgeLedgerArgs,
            verdict=PolicyGateVerdict.DENY,
        ),
    }
)

audit_sink = InMemoryAuditSink()
tiergate_plugin = TiergateAdkPlugin(
    policy=policy,
    enable_hitl_confirmation=True,
    hitl_confirmation_ttl_seconds=120.0,
    audit_sink=audit_sink,
)

root_agent = Agent(
    model="gemini-flash-latest",
    name="order_support_agent",
    instruction="Help users check order status and process approved refunds.",
    tools=[lookup_order, issue_refund, purge_ledger],
)

app = App(
    name="order_support_app",
    root_agent=root_agent,
    plugins=[tiergate_plugin.as_google_adk_plugin()],
)


async def main() -> None:
    runner = InMemoryRunner(app=app)
    plugin_manager = runner.plugin_manager

    # Allowed read-only tool call returns None so ADK executes the tool.
    allow_result = await plugin_manager.run_before_tool_callback(
        tool=FunctionTool(lookup_order),
        tool_args={"order_id": "ORD-101"},
        tool_context=None,
    )
    print("lookup_order:", allow_result)

    # Approval-gated mutating tool call returns a fail-closed block payload.
    approval_result = await plugin_manager.run_before_tool_callback(
        tool=FunctionTool(issue_refund),
        tool_args={"order_id": "ORD-101", "amount_usd": 42.50},
        tool_context=None,
    )
    print("issue_refund:", approval_result)

    # Denied tool call returns a fail-closed block payload.
    deny_result = await plugin_manager.run_before_tool_callback(
        tool=FunctionTool(purge_ledger),
        tool_args={"order_id": "ORD-101"},
        tool_context=None,
    )
    print("purge_ledger:", deny_result)

    print(
        "audit_events:",
        [(e.tool_name, e.verdict, e.reason_code) for e in audit_sink.events],
    )


if __name__ == "__main__":
    asyncio.run(main())
```

When a tool matches an `ALLOW` rule and passes strict schema validation, the
callback returns `None` and ADK proceeds to execute the tool. For a tool marked
`REQUIRE_APPROVAL`, the plugin blocks execution with a structured payload
(`verdict` set to `"require_approval"`). During an active ADK turn with a
`ToolContext`, the plugin also calls `request_confirmation` with a
secret-redacted read-back hint bound to the canonical call SHA-256 digest and
UTC timestamp, then verifies the human approval within
`hitl_confirmation_ttl_seconds`. When a rule sets opt-in
`ToolRule.unverified_text_arg_keys` (available since `tiergate` v0.5.1),
free-text arguments for those keys are separated from verified parameter fields
on the HITL confirmation read-back card. Any tool marked `DENY`, omitted from
the policy, or called with invalid or extra arguments is blocked with a
fail-closed error payload. You can also build a `ToolPolicy` directly from typed
callables using
`ToolPolicy.from_functions(allow=..., require_approval=..., deny=...)`, or load
a declarative `schema_version: 1` YAML or JSON policy file with
`tiergate.guard.load_tool_policy` (YAML files require
`pip install "tiergate[adk,yaml]"`).

The offline callback check above runs without model credentials. To run
end-to-end model turns with `runner.run_async(...)`, configure your model
credentials as shown in the [ADK quickstart](/get-started/python/).

For durable or telemetry-backed logging, pass `JsonlAuditSink` to write
single-line JSONL records to a `0o600` file, `OtelSpanAuditSink` to attach
secret-safe `tiergate.audit` events to the active OpenTelemetry recording span,
or `CompositeAuditSink` to fan out across multiple sinks. To add inbound
prompt-injection scanning, tool-output quarantine, stage character budgets, and
provenance clash checks, set `enable_context_guard=True` on `TiergateAdkPlugin`.

## Configuration

The `TiergateAdkPlugin` constructor accepts keyword-only configuration options.
The table below covers the primary parameters used with ADK agents.

| Parameter | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `policy` | `ToolPolicy \| None` | `None` | Closed-world tool policy mapping tool names to `ToolRule` argument schemas and verdicts. |
| `enable_hitl_confirmation` | `bool` | `False` | Enables two-turn ADK confirmation with SHA-256 argument binding and secret-redacted read-back hints. |
| `hitl_confirmation_ttl_seconds` | `float \| None` | `None` | Optional approval window in seconds; confirmations verified after expiration are rejected with `confirmation_expired`. |
| `audit_sink` | `AuditSink \| None` | `None` | Destination for immutable `AuditEvent` records (`InMemoryAuditSink`, `JsonlAuditSink`, `OtelSpanAuditSink`, or `CompositeAuditSink`). |
| `audit_fail_closed` | `bool` | `True` | Latches the invocation into a fail-closed deny state if the audit sink or UTC clock fails. |
| `enable_context_guard` | `bool` | `False` | Enables prompt-injection scanning, tool-output quarantine, stage character budgets, and provenance clash checks. |
| `enable_model_routing` | `bool` | `False` | Enables opt-in stage-based model selection in `before_model_callback` using `tier_models` and risk escalation. |

## Additional resources

- [TierGate on PyPI](https://pypi.org/project/tiergate/)
- [TierGate on GitHub](https://github.com/Wilshercky/tiergate)
- [TierGate ADK HITL and Audit Quickstart](https://github.com/Wilshercky/tiergate/blob/main/examples/adk_hitl_audit_quickstart.py)
- [Plugins in ADK](/plugins/)
- [Action confirmation for ADK tools](/tools-custom/confirmation/)
