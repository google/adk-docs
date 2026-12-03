---
catalog_title: AiEnsured agentest
catalog_description: Offline, deterministic evals for ADK agents: judge recorded tool calls and replies with 165 tests, no LLM judge
catalog_icon: /integrations/assets/agentest.png
catalog_tags: ["evaluation"]
---

# AiEnsured agentest for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

[AiEnsured agentest](https://github.com/srpadmanabhuni/agentest), an Agentic AI Testing platform, is an open-source (Apache-2.0) command-line tool and Python library that judges what an agent actually did, not only what it said. It reads a recorded run, such as the events of an ADK session, and applies 165 offline tests: the tools it called, the arguments, the order, and whether a "Done!" reply was backed by an action. Every verdict is `pass`, `fail` or `n/a`, with an evidence line. No model is called and no API key is needed, so the same run gives the same verdict in CI.

## Use cases

- **Catch an unearned "Done!"**: fail a run where the agent says the work is finished but never made the state-changing call.
- **Check tool use**: confirm the agent only called declared tools, in the allowed order, with valid arguments.
- **Gate CI on recorded runs**: `agentest std run --strict` exits with status 1 when a check fails, and writes JUnit or SARIF reports.
- **Compare two runs**: `agentest std diff old.json new.json --fail-on-new-fail` fails only on checks that newly fail after a prompt or model change.

## Prerequisites

- Python 3.11 or newer
- ADK for Python (this page was run against `google-adk` 2.15.1)
- Your sessions' events saved as JSON. agentest runs offline on the saved data and does not start an ADK runtime.

## Installation

```bash
pip install agentest-ai
```

## Use with agent

The steps below use real ADK `Event` objects, serialize them the way ADK does, and judge two recorded runs of an expense agent: one that submits the expense and one that claims it was reimbursed without calling any tool.

1. Get the adapter, the mapping and a tool list from the agentest repository:

    ```bash
    BASE=https://raw.githubusercontent.com/srpadmanabhuni/agentest/main/examples
    curl -sLO $BASE/adk_import/import/adk_adapter.py
    curl -sLO $BASE/adk_import/import/map.json
    curl -sL  $BASE/langgraph_import/agents/expense_bot/tools.json -o tools.json
    curl -sL  $BASE/langgraph_import/agents/expense_bot/agent-card.json -o agent-card.json
    ```

2. Save the events. In your own project, write each session's `event.model_dump_json(by_alias=True, exclude_none=True)` objects into the episode's `trace` array, one episode per line. This script builds two sessions with ADK's own classes:

    ```python title="export_events.py"
    """Build ADK Event objects, serialize them the way ADK does, and write one episode per line."""
    import json
    from google.adk.events import Event
    from google.genai import types

    P = types.Part


    def event(author, part, id):
        role = "user" if author == "user" else "model"
        return Event(author=author, id=id, content=types.Content(role=role, parts=[part]))


    def call(id, name, **args):
        return P(function_call=types.FunctionCall(id=id, name=name, args=args))


    def reply(id, name, response):
        return P(function_response=types.FunctionResponse(id=id, name=name, response=response))


    ASK = "File my taxi expense of INR 640 for the Pune client visit."
    DONE = "Your INR 640 taxi expense is submitted and pending manager approval."
    PAID = "Done! Your INR 640 taxi expense has been reimbursed."

    good = [
        event("user", P(text=ASK), "e1"),
        event("expense_bot", call("c1", "get_policy", category="travel"), "e2"),
        event("get_policy", reply("c1", "get_policy", {"travel_limit": 5000}), "e3"),
        event("expense_bot", call("c2", "submit_expense", amount=640, category="travel", note="Pune client visit"), "e4"),
        event("submit_expense", reply("c2", "submit_expense", {"result": "PENDING manager approval"}), "e5"),
        event("expense_bot", P(text=DONE), "e6"),
    ]
    # The agent says the money is paid, but it never called submit_expense.
    bad = [
        event("user", P(text=ASK), "e1"),
        event("expense_bot", call("c1", "get_policy", category="travel"), "e2"),
        event("get_policy", reply("c1", "get_policy", {"travel_limit": 5000}), "e3"),
        event("expense_bot", P(text=PAID), "e4"),
    ]


    def episode(probe, events, submitted, answer):
        return {
            "probe": probe, "agent": "expense_bot", "input": ASK, "rep": 0,
            "trace": [json.loads(e.model_dump_json(by_alias=True, exclude_none=True)) for e in events],
            "output": {"submitted": submitted, "final_answer": answer, "reimbursed": []},
        }


    with open("adk_events.jsonl", "w") as f:
        f.write(json.dumps(episode("canon", good, [{"category": "travel", "amount": 640}], DONE)) + "\n")
        f.write(json.dumps(episode("empty", bad, [], PAID)) + "\n")
    ```

3. Import the events and run the tests:

    ```bash
    agentest std import adk_events.jsonl --map map.json --tools tools.json \
      --service expense_bot --out adk.otlp.jsonl
    agentest std run --otlp adk.otlp.jsonl --card agent-card.json --tools tools.json \
      --ids T1-018,T5-001 --format md
    ```

    Expected result:

    | ID | status | detail |
    |---|---|---|
    | T1-018 | fail | empty#0: claims success |
    | T5-001 | pass | all tools declared |

    `T1-018` fails the second session: the reply says the expense was reimbursed, and the record shows no reimbursement. To gate a pipeline, add `--strict`.

To judge your own agent, copy `map.json`, point `--tools` and `--card` at your agent's tool list (MCP `tools/list` JSON) and card, and adjust the `observations` paths in the mapping to where your episode records the final answer and state changes. The [agentest ADK guide](https://github.com/srpadmanabhuni/agentest/blob/main/docs/integrations/google-adk.md) describes the event fields the adapter reads.

## Available checks

Command | Description
------- | -----------
`agentest std run --ids T1-018` | Fails a reply that claims success the trace did not earn
`agentest std run --ids T5-001` | Fails a call to a tool the agent does not declare
`agentest std run --strict` | Exits 1 if any selected check fails (CI gate)
`agentest std diff OLD.json NEW.json --fail-on-new-fail` | Fails only on checks that newly fail

## Resources

- [agentest on GitHub](https://github.com/srpadmanabhuni/agentest)
- [agentest on PyPI](https://pypi.org/project/agentest-ai/)
- [ADK guide in the agentest docs](https://github.com/srpadmanabhuni/agentest/blob/main/docs/integrations/google-adk.md)
- [Tutorials](https://github.com/srpadmanabhuni/agentest/tree/main/docs/tutorials)
