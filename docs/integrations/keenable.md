---
catalog_title: Keenable
catalog_description: Search the web and read pages as markdown, no API key needed
catalog_icon: /integrations/assets/keenable.png
catalog_tags: ["search", "mcp"]
---

# Keenable MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [Keenable MCP Server](https://docs.keenable.ai/mcp-server) connects your
ADK agent to [Keenable](https://keenable.ai), a web search engine built for AI
agents. The server is hosted, so there is nothing to install, and it works
without an API key. Your agent can search the web, narrow results by site and
publish date, and read any page as clean markdown.

## Use cases

- **Answer questions about recent events**: Search pages published in the last
  day or week with `published_after`, and cite the URLs in the answer.

- **Research a topic across many pages**: Run several focused searches, then
  read up to 20 pages in one call and compare what they say.

- **Read documentation and articles**: Fetch a page as markdown without
  navigation or ads, or pass a `prompt` to get only the part the agent needs.

## Prerequisites

- No account is needed to start. Without an API key, the server answers on a
  shared public tier that is rate limited per IP address.
- Optional: a Keenable API key from the [Keenable dashboard](https://app.keenable.ai)
  for higher rate limits and the monitor tools.

## Installation

ADK's MCP support is optional. Install it with ADK:

=== "Python"

    ```bash
    pip install "google-adk[mcp]"
    ```

=== "TypeScript"

    ```bash
    npm install @google/adk @modelcontextprotocol/sdk
    ```

## Use with agent

=== "Python"

    === "Remote MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

        root_agent = Agent(
            model="gemini-flash-latest",
            name="keenable_agent",
            instruction="Search the web with Keenable and cite the URLs you used",
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://api.keenable.ai/mcp-public",
                        headers={"X-Keenable-Title": "ADK"},
                    ),
                )
            ],
        )
        ```

=== "TypeScript"

    === "Remote MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "keenable_agent",
            instruction: "Search the web with Keenable and cite the URLs you used",
            tools: [
                new MCPToolset({
                    type: "StreamableHTTPConnectionParams",
                    url: "https://api.keenable.ai/mcp-public",
                    transportOptions: {
                        requestInit: {
                            headers: { "X-Keenable-Title": "ADK" },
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
`search_web_pages` | Search the web and return ranked results with titles, URLs, snippets, and publish dates when known. Supports `site` and `published_after` / `published_before` filters
`fetch_page_content` | Read web pages as clean markdown, or only the part a `prompt` asks for. Up to 20 URLs per call with an API key, up to 10 without one
`get_billing` | Show what each call costs and, with an API key, the organization's balance
`create_monitor` | Create a monitor: a standing query whose new matching pages are kept as results (API key required)
`list_monitors` | List your monitors (API key required)
`get_monitor_results` | Get monitor results not returned yet (API key required)
`delete_monitor` | Delete a monitor and its results (API key required)

## Configuration

Both headers are optional. Add them to `headers` in Python or to
`transportOptions.requestInit.headers` in TypeScript.

Header | Description
------ | -----------
`X-API-Key` | A Keenable API key. Raises the rate limits and adds the monitor tools
`X-Keenable-Title` | Names the calling application in Keenable's request logs

- **Rate limits**: Without an API key, requests are limited per IP address, and
  `initialize` and `tools/list` count toward the budget. Agents deployed behind
  a shared egress IP should use an API key.
- **Endpoints**: `https://api.keenable.ai/mcp-public` serves keyless and
  API-key clients without OAuth. `https://api.keenable.ai/mcp` is the same
  server for clients that sign in with OAuth.

## Additional resources

- [Keenable MCP Server documentation](https://docs.keenable.ai/mcp-server)
- [Keenable documentation](https://docs.keenable.ai)
