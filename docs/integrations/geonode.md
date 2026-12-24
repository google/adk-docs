---
catalog_title: Geonode
catalog_description: Extract, crawl, map, and search the web for live agent context
catalog_icon: /integrations/assets/geonode.png
catalog_tags: ["mcp", "data", "search"]
---

# Geonode MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [Geonode MCP Server](https://docs.geonode.com/docs/scraper-api/guides/mcp/00_overview)
connects your ADK agent to the [Geonode](https://geonode.com/integrations/google-adk) Scraper API. Your
agent can read a web page as Markdown or HTML, crawl or map a whole site, run a
web search, and batch many URLs into one job. For example, ask "Read the pricing
page of example.com and list each plan with its monthly price".

The hosted server runs at `https://mcp.geonode.com/mcp` over streamable HTTP.
It reads your API key from the `X-Api-Key` header.

## Use cases

- **Read a page for the agent**: Extract one URL as Markdown, with optional
  JavaScript rendering for pages that load content in the browser.

- **Research with live sources**: Search the web for a topic, then extract the
  pages that matter so the agent can read and cite them.

- **Whole-site ingestion**: Map the URLs under a site, then crawl or batch the
  pages you need into a knowledge base or retrieval index.

- **Long jobs**: Start a crawl, batch, or async extraction, and let the agent
  check its status and collect the results when the job ends.

## Prerequisites

- For Python, install ADK with the MCP extra:
  `pip install "google-adk[mcp]"`
- For TypeScript, install ADK and the MCP SDK peer dependency:
  `npm install @google/adk @modelcontextprotocol/sdk`
- Create a [Geonode account](https://geonode.com) and get an API key. See
  [Before You Start](https://docs.geonode.com/docs/scraper-api/guides/mcp/01_before-you-start).

The hosted server also accepts connections without an API key. In that mode
only `extract` runs, synchronously and with usage limits, and the other tools
return `FORBIDDEN`. To try it without a key, remove `headers` (Python) or
`transportOptions` (TypeScript) from the Remote MCP Server sample. Add your
Geonode API key to use every tool under your plan's limits.

## Use with agent

=== "Python"

    === "Remote MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

        GEONODE_API_KEY = "YOUR_GEONODE_API_KEY"

        root_agent = Agent(
            model="gemini-flash-latest",
            name="geonode_agent",
            instruction="Help users read, crawl, and search the web",
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://mcp.geonode.com/mcp",
                        headers={
                            "X-Api-Key": GEONODE_API_KEY,
                        },
                    ),
                )
            ],
        )
        ```

=== "TypeScript"

    === "Remote MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const GEONODE_API_KEY = "YOUR_GEONODE_API_KEY";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "geonode_agent",
            instruction: "Help users read, crawl, and search the web",
            tools: [
                new MCPToolset({
                    type: "StreamableHTTPConnectionParams",
                    url: "https://mcp.geonode.com/mcp",
                    transportOptions: {
                        requestInit: {
                            headers: {
                                "X-Api-Key": GEONODE_API_KEY,
                            },
                        },
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

## Available tools

### Extract

Tool | Description
---- | -----------
`extract` | Extract one web page as Markdown or HTML, with optional JavaScript rendering
`job` | Get the status and result of an async extraction job
`jobs` | List extraction jobs, filtered by status, format, or date

### Crawl and batch

Tool | Description
---- | -----------
`crawl` | Crawl a site from a seed URL, bounded by depth and page limit
`crawl_status` | Get the status and pages of a crawl job
`cancel_crawl` | Cancel a crawl job
`batch` | Extract a list of URLs in one async job
`batch_status` | Get the status and per-URL results of a batch job
`cancel_batch` | Cancel a batch job

### Map and search

Tool | Description
---- | -----------
`map` | List the URLs under a site from its sitemap and links
`map_job` | Get the links found by a map job
`map_jobs` | List map jobs
`search` | Run a web search and return ranked results, with locale targeting
`search_job` | Get the results of a search job
`search_jobs` | List search jobs

### Account

Tool | Description
---- | -----------
`statistics` | Get request counts, success rate, and usage for your account

## Configuration

- `X-Api-Key` header: Your Geonode API key. Page extractions, crawls, maps,
  and searches are billed on your Geonode plan.

A wrong key does not raise an exception. The tool call returns an
`UNAUTHORIZED` error, and the model can still write an answer. Check the tool
result in your code.

On the free plan, Geonode runs one tool call at a time per account. If the
model calls several tools at once, the extra calls return `RATE_LIMITED` with
`retry_after_seconds`. Paid plans allow more parallel calls.

## Additional resources

- [Geonode MCP Server Documentation](https://docs.geonode.com/docs/scraper-api/guides/mcp/00_overview)
- [Geonode ADK recipe](https://docs.geonode.com/docs/scraper-api/guides/mcp/10_code-recipes#google-adk)
- [Geonode Scraper API Documentation](https://docs.geonode.com/docs/scraper-api)
