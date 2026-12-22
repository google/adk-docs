---
catalog_title: Claude-Mem
catalog_description: Persist and search cross-session agent memory locally via MCP
catalog_icon: /integrations/assets/claude-mem.png
catalog_tags: ["data", "mcp"]
---

# Claude-Mem MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [Claude-Mem](https://github.com/thedotmack/claude-mem) MCP server connects
your ADK agent to a local-first persistent memory store backed by SQLite and
FTS5 hybrid search. Your agent can save durable project decisions, search past
observations across sessions, and inspect surrounding timeline context using
natural language.

You can run the server locally over stdio with `npx` (`claude-mem@17.18.1`)
without a cloud account or static API key, or connect to the optional hosted
endpoint at `https://cmem.ai/api/mcp` over Streamable HTTP with OAuth 2.1. For
built-in ADK session memory options, see [Memory](/sessions/memory/).

## Use cases

- **Cross-session decision recall**: Retrieve architectural choices, debugging
  findings, and project conventions across conversations.

- **Durable project notes**: Save explicit corrections, handoffs, and decisions
  so future agent turns avoid repeating solved work.

- **Progressive context lookup**: Search compact memory indexes first, inspect
  timeline neighbors, and fetch full observation details only for relevant IDs.

- **Working state tracking**: Maintain persistent per-project to-do lists and
  working state across restarts.

## Prerequisites

- For Python, install ADK with the MCP extra:
  `pip install "google-adk[mcp]"`
- For TypeScript, install ADK and the MCP SDK peer dependency:
  `npm install @google/adk @modelcontextprotocol/sdk`
- For the local server, install Node.js 18 or later (provides `npx`). No cloud
  account or API key is required.
- For the optional hosted server at `https://cmem.ai/api/mcp`, authorize via
  OAuth 2.1 PKCE and Dynamic Client Registration to obtain an access token, or
  bridge the endpoint with `mcp-remote`.

## Use with agent

=== "Python"

    === "Local MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StdioConnectionParams
        from mcp import StdioServerParameters

        root_agent = Agent(
            model="gemini-flash-latest",
            name="claude_mem_agent",
            instruction=(
                "Help users recall past observations and save project "
                "decisions using Claude-Mem"
            ),
            tools=[
                McpToolset(
                    connection_params=StdioConnectionParams(
                        server_params=StdioServerParameters(
                            command="npx",
                            args=[
                                "-y",
                                "claude-mem@17.18.1",
                                "mcp",
                            ],
                        ),
                        timeout=30,
                    ),
                )
            ],
        )
        ```

    === "Remote MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

        CLAUDE_MEM_OAUTH_TOKEN = "YOUR_OAUTH_ACCESS_TOKEN"

        root_agent = Agent(
            model="gemini-flash-latest",
            name="claude_mem_agent",
            instruction=(
                "Help users recall past observations and save project "
                "decisions using Claude-Mem"
            ),
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://cmem.ai/api/mcp",
                        headers={
                            "Authorization": f"Bearer {CLAUDE_MEM_OAUTH_TOKEN}",
                        },
                    ),
                )
            ],
        )
        ```

=== "TypeScript"

    === "Local MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "claude_mem_agent",
            instruction:
                "Help users recall past observations and save project decisions using Claude-Mem",
            tools: [
                new MCPToolset({
                    type: "StdioConnectionParams",
                    serverParams: {
                        command: "npx",
                        args: ["-y", "claude-mem@17.18.1", "mcp"],
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

    === "Remote MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const CLAUDE_MEM_OAUTH_TOKEN = "YOUR_OAUTH_ACCESS_TOKEN";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "claude_mem_agent",
            instruction:
                "Help users recall past observations and save project decisions using Claude-Mem",
            tools: [
                new MCPToolset({
                    type: "StreamableHTTPConnectionParams",
                    url: "https://cmem.ai/api/mcp",
                    transportOptions: {
                        requestInit: {
                            headers: {
                                Authorization: `Bearer ${CLAUDE_MEM_OAUTH_TOKEN}`,
                            },
                        },
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

## Available tools

Tool | Description
---- | -----------
`search` | Search memory and return a compact index with observation IDs, titles, and types
`timeline` | Retrieve chronological observations around a specific anchor ID or search query
`get_observations` | Fetch full details for selected observation IDs (up to 100 IDs per call)
`save_memory` | Save an explicit durable note, decision, correction, or handoff into memory
`work_state_write` | Append or update persistent per-project to-do items and working state
`get_tool_uses` | Fetch raw tool inputs and outputs for previously identified tool-use IDs
`dumb_search` | Perform a fast keyword-overlap lookup without progressive filtering

See the [Claude-Mem Documentation](https://docs.claude-mem.ai) for the full
tool reference and progressive disclosure workflow.

## Configuration

- **Local stdio server**: Running `npx -y claude-mem@17.18.1 mcp` stores memory
  locally in SQLite and requires no account or static API key.
- **Hosted OAuth 2.1 endpoint**: The remote server at
  `https://cmem.ai/api/mcp` uses OAuth 2.1 PKCE with Dynamic Client
  Registration instead of static API keys. For interactive browser OAuth from
  ADK, you can also wrap the endpoint with
  `npx -y mcp-remote https://cmem.ai/api/mcp` inside `StdioConnectionParams`.

## Additional resources

- [Claude-Mem Documentation](https://docs.claude-mem.ai)
- [Claude-Mem Repository](https://github.com/thedotmack/claude-mem)
- [Claude-Mem Hosted Site](https://cmem.ai)
