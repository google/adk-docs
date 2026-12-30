---
catalog_title: Elaichi
catalog_description: Use your team's SaaS apps with per-role permissions
catalog_icon: /integrations/assets/elaichi.png
catalog_tags: ["mcp", "connectors"]
---

# Elaichi MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

[Elaichi](https://elaichi.ai) is a hosted MCP gateway. It connects your ADK
agent to the SaaS apps your organization has connected in Elaichi, such as
CRMs, applicant tracking systems, support desks and Google Workspace, through
one MCP endpoint. Each call runs as the person who signed in, so the agent can
reach only what that person's role allows, and every call is checked before it
runs.

## How it works

1. **Connect your apps**: In the Elaichi web app, someone in your
   organization connects each app once.
2. **Sign in**: Your ADK agent connects to `https://api.elaichi.ai/mcp`. On
   the first run a browser window opens. You sign in to Elaichi, pick the
   organization, and choose what the agent may do: use your connected apps,
   make changes, and which toolboxes it can use.
3. **Find and run tools**: Connected apps' tools are not listed one by one.
   The agent finds them with `search_tools` and runs them with `execute_tool`
   or `read_tool`.

## Use cases

- **Answer questions from live app data**: Ask about deals in your CRM,
  candidates in your applicant tracking system, or tickets in your support
  desk, and get the answer from the app itself.

- **Work across several apps in one task**: Read from one app and write to
  another, for example a CRM record and a follow-up in your project tracker,
  through the same connection.

- **Give each agent only what it needs**: At sign-in, limit the agent to the
  toolboxes you pick. Your organization's role rules apply on every call.

## Prerequisites

- Python 3.10 or later and a configured model provider. Follow the
  [Python quickstart](/get-started/python/) to set up Gemini access for ADK.
- An [Elaichi](https://elaichi.ai) account. The free Personal plan is for one
  person, and every new organization starts with a 14-day trial of the Black
  plan, with no card needed. See [pricing](https://elaichi.ai/pricing/).
- At least one app connected in Elaichi. See
  [Connecting an account](https://elaichi.ai/docs/guides/connections/connecting-an-account).
- [Node.js](https://nodejs.org/), which runs
  [`mcp-remote`](https://github.com/geelen/mcp-remote) through `npx` to handle
  the OAuth sign-in.

## Use with agent

=== "Python"

    === "Local MCP Server"

        When you run this agent for the first time, a browser window opens
        for you to sign in to Elaichi and approve access. Approve the request
        to let the agent use your connected apps.

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StdioConnectionParams
        from mcp import StdioServerParameters

        root_agent = Agent(
            model="gemini-flash-latest",
            name="elaichi_agent",
            instruction=(
                "You help users work with their connected business apps. "
                "Use search_tools to find the right tool, then run it with "
                "read_tool or execute_tool."
            ),
            tools=[
                McpToolset(
                    connection_params=StdioConnectionParams(
                        server_params=StdioServerParameters(
                            command="npx",
                            args=[
                                "-y",
                                "mcp-remote",
                                "https://api.elaichi.ai/mcp",
                            ],
                        ),
                        timeout=30,
                    ),
                )
            ],
        )
        ```

## Available tools

Tool | Description
---- | -----------
`search_tools` | Find tools from your connected apps by describing the task
`read_tool` | Run a connected tool that only reads data
`execute_tool` | Run any connected tool found with `search_tools`
`elaichi__*` | Elaichi's own operations, such as listing connections and toolboxes, shown when your role and the access you approved allow them

## Additional resources

- [Elaichi website](https://elaichi.ai)
- [Elaichi documentation](https://elaichi.ai/docs/)
- [How Elaichi's MCP server works](https://elaichi.ai/docs/guides/mcp-servers/how-it-works)
- [Connector catalog](https://elaichi.ai/connectors/)
