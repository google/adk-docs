---
catalog_title: SproutsData
catalog_description: Power agentic queries across thousands of unique datasets
catalog_icon: /integrations/assets/sproutsdata.png
catalog_tags: ["mcp", "data", "search"]
---

# SproutsData MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

The [SproutsData MCP server](https://dashboard.sproutsdata.ai/docs/mcp?utm_source=google_vertex_ai&utm_medium=directory&utm_campaign=p0_listings&utm_content=m-025) connects
your ADK agent to [SproutsData](https://sproutsdata.ai/?utm_source=google_vertex_ai&utm_medium=directory&utm_campaign=p0_listings&utm_content=m-025). SproutsData powers
agentic queries across thousands of unique datasets like verified company and
people intelligence, social signals, event attendee lists and healthcare
professionals. Your agent asks in plain English, for example "Find companies
like Datadog with 1,000+ people in the US", and gets back matching records,
with a note on how the question was read and how each record matches it.

The server is hosted at `https://mcp.sproutsdata.ai` over streamable HTTP, so
no local install is required. The agent connects to the remote endpoint and
authenticates with an API key in the `X-API-Key` header.

## Use cases

- **Find companies and people**: Describe the companies or people you want in
  plain English, with filters such as industry, location, size, funding and
  seniority, and get back matching records with a count.

- **Find look-alike companies**: Give a few example companies and get similar
  ones, to build target lists or map a market.

- **Research an account**: Look up a full company or person record by domain
  or name, map relationships between companies and people, and see an org
  chart broken down by department, seniority and location.

- **Pull live public data**: Pick a data tool from the catalog, see its
  price before it runs, and fetch public web data such as product pages,
  listings and reviews.

## Prerequisites

- A working [ADK installation](/get-started/installation/)
- A SproutsData account and API key. Sign up free at
  [dashboard.sproutsdata.ai](https://dashboard.sproutsdata.ai/signup?utm_source=google_vertex_ai&utm_medium=directory&utm_campaign=p0_listings&utm_content=m-025) (no card
  needed), then create a key under
  [API keys](https://dashboard.sproutsdata.ai/api-keys?utm_source=google_vertex_ai&utm_medium=directory&utm_campaign=p0_listings&utm_content=m-025). Usage is billed from
  a prepaid US dollar balance; every billed answer shows its cost and the
  balance left.

## Use with agent

=== "Python"

    === "Remote MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

        SPROUTSDATA_API_KEY = "YOUR_SPROUTSDATA_API_KEY"

        root_agent = Agent(
            model="gemini-flash-latest",
            name="sproutsdata_agent",
            instruction=(
                "You are a business research assistant. Use the SproutsData tools "
                "to find companies and people, look up records, and map "
                "relationships. If unsure what data is available, call the free "
                "coverage tool first."
            ),
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://mcp.sproutsdata.ai",
                        headers={"X-API-Key": SPROUTSDATA_API_KEY},
                        timeout=60,
                    ),
                )
            ],
        )
        ```

The `timeout=60` setting leaves room for large exports, which wait a while and
then return the file or a job id to check later. SproutsData also accepts the
key as `Authorization: Bearer <key>`. The tools listed depend on the key's
permissions: new keys leave agent runs and enrichment off, so they show 14
tools. A key with those permissions, or an OAuth sign-in, shows all 16.

## Available tools

Tool | Description
---- | -----------
`sproutsdata_search` | Search companies, people and documents with a plain-English question
`sproutsdata_similar_companies` | Find companies similar to one or more example companies
`sproutsdata_record_lookup` | Get full records for identifiers you already hold, such as domains, names or ids
`sproutsdata_relationships` | Find who connects two sides, such as two companies, and why
`sproutsdata_org_chart` | Count one company's people by department, seniority and location
`sproutsdata_coverage` | Show what the index holds and what it does not (free)
`sproutsdata_tools_catalog` | Find the data tool that fetches the public web data you need, with its inputs and price (free)
`sproutsdata_tools_run` | Run a data tool and return what it fetched
`sproutsdata_lists` | Show the workspace's saved lists and their items
`sproutsdata_list_edit` | Create, rename and delete lists; add and remove items
`sproutsdata_export` | Export a saved list, or rows a search returned, as a CSV file
`sproutsdata_usage` | Show past calls and their cost (free)
`sproutsdata_balance` | Show the workspace's balance and ledger (free)
`sproutsdata_feedback` | Report what was wrong, missing or stale in an answer (free)

## Additional resources

- [SproutsData MCP server documentation](https://dashboard.sproutsdata.ai/docs/mcp?utm_source=google_vertex_ai&utm_medium=directory&utm_campaign=p0_listings&utm_content=m-025)
- [SproutsData tool reference](https://dashboard.sproutsdata.ai/docs/mcp/tools?utm_source=google_vertex_ai&utm_medium=directory&utm_campaign=p0_listings&utm_content=m-025)
- [SproutsData homepage](https://sproutsdata.ai/?utm_source=google_vertex_ai&utm_medium=directory&utm_campaign=p0_listings&utm_content=m-025)
- [Pricing](https://sproutsdata.ai/pricing?utm_source=google_vertex_ai&utm_medium=directory&utm_campaign=p0_listings&utm_content=m-025)
