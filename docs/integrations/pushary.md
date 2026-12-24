---
catalog_title: Pushary
catalog_description: Ask a person on their phone, wait for the answer, and send updates
catalog_icon: /integrations/assets/pushary.png
catalog_tags: ["mcp"]
---

# Pushary MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [Pushary MCP server](https://pushary.com/docs/agents/reference/tools)
connects your ADK agent to [Pushary](https://pushary.com/), which sends the
agent's question to a person's phone as a push notification and returns the
answer as the tool result. The agent can ask while nobody is watching the
terminal or web interface it runs in. The server is hosted and speaks Streamable
HTTP, so there is nothing to install or run locally.

## Use cases

- **Ask for a missing detail**: A long-running agent reaches a choice only a
  person can make, asks with the options to pick from, and continues with the
  answer.
- **Review a draft away from the desk**: Send a yes or no question with the
  draft as context, and revise the draft when the answer is no.
- **Ask the teammate who decides**: Name one teammate in the question, and only
  that person receives it and can answer it. This requires the Pushary Team
  plan.
- **Report a result**: Send a notification when a long task finishes or fails.

## Prerequisites

- An agent and model credentials from the
  [Python quickstart](/get-started/python/) or
  [TypeScript quickstart](/get-started/typescript/)
- A [Pushary account](https://pushary.com/) and an
  [API key](https://pushary.com/docs/agents/api-key). Pushary is a paid service
  with a 3-day trial.
- The Pushary app on a phone,
  [connected to that account](https://pushary.com/docs/agents/receiving-notifications)
- The `PUSHARY_API_KEY` environment variable in the process that runs your agent

## Use with agent

The example prepares a draft and asks for missing information. The tool filter
gives the agent only the four tools it needs.

=== "Python"

    === "Remote MCP Server"

        Install ADK with its MCP extra:

        ```bash
        pip install 'google-adk[mcp]'
        ```

        Replace the contents of your agent's `agent.py`:

        ```python
        import os

        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import (
            StreamableHTTPConnectionParams,
        )

        root_agent = Agent(
            model="gemini-flash-latest",
            name="pushary_agent",
            instruction=(
                "Help the operator prepare a draft. When information is missing, "
                "ask for it with ask_user. While the reply is pending, call "
                "wait_for_answer with the same correlationId. If a reply contains "
                "handoffAction, follow it. A question without an answer is not a "
                "yes. Do not publish anything."
            ),
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://pushary.com/api/mcp/mcp",
                        headers={
                            "Authorization": f"Bearer {os.environ['PUSHARY_API_KEY']}",
                        },
                    ),
                    tool_filter=[
                        "ask_user",
                        "wait_for_answer",
                        "cancel_question",
                        "send_notification",
                    ],
                )
            ],
        )
        ```

=== "TypeScript"

    === "Remote MCP Server"

        Install ADK and its optional MCP dependency:

        ```bash
        npm install @google/adk @modelcontextprotocol/sdk
        ```

        Replace the contents of your project's `agent.ts`:

        ```typescript
        import { LlmAgent, McpToolset } from "@google/adk";

        const apiKey = process.env.PUSHARY_API_KEY;
        if (!apiKey) {
            throw new Error("Set PUSHARY_API_KEY before you start the agent");
        }

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "pushary_agent",
            instruction:
                "Help the operator prepare a draft. When information is missing, " +
                "ask for it with ask_user. While the reply is pending, call " +
                "wait_for_answer with the same correlationId. If a reply contains " +
                "handoffAction, follow it. A question without an answer is not a " +
                "yes. Do not publish anything.",
            tools: [
                new McpToolset({
                    connectionParams: {
                        type: "StreamableHTTPConnectionParams",
                        url: "https://pushary.com/api/mcp/mcp",
                        transportOptions: {
                            requestInit: {
                                headers: { Authorization: `Bearer ${apiKey}` },
                            },
                        },
                    },
                    toolFilter: [
                        "ask_user",
                        "wait_for_answer",
                        "cancel_question",
                        "send_notification",
                    ],
                }),
            ],
        });

        export { rootAgent };
        ```

Run the agent and try: "Prepare a short release announcement. Ask me which
feature to lead with before you draft it."

One call waits up to 48 seconds. After that, the question stays open and the
agent keeps asking for its state with `wait_for_answer`, so a slow answer still
arrives.

!!! note "These tools ask, they do not block other tools"

    The model decides when to ask. To hold a specific tool call until a person
    confirms it, use [tool confirmation](/tools-custom/confirmation/) or check
    the answer in your own code before you act.

## Available tools

Tool | Description
---- | -----------
`ask_user` | Ask a yes or no, multiple-choice, or free-text question, optionally to one named teammate
`wait_for_answer` | Read the answer or current state of a question by its `correlationId`
`cancel_question` | Withdraw a question that is no longer needed
`send_notification` | Send a push notification with a title and text

The server offers more tools than this filter allows. The
[tool reference](https://pushary.com/docs/agents/reference/tools) lists every
tool and parameter.

## Additional resources

- [Pushary quickstart](https://pushary.com/docs/agents/quickstart)
- [Pushary human-in-the-loop guide](https://pushary.com/docs/agents/human-in-the-loop)
- [Pushary open source packages](https://github.com/Pushary)
