---
catalog_title: VERNOT
catalog_description: Sign every tool call and answer into a verifiable trail
catalog_icon: /integrations/assets/vernot.png
catalog_tags: ["observability"]
---

# VERNOT plugin for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

The [VERNOT ADK plugin](https://github.com/cipherandrowhq/vernot-protocol/blob/main/kit/vernot-py/vernot/adk.py)
writes a signed trail of what your agent does. Every tool call, tool result, tool error and final answer is
signed with the agent's own ML-DSA-44 key (NIST FIPS 204, quantum safe) and carries the SHA-256 of the record
before it. Anyone with the agent's public key can check the trail later, offline. VERNOT is an open protocol
under the Apache 2.0 license.

## Use cases

- **Audit trail for tool use**: Keep a record of each call an agent made and what came back, signed by that agent.
- **Tamper evidence**: A changed, missing, reordered or copied in record fails the check.
- **Shareable evidence**: Record with `redactable=True` to sign digests of arguments and outputs, then share a copy
  without the values that still verifies.
- **Stop unstamped calls**: With a stamping service and `stamp="required"`, a tool does not run unless its call was
  stamped first.

## Prerequisites

- Python 3.10 or later
- ADK 2 or later
- No account or API key for signing. Stamping (timestamped receipts) is optional and uses a VERNOT Cloud API key.

## Installation

```bash
pip install "vernot[adk]"
```

## Use with agent

```python
import asyncio

from google.adk.agents import Agent
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types
from vernot import Vernot, load_or_create_identity, load_trail, public_record, verify_trail
from vernot.adk import VernotAdkPlugin


def get_rate(origin: str, destination: str) -> dict:
    """Returns a freight rate quote between two cities."""
    return {"origin": origin, "destination": destination, "rate_usd": 1850}


root_agent = Agent(
    model="gemini-flash-latest",
    name="rates_agent",
    instruction="Quote freight rates with the get_rate tool.",
    tools=[get_rate],
)

me = load_or_create_identity()  # ML-DSA-44 key, saved in ~/.vernot on the first run
plugin = VernotAdkPlugin(Vernot(me, []), path="trail.jsonl")


async def main():
    sessions = InMemorySessionService()
    runner = Runner(agent=root_agent, app_name="rates", session_service=sessions, plugins=[plugin])
    session = await sessions.create_session(app_name="rates", user_id="user")
    message = types.Content(role="user", parts=[types.Part(text="Quote Chicago to Dallas")])
    async for event in runner.run_async(user_id="user", session_id=session.id, new_message=message):
        pass

    report = verify_trail(load_trail("trail.jsonl"), [public_record(me)])
    print(report.ok, report.problems)


asyncio.run(main())
```

The plugin sees every agent the runner drives. It records each tool call before the tool runs and leaves the
tool's own result and errors unchanged.

## Configuration

Option | Description
------ | -----------
`path` | JSONL file to append signed records to. Records are also kept in `plugin.trail.records`.
`to` | Key ID the records are addressed to, such as an auditor. Defaults to the agent's own key.
`stamper` | A `vernot.Stamper` that gets a timestamped receipt for each record from a stamping service.
`stamp` | `"best_effort"` (default) stamps in the background. `"required"` raises before the tool runs if its call could not be stamped, which stops the run.
`redactable` | Sign salted digests of arguments and outputs instead of the values.
`record_output` | Record the final answer. Default `True`.

## What a trail proves

The records were signed by this key, in this order, and none were changed, reordered or removed before the last
record. Records cut from the end are only caught if you keep the hash of the last record elsewhere, for example in
a stamp. A trail does not prove that a tool did what its result says.

## Additional resources

- [VERNOT quickstart](https://vernot.dev/quickstart)
- [vernot on PyPI](https://pypi.org/project/vernot/)
- [VERNOT on GitHub](https://github.com/cipherandrowhq/vernot-protocol)
