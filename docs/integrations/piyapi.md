---
catalog_title: PiyAPI
catalog_description: Recall what users said across sessions and save what lasts
catalog_icon: /integrations/assets/piyapi.png
catalog_tags: ["data", "mcp"]
---

# PiyAPI MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [PiyAPI MCP Server](https://github.com/Negentro-ai/piyapi-sdks/tree/main/packages/mcp-server)
connects your ADK agent to [PiyAPI](https://piyapi.cloud), a hosted long-term
memory service for AI agents. Your agent can save facts, preferences, and
decisions as memories, then recall the relevant ones in a later session.

The hosted server runs at `https://mcp.piyapi.cloud/mcp` over streamable HTTP.
You can also run the server locally with `npx`. Both connect to the same
PiyAPI account.

## Use cases

- **Cross-session recall**: Before answering, the agent fetches the memories
  that relate to the user's question, so it remembers names, projects, and
  preferences from earlier conversations.

- **Saving what lasts**: When the user states a fact or a standing
  instruction, the agent stores it as a memory instead of losing it when the
  session ends.

- **Keeping memories current**: The agent updates a memory when a fact
  changes, or deletes one the user asks it to forget.

## Prerequisites

- For Python, install ADK with the MCP extra:
  `pip install "google-adk[mcp]"`
- For TypeScript, install ADK and the MCP SDK peer dependency:
  `npm install @google/adk @modelcontextprotocol/sdk`
- Create a free [PiyAPI account](https://piyapi.cloud) and generate an API key
  from the dashboard. Set it as an environment variable:
  `export PIYAPI_API_KEY="your-piyapi-api-key"`
- For the local server, install Node.js 18 or later

## Use with agent

=== "Python"

    === "Remote MCP Server"

        ```python
        import os

        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

        PIYAPI_API_KEY = os.environ["PIYAPI_API_KEY"]

        root_agent = Agent(
            model="gemini-flash-latest",
            name="piyapi_agent",
            instruction=(
                "You are a helpful assistant with long-term memory. "
                "Call get_memory_context before answering a question about the "
                "user or their past conversations. Call store_memory when the "
                "user shares something worth remembering."
            ),
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://mcp.piyapi.cloud/mcp",
                        headers={
                            "Authorization": f"Bearer {PIYAPI_API_KEY}",
                        },
                        timeout=30,
                    ),
                    tool_filter=[
                        "get_memory_context",
                        "search_memories",
                        "store_memory",
                        "ask_memory",
                        "update_memory",
                        "delete_memory",
                    ],
                )
            ],
        )
        ```

    === "Local MCP Server"

        ```python
        import os

        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StdioConnectionParams
        from mcp import StdioServerParameters

        PIYAPI_API_KEY = os.environ["PIYAPI_API_KEY"]

        root_agent = Agent(
            model="gemini-flash-latest",
            name="piyapi_agent",
            instruction=(
                "You are a helpful assistant with long-term memory. "
                "Call get_memory_context before answering a question about the "
                "user or their past conversations. Call store_memory when the "
                "user shares something worth remembering."
            ),
            tools=[
                McpToolset(
                    connection_params=StdioConnectionParams(
                        server_params=StdioServerParameters(
                            command="npx",
                            args=[
                                "-y",
                                "@piyapi/mcp-server",
                            ],
                            env={
                                "PIYAPI_API_KEY": PIYAPI_API_KEY,
                                "PIYAPI_MCP_PROFILE": "core",
                            },
                        ),
                        timeout=30,
                    ),
                )
            ],
        )
        ```

=== "TypeScript"

    === "Remote MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const PIYAPI_API_KEY = process.env.PIYAPI_API_KEY;

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "piyapi_agent",
            instruction:
                "You are a helpful assistant with long-term memory. " +
                "Call get_memory_context before answering a question about the " +
                "user or their past conversations. Call store_memory when the " +
                "user shares something worth remembering.",
            tools: [
                new MCPToolset(
                    {
                        type: "StreamableHTTPConnectionParams",
                        url: "https://mcp.piyapi.cloud/mcp",
                        transportOptions: {
                            requestInit: {
                                headers: {
                                    Authorization: `Bearer ${PIYAPI_API_KEY}`,
                                },
                            },
                        },
                    },
                    [
                        "get_memory_context",
                        "search_memories",
                        "store_memory",
                        "ask_memory",
                        "update_memory",
                        "delete_memory",
                    ],
                ),
            ],
        });

        export { rootAgent };
        ```

    === "Local MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const PIYAPI_API_KEY = process.env.PIYAPI_API_KEY ?? "";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "piyapi_agent",
            instruction:
                "You are a helpful assistant with long-term memory. " +
                "Call get_memory_context before answering a question about the " +
                "user or their past conversations. Call store_memory when the " +
                "user shares something worth remembering.",
            tools: [
                new MCPToolset({
                    type: "StdioConnectionParams",
                    serverParams: {
                        command: "npx",
                        args: ["-y", "@piyapi/mcp-server"],
                        env: {
                            PIYAPI_API_KEY: PIYAPI_API_KEY,
                            PIYAPI_MCP_PROFILE: "core",
                        },
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

Tell the agent something on the first turn (for example, *"I'm moving to
Berlin in March"*), then start a new session and ask about it. The agent calls
`get_memory_context` and answers from the stored memory.

## Available tools

The samples above limit the agent to the six core memory tools:

Tool | Description
---- | -----------
`get_memory_context` | Returns the memories relevant to a question, dated and oldest first, for the agent to answer from
`search_memories` | Hybrid semantic and keyword search across memories, with ranked results
`store_memory` | Stores a new memory, which is embedded and indexed for later recall
`ask_memory` | Asks a question against stored memories and returns an answer with source citations
`update_memory` | Updates an existing memory and keeps the earlier version
`delete_memory` | Deletes a memory by ID

The server offers more tools beyond these, for documents, a knowledge graph,
and memory maintenance. The
[server README](https://github.com/Negentro-ai/piyapi-sdks/tree/main/packages/mcp-server)
lists all of them.

## Configuration

The hosted server accepts a PiyAPI API key in the `Authorization: Bearer`
header. It also supports MCP OAuth sign-in for clients that implement it.

The local server reads these environment variables:

- `PIYAPI_API_KEY`: Your PiyAPI API key. Required.
- `PIYAPI_MCP_PROFILE`: Set to `core` to offer only the six core memory tools,
  which keeps the tool definitions sent to the model short. The default, `full`,
  offers every tool.
- `PIYAPI_MCP_TOOLS`: A comma-separated list of tool names to offer. Overrides
  the profile.

With the hosted server, use `tool_filter` (Python) or the second
`MCPToolset` argument (TypeScript) to choose tools, as the samples do.

## Additional resources

- [PiyAPI Documentation](https://docs.negentro.tech)
- [PiyAPI MCP Server Repository](https://github.com/Negentro-ai/piyapi-sdks/tree/main/packages/mcp-server)
- [`@piyapi/mcp-server` on npm](https://www.npmjs.com/package/@piyapi/mcp-server)
