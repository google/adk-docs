---
catalog_title: Gainflow
catalog_description: Read web pages, search, map sites, and look up brand kits
catalog_icon: /integrations/assets/gainflow.png
catalog_tags: ["data"]
---

# Gainflow plugin for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

The [Gainflow ADK plugin](https://pypi.org/project/google-adk-gainflow/)
connects your ADK agent to [Gainflow](https://gainflow.ai), a web data API for
AI agents. This integration gives your agent tools to read any public page or
PDF as Markdown, search the web, map the URLs of a site, and look up a
company's brand kit with KYB data (MCC, NAICS, SIC, and legal entity).

## Use cases

- **Research from live pages**: Search the web, then read the pages that matter
  as Markdown before the agent answers.

- **Structured fields from a page**: Read a page and return optional fields as
  JSON, for example the plans listed on a pricing page.

- **Site discovery**: Map the page URLs of one site to decide what to read.

- **Company profiles**: Look up a company's logos, colors, fonts, and KYB
  details such as MCC, NAICS, and SIC codes and the legal entity.

## Prerequisites

- A [Gainflow](https://gainflow.ai) account. New accounts get 1,000 free
  credits.
- A Gainflow API key from [app.gainflow.ai/api-keys](https://app.gainflow.ai/api-keys)

## Installation

```bash
pip install google-adk-gainflow
```

## Use with agent

```python
from google.adk.agents import Agent
from google_adk_gainflow import gainflow_tools

root_agent = Agent(
    name="researcher",
    model="gemini-flash-latest",
    instruction="Answer from live web pages. Read a page before you quote it.",
    tools=gainflow_tools(),  # reads GAINFLOW_API_KEY
)
```

ADK can also connect to the hosted Gainflow MCP server at
`https://mcp.gainflow.ai/mcp` with `McpToolset`. See the
[Gainflow ADK guide](https://docs.gainflow.ai/integrations/google-adk) for
details.

## Available tools

Tool | Description | Credits
---- | ----------- | -------
`scrape_url` | Read a page or PDF as Markdown, with optional fields as JSON | 1 (2 for more complex pages, plus 4 with extraction)
`search_web` | Search the web and return titles, URLs, and snippets | 2
`map_site` | List the page URLs of one site | 1
`lookup_brand` | Look up logos, colors, fonts, and the KYB audit for a company | 5

## Configuration

Variable | Required | Description
-------- | -------- | -----------
`GAINFLOW_API_KEY` | Yes | Your Gainflow API key

## Additional resources

- [Gainflow ADK Guide](https://docs.gainflow.ai/integrations/google-adk)
- [Gainflow Documentation](https://docs.gainflow.ai)
- [Gainflow ADK on PyPI](https://pypi.org/project/google-adk-gainflow/)
