---
catalog_title: Village
catalog_description: Find warm intro paths to anyone, and search and enrich people and companies
catalog_icon: /integrations/assets/village.png
catalog_tags: ["mcp"]
---

# Village MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [Village MCP Server](https://docs.village.ai/api-reference/mcp) connects
your ADK agent to [Village](https://village.ai), which maps who knows whom. Your
agent can find the warmest introduction path to anyone through your own
network, search and enrich people and companies, and find work emails.

## Use cases

- **Get a warm intro**: Ask who in your network can introduce you to a person
  or to someone at a company, ranked by how strong each connection is.

- **Prospect and recruit**: Search people and companies in plain language
  ("VP Engineering at Series B fintechs in NYC"), then enrich each match with
  their profile and work email.

- **Build and track lists**: Save the people your agent finds to Village lists
  and projects, and keep working on them in the Village app.

## Prerequisites

- A [Village](https://village.ai) account. Sign-up is free.
- To find intro paths, connect your network in Village. Search and enrichment
  work without it.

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
            name="village_agent",
            instruction="Help users find warm introductions and research people and companies with Village",
            tools=[
                McpToolset(
                    connection_params=StdioConnectionParams(
                        server_params=StdioServerParameters(
                            command="npx",
                            args=[
                                "-y",
                                "mcp-remote",
                                "https://mcp.village.ai/mcp",
                            ]
                        ),
                        timeout=30,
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
            name: "village_agent",
            instruction: "Help users find warm introductions and research people and companies with Village",
            tools: [
                new MCPToolset({
                    type: "StdioConnectionParams",
                    serverParams: {
                        command: "npx",
                        args: [
                            "-y",
                            "mcp-remote",
                            "https://mcp.village.ai/mcp",
                        ],
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

!!! note

    When you run this agent for the first time, a browser window opens
    automatically so you can sign in to Village with OAuth. Alternatively, you
    can use the authorization URL printed in the console. There is no API key
    to copy.

## Available tools

Village's MCP server includes 60+ tools. Tools are automatically discovered
when your agent connects. Use the [ADK Web UI](/runtime/web-interface/) to view
available tools in the trace graph after running your agent.

Category | Description
-------- | -----------
Intro paths | Find the warmest paths to a person or to people at a company
People | Search, enrich and rank people, find work emails, look up a person by email, read recent posts
Companies | Search, enrich and rank companies
Lists | Create lists, add and remove people, and read them back
Projects and sequences | Plan outreach projects and check sequence status
Account | Current user, teams and workspaces

## Additional resources

- [Village MCP Server Documentation](https://docs.village.ai/api-reference/mcp)
- [Village API Reference](https://docs.village.ai/api-reference/introduction)
