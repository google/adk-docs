---
catalog_title: Recallic
catalog_description: Add self-hosted long-term memory to agents without LLM calls
catalog_icon: /integrations/assets/recallic.png
catalog_tags: ["data"]
---

# Recallic memory service for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

The [`recallic-adk`](https://pypi.org/project/recallic-adk/) package provides
`RecallicMemoryService`, a `BaseMemoryService` backed by a self-hosted
[Recallic](https://www.recallic.com) server. Storing and searching memories make
no LLM calls: Recallic uses a local embedding model and a small local
reading-comprehension model. When no stored memory answers a query, the
`search_memory` method returns no memories instead of near-misses.

## Use cases

- **Self-hosted memory**: Keep agent memory on your own server (Docker) when a
  managed memory service is not an option.
- **Multi-user apps**: Memories are kept separate per ADK `user_id` and per
  `app_name`.
- **Facts that change**: When a user updates something they said before,
  Recallic answers with the current fact. Stored events keep their original
  timestamps.

## Prerequisites

- Python 3.10 or later and ADK 2.0 or later
- A running Recallic server
  ([quickstart](https://github.com/Recallic/Recallic/blob/main/docs/quickstart.md))
  and an API key with role `service`, which can act for each ADK `user_id`

## Installation

```bash
pip install recallic-adk
```

## Use with agent

```python
import asyncio
import os

from google.adk.agents import Agent
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.adk.tools import load_memory
from google.genai import types
from recallic_adk import RecallicMemoryService

memory = RecallicMemoryService(
    api_key=os.environ["RECALLIC_SERVICE_KEY"],
    base_url="http://localhost:8000",
)

root_agent = Agent(
    name="assistant",
    model="gemini-flash-latest",
    instruction="Use load_memory to recall what the user told you in earlier conversations.",
    tools=[load_memory],
)

runner = Runner(
    agent=root_agent,
    app_name="my_app",
    session_service=InMemorySessionService(),
    memory_service=memory,
)


async def say(session_id: str, text: str) -> None:
    message = types.Content(role="user", parts=[types.Part(text=text)])
    async for event in runner.run_async(
        user_id="u1", session_id=session_id, new_message=message
    ):
        if event.is_final_response() and event.content:
            print(event.content.parts[0].text)


async def main():
    # First conversation: the user says something worth remembering
    first = await runner.session_service.create_session(app_name="my_app", user_id="u1")
    await say(first.id, "I moved to Pune last month.")

    # Store the finished conversation in Recallic
    first = await runner.session_service.get_session(
        app_name="my_app", user_id="u1", session_id=first.id
    )
    await memory.add_session_to_memory(first)

    # A new conversation: the agent recalls it with load_memory
    second = await runner.session_service.create_session(app_name="my_app", user_id="u1")
    await say(second.id, "Which city do I live in now?")


asyncio.run(main())
```

## Available methods

| Method | Description |
| ---- | ---- |
| `add_session_to_memory(session)` | Stores one memory per text event, with the event's original time. Storing the same session again does not duplicate memories. |
| `add_events_to_memory(app_name, user_id, events, ...)` | Stores an explicit list of events. |
| `add_memory(app_name, user_id, memories, ...)` | Stores `MemoryEntry` objects directly. |
| `search_memory(app_name, user_id, query)` | Returns the memories that answer the query, or none. Each `MemoryEntry.custom_metadata` carries the relevance and trust scores. |
| `delete_memory(app_name, user_id, memory_id)` | Deletes one memory by its ID (the `MemoryEntry.id` from `search_memory`). |

## Additional resources

- [Package source](https://github.com/Recallic/Recallic/tree/main/integrations/google-adk):
  source code, tests, and examples.
- [PyPI package](https://pypi.org/project/recallic-adk/): releases and install
  instructions.
- [ADK Memory overview](/sessions/memory/): how ADK uses memory services.
