---
catalog_title: MIND
catalog_description: Give agents long-term memory that lasts across sessions and tools
catalog_icon: /integrations/assets/mind.png
catalog_tags: ["mcp", "data"]
---

# MIND MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [MIND MCP Server](https://m-i-n-d.ai) connects your ADK agent to MIND, a
persistent memory and knowledge graph for AI agents. Your agent can save facts,
decisions and notes with `mind_remember` and recall them later with
`mind_query`, so memory lasts across sessions, agents and runtimes. MIND is a
hosted remote MCP server, so there is nothing to install beyond ADK.

## Use cases

- **Remember users across sessions**: Save preferences, facts and decisions in
  one session and recall them in the next, even from a different agent.

- **Share memory between agents**: Several ADK agents, or agents built with
  other frameworks, can read and write the same knowledge graph.

- **Ground answers in what the user has told you**: Look up past context in
  MIND before answering instead of guessing.

- **Track work**: Create and update to-dos, projects and contacts in MIND from
  your agent.

## Prerequisites

- Create a [MIND](https://m-i-n-d.ai) account.
- Create an API key in MIND under **Settings**, **Developer**, **API Keys**.
  Keys start with `mind_`.

## Use with agent

=== "Python"

    === "Remote MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

        MIND_API_KEY = "YOUR_MIND_API_KEY"

        root_agent = Agent(
            model="gemini-flash-latest",
            name="mind_agent",
            instruction=(
                "You have long-term memory in MIND. Save facts worth keeping"
                " with mind_remember. Before answering a question about the"
                " user's past, look it up with mind_query."
            ),
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://www.m-i-n-d.ai/mcp",
                        headers={
                            "Authorization": f"Bearer {MIND_API_KEY}",
                        },
                    ),
                    # Optional: limit the agent to the memory tools
                    tool_filter=["mind_context", "mind_query", "mind_remember"],
                )
            ],
        )
        ```

=== "TypeScript"

    === "Remote MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const MIND_API_KEY = "YOUR_MIND_API_KEY";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "mind_agent",
            instruction:
                "You have long-term memory in MIND. Save facts worth keeping " +
                "with mind_remember. Before answering a question about the " +
                "user's past, look it up with mind_query.",
            tools: [
                new MCPToolset(
                    {
                        type: "StreamableHTTPConnectionParams",
                        url: "https://www.m-i-n-d.ai/mcp",
                        transportOptions: {
                            requestInit: {
                                headers: {
                                    Authorization: `Bearer ${MIND_API_KEY}`,
                                },
                            },
                        },
                    },
                    // Optional: limit the agent to the memory tools
                    ["mind_context", "mind_query", "mind_remember"],
                ),
            ],
        });

        export { rootAgent };
        ```

## Available tools

MIND exposes about 45 tools to a regular account. These are the ones most
agents use:

Tool | Description
---- | -----------
`mind_context` | Load the user's identity, rules, priorities and recent activity at the start of a session
`mind_query` | Search the knowledge graph and return relevant context
`mind_remember` | Save, search, get, list or delete entries and documents
`mind_todos` | Create and update to-dos inside projects
`mind_projects` | Manage projects and their status
`mind_crm` | Manage contacts and relationships
`mind_folders` | Organize saved items into folders

## Configuration

- **Recalling a brand-new memory**: `mind_query` searches MIND's index, which
  can take a few minutes to include a memory that was just saved. To read a
  memory back right away, call `mind_remember` with `action` set to `search`
  and a distinctive phrase, then `action` set to `get` with the returned id.

- **Private by default**: `mind_remember` with `type` set to `entry` or
  `document` stays private to the user's knowledge graph.

## Additional resources

- [MIND](https://m-i-n-d.ai)
- [MIND for ADK examples and live check](https://github.com/theastraway/mind-google-adk)
