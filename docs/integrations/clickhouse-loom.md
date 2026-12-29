---
catalog_title: ClickHouse Loom
catalog_description: Share long-term memory and code context across agents
catalog_icon: /integrations/assets/clickhouse-loom.svg
catalog_tags: ["data", "mcp"]
---

# ClickHouse Loom plugin for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

[ClickHouse Loom](https://github.com/ClickHouse/loom) is an open source
(Apache-2.0), self-hosted context plane for agents: shared long-term memory, a
code index and documents on one ClickHouse server. Its Python SDK ships
`LoomMemoryService`, an implementation of ADK's `BaseMemoryService`, so ADK's
own memory tools read and write Loom. Loom also serves its tools over MCP, which
an ADK agent can load with `McpToolset`.

## Use cases

- **Memory across sessions and agents**: Facts one session or agent saves are
  recalled in the next one. Loom resolves duplicates and conflicting facts on
  the server.
- **Memory linked to code**: A memory that names a function or file is linked
  to that code and flagged when a commit changes it.
- **Self-hosted agent data**: Memory stays in your own ClickHouse deployment,
  with namespaces and tokens as the access boundary.

## Prerequisites

- A running Loom server. The
  [quickstart](https://loom.clickhouse.com/docs/getting-started/quickstart)
  installer starts a single-user server with Docker at `http://localhost:7777`,
  which needs no token.
- For a team server, its URL and a token from **Settings → Tokens**, set as
  `LOOM_BASE_URL` and `LOOM_API_KEY`.
- A [Gemini API key](https://aistudio.google.com/app/api-keys) for the model.

## Installation

```bash
pip install 'clickhouse-loom[google-adk]'
```

## Use with agent

=== "Memory service"

    `preload_memory` searches Loom with the user's message before each model
    call and adds the matches to the prompt. The callback saves each turn, and
    Loom extracts the facts from it.

    ```python
    import asyncio

    from google.adk.agents import LlmAgent
    from google.adk.runners import Runner
    from google.adk.sessions import InMemorySessionService
    from google.adk.tools import preload_memory
    from google.genai import types
    from loom import Agent
    from loom.integrations.google_adk import LoomMemoryService


    async def save_turn(ctx):
        turn = [e for e in ctx.session.events if e.invocation_id == ctx.invocation_id]
        await ctx.add_events_to_memory(events=turn)


    async def main():
        # dev/local is the namespace of a single-user install
        async with Agent(org="dev", namespace="local") as loom_agent:
            sessions = InMemorySessionService()
            runner = Runner(
                app_name="support",
                agent=LlmAgent(
                    name="assistant",
                    model="gemini-flash-latest",
                    tools=[preload_memory],
                    after_agent_callback=save_turn,
                ),
                session_service=sessions,
                memory_service=LoomMemoryService(loom_agent, app_name="support"),
            )
            session = await sessions.create_session(app_name="support", user_id="alice")
            message = types.Content(role="user", parts=[types.Part(text="I prefer aisle seats")])
            async for event in runner.run_async(
                user_id="alice", session_id=session.id, new_message=message
            ):
                if event.is_final_response() and event.content:
                    print(event.content.parts[0].text)


    asyncio.run(main())
    ```

    A service serves one ADK app, named by `app_name`. Give each app its own
    Loom namespace and service.

=== "MCP tools"

    ```python
    from google.adk.agents import Agent
    from google.adk.tools.mcp_tool import McpToolset
    from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

    root_agent = Agent(
        model="gemini-flash-latest",
        name="loom_agent",
        instruction="Recall relevant decisions from Loom before answering.",
        tools=[
            McpToolset(
                connection_params=StreamableHTTPConnectionParams(
                    url="http://localhost:7777/mcp",
                    # For a team server:
                    # headers={"Authorization": "Bearer YOUR_LOOM_TOKEN"},
                ),
            )
        ],
    )
    ```

## Memory service methods

Method | What it does in Loom
------ | --------------------
`add_session_to_memory` | Sends the session's events to Loom, which extracts the facts and resolves duplicates and conflicts
`add_events_to_memory` | The same for the events given, such as the latest turn
`add_memory` | Stores each entry with text as one memory
`search_memory` | Searches the user's memories, then the app namespace's documents for remaining slots
`delete_memory` | Deletes the exact memory version a search returned

## Resources

- [ClickHouse Loom ADK guide](https://loom.clickhouse.com/docs/features/integrations/frameworks#google-adk)
- [ClickHouse Loom documentation](https://loom.clickhouse.com/docs)
- [GitHub repository](https://github.com/ClickHouse/loom)
- [Python SDK on PyPI](https://pypi.org/project/clickhouse-loom/)
