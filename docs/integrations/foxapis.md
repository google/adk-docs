---
catalog_title: FoxAPIs
catalog_description: Look up layoffs, funding filings and company records
catalog_icon: /integrations/assets/foxapis.png
catalog_tags: ["mcp", "connectors"]
---

# FoxAPIs MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [FoxAPIs MCP server](https://foxapis.com/docs?ref=adk-docs) gives your ADK agent
sourced records on US companies: layoff notices, SEC Form D private raises, and
a dated risk check on a vendor. Every row carries its date and a link to the
public source. A few name searches are free and need no key.

## Use cases

- **Vendor checks**: Before depending on a company's service, collect the dated
  public records that could matter: layoff notices, time since its last Form D,
  executive departures and silence on its changelog.

- **Funding signals**: List companies that filed a private raise in a state,
  industry or period, filtered by amount.

- **Layoff tracking**: List US layoff records by state, company, date and size.

## Prerequisites

- A FoxAPIs key with free starting credits from
  [foxapis.com/trial](https://foxapis.com/trial?ref=adk-docs). The free name searches
  (`free_cik_lookup`, `free_form_d_search`, `free_warn_search`) work without a
  key, within a daily limit.
- Each paid call spends credits; prices are on
  [foxapis.com/pricing](https://foxapis.com/pricing?ref=adk-docs).

## Use with agent

=== "Python"

    === "Remote MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

        root_agent = Agent(
            model="gemini-flash-latest",
            name="foxapis_agent",
            instruction="Help users check companies using sourced layoff and funding records from FoxAPIs",
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://foxapis.com/mcp",
                        headers={"Authorization": "Bearer YOUR_FOXAPIS_KEY"},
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
            name: "foxapis_agent",
            instruction: "Help users check companies using sourced layoff and funding records from FoxAPIs",
            tools: [
                new MCPToolset({
                    type: "StreamableHTTPConnectionParams",
                    url: "https://foxapis.com/mcp",
                    transportOptions: {
                        requestInit: {
                            headers: { Authorization: "Bearer YOUR_FOXAPIS_KEY" },
                        },
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

## Available tools

The server lists more tools than shown here; call `tools/list` for the current
set and the credit cost of each.

Tool | Description
---- | -----------
`layoff_list` | List US layoff records, newest first: state layoff notices and SEC 8-K Item 2.05 filings, filtered by state, company, dates and size
`form_d_raise_list` | List SEC Form D filings, newest first, filtered by state, industry, amount and filing dates
`vendor_risk` | Run five dated checks on a company: layoff notices, time since its last Form D, executive departures, an acquisition filing and silence on its changelog
`free_cik_lookup` | Find a company's SEC CIK number by name (free, no key)
`free_form_d_search` | Check whether a company has filed a Form D (free, no key)
`free_warn_search` | Search state WARN layoff notices by employer name (free, no key)
`free_still_shipping` | Get the dates of the latest public releases of a tracked developer tool or API (free, no key)

## Additional resources

- [FoxAPIs Documentation](https://foxapis.com/docs?ref=adk-docs)
- [FoxAPIs API Reference (OpenAPI)](https://foxapis.com/openapi.json)
- MCP server endpoint (Streamable HTTP): `https://foxapis.com/mcp`
