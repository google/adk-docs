---
catalog_title: DeepSieve
catalog_description: Research the web into cited, verdict-scored datasets your agent can query
catalog_icon: /integrations/assets/deepsieve.png
catalog_tags: ["data", "mcp", "search"]
---

# DeepSieve MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

The [DeepSieve MCP server](https://deepsieve.ai/developers/mcp) gives your ADK
agent tools for [DeepSieve](https://deepsieve.ai), a research service that turns
a question into a structured dataset. Cited values come with their source links, so
your agent can check where a fact came from, and saved research can be refreshed
later. The server is a client of the DeepSieve API and holds only the scoped key
you give it.

## Use cases

- **Research into a dataset**: Ask the agent to research a list of companies or
  topics into structured rows, with a price estimate and a free test run before
  anything is charged.
- **Check a source**: Read a stored value together with the source links behind
  it and its change history.
- **Keep research current**: Read saved reports and turn re-checking on or off
  for a report.

## Trust and data handling

- **A verdict on every cell.** A second, independent AI scores each finding, and each value
  carries a confidence verdict. Where a value could not be verified, its verdict says
  "not checked".
- **Exports keep their citations** (NDJSON, JSON or CSV).
- **Your data stays yours.** Blueprints, research and exports are never used to train
  models, and each workspace is its own Postgres schema.
- **Stated plainly:** a SOC 2 audit has not been started. Details are at
  [deepsieve.ai/trust](https://deepsieve.ai/trust).

## Prerequisites

- A [DeepSieve](https://deepsieve.ai) account. The first research run is free.
- An API key. Create one at
  [deepsieve.ai/settings/api-keys](https://deepsieve.ai/settings/api-keys) with
  the **Agent** preset: it can run research, read results and create Blueprints,
  but it can't change an active Blueprint's schema or your billing.
- [uv](https://docs.astral.sh/uv/) installed, so `uvx` can run the server.

## Use with agent

=== "Python"

    === "Local MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StdioConnectionParams
        from mcp import StdioServerParameters

        DEEPSIEVE_API_KEY = "YOUR_DEEPSIEVE_API_KEY"

        root_agent = Agent(
            model="gemini-flash-latest",
            name="deepsieve_agent",
            instruction=(
                "Help users research topics into cited datasets with DeepSieve. "
                "Estimate a run's price and show it to the user before starting a real run."
            ),
            tools=[
                McpToolset(
                    connection_params=StdioConnectionParams(
                        server_params=StdioServerParameters(
                            command="uvx",
                            args=["deepsieve-mcp"],
                            env={
                                "DEEPSIEVE_API_KEY": DEEPSIEVE_API_KEY,
                                "DEEPSIEVE_API_URL": "https://deepsieve.ai",
                            },
                        ),
                        timeout=60,
                    ),
                )
            ],
        )
        ```

## Available tools

The server lists many tools; these are the ones most agents start with. Each
tool also declares whether it only reads, so your agent or client can ask before
a call that matters.

Tool | Description
---- | -----------
`get_account` | Check that the key works: who you are, your organization, your active Blueprint and your permissions
`list_blueprints` | List the Blueprints you can see (a Blueprint defines the tables a run fills) and which one is active
`estimate_research` | Price a research run before starting it
`start_research` | Start a research run from a question or from seed URLs or names; `dry_run` returns sample rows without charge
`get_run_status` | Check a run's status and progress
`query_entities` | Read the cited dataset for one entity
`get_report_data` | Read the rows of one report tab
`export_dataset` | Export the dataset, with citations, as ndjson, json or csv
`get_cell_changes` | See one cell's change log, newest first
`ask_research_agent` | Ask the research agent about a run's report, for example why a value says what it says

## Configuration

Set `DEEPSIEVE_TOOLSETS` in the server's `env` to list fewer tools, for example
`"DEEPSIEVE_TOOLSETS": "knowledge,review"` (`core` lists the core tools only;
`all`, the default, lists everything). A tool you don't list still works when
called by name. `DEEPSIEVE_API_URL` is required for the hosted service, as shown
above.

## Additional resources

- [DeepSieve MCP server documentation](https://deepsieve.ai/developers/mcp)
- [DeepSieve developer docs](https://deepsieve.ai/developers)
- [deepsieve-mcp on PyPI](https://pypi.org/project/deepsieve-mcp/)
- [DeepSieve privacy policy](https://deepsieve.ai/privacy)
