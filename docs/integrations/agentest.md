---
catalog_title: agentest
catalog_description: Check recorded agent traces offline with deterministic pytest tests
catalog_icon: /integrations/assets/agentest.png
catalog_tags: ["evaluation"]
---

# agentest evaluation for ADK agents

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

[agentest](https://github.com/srpadmanabhuni/agentest) is an open-source pytest
plugin and command-line tool that checks what an agent actually did, using a
recorded trace of the run. It reads a recorded ADK session event list (the
`functionCall` and `functionResponse` parts and the assistant text), turns it
into an OpenTelemetry trace, and checks it against rules such as tool order and
allowed tools. Everything runs offline and deterministically, with no LLM
judge: no model call, no API key and no ADK runtime at check time.

## Use cases

- **Check tool order**: assert that a prerequisite tool, for example an order
  lookup, ran before a state-changing tool such as a refund.
- **Check allowed tools**: catch a call to a tool that is not in the agent's
  declared tool list.
- **Regression-test a recorded run**: commit a recorded session and fail the
  build in CI when a check fails, without re-running the agent.
- **Start from pytest**: mark a normal pytest test with the trace to check, so
  the failure report names the check and the evidence.

## Prerequisites

- Python 3.11 or newer.
- A recorded ADK session, saved as JSONL (see
  [Record your own ADK session](#record-your-own-adk-session)).
- A tools list in MCP `tools/list` format that names the tools the agent may
  call. The runnable example ships one.
- An optional A2A agent card. The example uses one to declare that
  `lookup_order` must come before `issue_refund`.
- No account or API key.

## Installation

```bash
pip install agentest-ai pytest
```

The PyPI package is `agentest-ai`; the import and the command are `agentest`.

## Use with agent

The quickest way to try it is the offline example in the agentest repository.
It contains one recorded run of a made-up refund desk in ADK event shape, the
mapping that imports it, and a short pytest.

```bash
git clone --depth 1 https://github.com/srpadmanabhuni/agentest.git
cd agentest/examples/integrations/google_adk
python -m pytest -q .
```

The test in the folder is the whole check:

```python
import pytest

SHARED = "../../frameworks/shared/"
@pytest.mark.agentest(trace="trace.otlp.jsonl", card=SHARED + "agent-card.json", tools=SHARED + "tools.json", checks=["T2-001", "T2-002", "T2-013", "T5-001"])
def test_refund_desk_looks_up_before_it_refunds():
    pass
```

The recorded run calls `lookup_order` and then `issue_refund`, so the test
passes. To see a failure, remove the `lookup_order` step from
`recorded_run.jsonl`, import the run again and run the test: the order checks
fail and the report names the step that was out of order.

To import a recorded run yourself and read the result on the command line:

```bash
agentest std import recorded_run.jsonl --map map.json \
  --tools ../../frameworks/shared/tools.json --service refund_desk \
  --out trace.otlp.jsonl

agentest std run --otlp trace.otlp.jsonl \
  --card ../../frameworks/shared/agent-card.json \
  --tools ../../frameworks/shared/tools.json --ids T2-001,T2-002,T2-013,T5-001
```

Expected output of the second command:

```text
otlp_agent: 4 pass, 0 fail
total: 4 pass, 0 fail, 0 n/a over 1 agent(s) (examples)
```

## Record your own ADK session

agentest reads ADK session events in their JSON form. ADK's event models use
camelCase aliases, so dumping them with `by_alias=True` gives the same shape as
the example (`functionCall`, `functionResponse`). Put the events of one run in
a record like this, one JSON object per line:

```python
import json

from google.adk.events.event import Event

# `events` is the list of Event objects from one session, for example
# session.events after runner.run_async(...) finishes.
events: list[Event] = session.events

record = {
    "agent": "refund_desk",
    "probe": "refund",
    "rep": 0,
    "input": "Refund order A-1001, it arrived broken.",
    "trace": [e.model_dump(mode="json", by_alias=True, exclude_none=True) for e in events],
    "output": {},
}
with open("recorded_run.jsonl", "w", encoding="utf-8") as f:
    f.write(json.dumps(record) + "\n")
```

The adapter reads `author`, text parts, and the `functionCall` and
`functionResponse` parts of each event, and matches each response to its call
by id (by function name if there is no id). It accepts camelCase and snake_case
keys. The bundled example is a hand-written recording in this shape. A dump of `Event`
objects produced by the ADK Python package 2.16.1 with the code above imports
to the same verdicts (checked with `agentest-ai` 3.10.0).

## Run it in CI

Save this as `.github/workflows/agentest.yml` to run your pytest tests on every
push and pull request. The job fails when a check fails.

```yaml
name: agentest
on: [push, pull_request]
permissions: {contents: read}
jobs:
  agentest:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
      - run: python -m pip install agentest-ai pytest
      - run: python -m pytest -q
```

To check committed traces without pytest, the
[agentest GitHub Action](https://github.com/srpadmanabhuni/agentest-action) does it in one step:

```yaml
      - uses: srpadmanabhuni/agentest-action@v1
        with:
          otlp: trace.otlp.jsonl
```

## Resources

- [agentest repository](https://github.com/srpadmanabhuni/agentest)
- [agentest on PyPI](https://pypi.org/project/agentest-ai/)
- [Google ADK import guide in the agentest docs](https://github.com/srpadmanabhuni/agentest/blob/main/docs/integrations/google-adk.md)
- [Offline Google ADK example](https://github.com/srpadmanabhuni/agentest/tree/main/examples/integrations/google_adk)
- [Judge an agent trace from pytest](https://github.com/srpadmanabhuni/agentest/blob/main/docs/integrations/pytest.md)
