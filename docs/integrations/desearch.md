---
catalog_title: Desearch
catalog_description: Search the web and retrieve source links for your agent
catalog_icon: /integrations/assets/desearch.png
catalog_tags: ["search", "mcp"]
---

# Desearch MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

The [Desearch MCP server](https://www.desearch.ai/docs/guide/sdk/mcp) lets ADK
agents search the web over Streamable HTTP. This example connects the hosted
server to an ADK Python agent and exposes the `web-search` tool.

## Use cases

- Find documentation and other public sources during a research task.
- Ground answers in web results and include links readers can verify.

## Prerequisites

- Python 3.11 or later.
- A Desearch API key from [Desearch Console](https://console.desearch.ai/api-keys).
  Set it in your environment as `DESEARCH_API_KEY`. See
  [Desearch pricing](https://www.desearch.ai/pricing) for usage rates.
- A Gemini API key. Follow the [ADK Python quickstart](../get-started/python.md)
  to configure `GOOGLE_API_KEY` for the example model.

## Installation

In a virtual environment, install ADK with MCP support.

```bash
pip install "google-adk[mcp]"
```

## Use with agent

=== "Python"

    Create a `desearch_agent` directory with two files. In `__init__.py`, add
    `from . import agent`. In `agent.py`, add the following code.

    ```python
    import os

    from google.adk.agents import Agent
    from google.adk.tools.mcp_tool import McpToolset
    from google.adk.tools.mcp_tool.mcp_session_manager import (
        StreamableHTTPConnectionParams,
    )

    api_key = os.environ.get("DESEARCH_API_KEY")
    if not api_key:
        raise ValueError("Set the DESEARCH_API_KEY environment variable.")

    root_agent = Agent(
        model="gemini-flash-latest",
        name="desearch_agent",
        instruction=(
            "Use web-search to find relevant public sources. "
            "Include source URLs from the results in your answer."
        ),
        tools=[
            McpToolset(
                connection_params=StreamableHTTPConnectionParams(
                    url="https://mcp.desearch.ai/mcp",
                    headers={"x-api-key": api_key},
                ),
                tool_filter=["web-search"],
            ),
        ],
    )
    ```

    From the parent directory, run the agent.

    ```bash
    adk run desearch_agent
    ```

    At the prompt, try “Find the ADK Python quickstart and link to it.”

## Available tools

| Tool | Description |
| --- | --- |
| `web-search` | Takes a web search query and returns results with titles and source URLs. |

## Additional resources

- [Desearch MCP documentation](https://www.desearch.ai/docs/guide/sdk/mcp)
- [Desearch support](https://www.desearch.ai/contact)
