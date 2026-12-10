---
catalog_title: TinyFish
catalog_description: Search the web and fetch clean page content for your agents
catalog_icon: /integrations/assets/tinyfish.svg
catalog_tags: ["search"]
---

# TinyFish plugin for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

The [TinyFish ADK package](https://pypi.org/project/tinyfish-adk/) gives your
ADK agent web search and page fetching through [TinyFish](https://tinyfish.ai).
Your agent can search the web for current information, then read the pages it
finds as clean Markdown, HTML, or JSON. The same package also includes tools
for running a TinyFish web agent in a remote browser when a task needs clicks,
forms, or multi-step navigation.

ADK wraps each of these functions as a
[function tool](/tools-custom/function-tools/), so you can add them directly to
an agent's `tools` list.

## Use cases

- **Answer questions with current information**: Search the web for recent
  facts, news, and sources, then ground the agent's answer in the results.
- **Research with full page content**: Fetch up to 10 URLs per call and give
  the model the page text as Markdown instead of raw HTML. Pages that need
  JavaScript are rendered in a browser when needed.
- **Collect data from interactive sites**: When reading a page is not enough,
  have a TinyFish web agent navigate the site, fill forms, and return
  structured results.

## Prerequisites

- Python 3.11 or later
- A TinyFish API key, which you can create on the
  [API keys page](https://agent.tinyfish.ai/api-keys)

## Installation

```bash
pip install tinyfish-adk
```

## Use with agent

Set your TinyFish API key as an environment variable:

```bash
export TINYFISH_API_KEY="your-tinyfish-api-key"
```

Then give your agent the search and fetch tools:

```python
from google.adk.agents import Agent
from tinyfish_adk import tinyfish_fetch, tinyfish_search

root_agent = Agent(
    model="gemini-flash-latest",
    name="web_research_agent",
    instruction=(
        "Answer questions with current information from the web. "
        "Use tinyfish_search to find relevant pages, then use tinyfish_fetch "
        "to read the most useful results before you answer. "
        "Cite the URLs you used."
    ),
    tools=[tinyfish_search, tinyfish_fetch],
)
```

To let the agent work on sites that need interaction, add the web agent tool:

```python
from google.adk.agents import Agent
from tinyfish_adk import tinyfish_fetch, tinyfish_search, tinyfish_web_agent

root_agent = Agent(
    model="gemini-flash-latest",
    name="web_agent",
    instruction=(
        "Use tinyfish_search and tinyfish_fetch to find and read web pages. "
        "Use tinyfish_web_agent only when a task needs clicking, filling "
        "forms, or navigating across several pages."
    ),
    tools=[tinyfish_search, tinyfish_fetch, tinyfish_web_agent],
)
```

## Available tools

Tool | Description
---- | -----------
`tinyfish_search` | Search the web and return structured results, with optional location and language
`tinyfish_fetch` | Fetch one to ten URLs and return clean content as Markdown, HTML, or JSON
`tinyfish_web_agent` | Run a web agent on a URL with a natural language goal and wait for the result
`tinyfish_queue_run` | Start a web agent run in the background and return a run ID
`tinyfish_get_run` | Get the status and result of a web agent run
`tinyfish_list_runs` | List recent web agent runs, optionally filtered by status
`tinyfish_create_browser_session` | Create a remote browser session and return its connection URLs

## Configuration

All tools read the API key from the `TINYFISH_API_KEY` environment variable.

The search, fetch, and web agent tools accept these optional arguments, which
the model can set when it calls them:

Tool | Argument | Description
---- | -------- | -----------
`tinyfish_search` | `location` | Country code to scope results to, such as `US`
`tinyfish_search` | `language` | Language code for results, such as `en`
`tinyfish_fetch` | `format` | Output format: `markdown` (default), `html`, or `json`
`tinyfish_fetch` | `links` | Include links extracted from each page
`tinyfish_fetch` | `image_links` | Include image links extracted from each page
`tinyfish_web_agent`, `tinyfish_queue_run` | `browser_profile` | Browser profile: `lite` (default) or `stealth`
`tinyfish_web_agent`, `tinyfish_queue_run` | `proxy_country` | Country code for routing through a proxy, such as `US`

## Additional resources

- [tinyfish-adk on PyPI](https://pypi.org/project/tinyfish-adk/)
- [tinyfish-adk on GitHub](https://github.com/tinyfish-io/tinyfish-web-agent-integrations/tree/main/google-adk)
- [TinyFish Search documentation](https://docs.tinyfish.ai/tinysearch)
- [TinyFish Fetch documentation](https://docs.tinyfish.ai/tinyfetch)
- [TinyFish documentation](https://docs.tinyfish.ai)
