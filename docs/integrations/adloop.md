---
catalog_title: AdLoop
catalog_description: Manage Google, Microsoft and Reddit Ads with approval-gated changes
catalog_icon: /integrations/assets/adloop.png
catalog_tags: ["mcp", "connectors"]
---

# AdLoop MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [AdLoop MCP Server](https://github.com/kLOsk/adloop) connects your ADK agent
to Google Ads, Microsoft Advertising and Reddit Ads, with reporting for LinkedIn
Ads, Google Analytics 4, Search Console, Tag Manager and Merchant Center.
AdLoop is open source (MIT) and runs on your machine, or hosted as
[AdLoop Cloud](https://getadloop.com). Your agent can analyze campaigns,
find wasted spend, and prepare changes such as new ads, keywords, negative
keywords and budgets. Every change is returned as a preview first and is only
applied in a separate, explicit step.

## How it works

AdLoop splits every write into two steps, which maps well onto ADK's tool
confirmation:

1. **Draft**: a write tool such as `draft_responsive_search_ad` or
   `add_negative_keywords` validates the change and returns a preview with a
   `plan_id`. Nothing changes in the ad account.
2. **Apply**: the `confirm_and_apply` tool executes the plan. It runs as a dry run by
   default (for Google Ads, Google validates the exact request without
   executing it). A real change needs `dry_run=false`.

The examples below set `require_confirmation` so that ADK pauses for a human
decision only when the agent calls `confirm_and_apply` with `dry_run=false`.
Reads, drafts and dry runs run without interruption. On top of that, AdLoop
creates new campaigns and ads paused, enforces a daily budget cap and logs
every operation.

## Use cases

- **Wasted spend**: Read search terms, find queries that cost money without
  converting, and prepare negative keywords for review.
- **Conversion diagnostics**: Join ad clicks with GA4 sessions and conversions
  to tell a tracking problem apart from a consent gap, which is common for
  European traffic.
- **Campaign building**: Draft campaigns, ad groups, responsive search ads,
  keywords and extensions. New campaigns and ads are created paused.
- **Cross-platform reporting**: Compare spend, clicks, conversions and cost per
  conversion across Google Ads, Microsoft Advertising, Reddit Ads and LinkedIn
  Ads, alongside GA4 and Search Console.

## Prerequisites

- An ad account on at least one supported platform.
- **Local MCP server**: Python 3.11+ and your own Google Cloud OAuth client.
  `adloop init` walks you through the setup and writes
  `~/.adloop/config.yaml`. See the
  [self-hosted quickstart](https://docs.getadloop.com/quickstart/self-hosted).
- **Remote MCP server**: an [AdLoop Cloud](https://getadloop.com) account (free
  plan, no card) with your ad platforms connected, and an API key from
  **Settings → API keys**. See [API keys](https://docs.getadloop.com/cloud/api-keys).

## Installation

For the local MCP server, install AdLoop and run the setup wizard:

```bash
pip install adloop
adloop init
```

The remote MCP server needs no installation.

## Use with agent

=== "Python"

    === "Local MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StdioConnectionParams
        from mcp import StdioServerParameters


        def needs_human_approval(dry_run: bool = True, **_) -> bool:
            # Only confirm_and_apply takes dry_run. A real apply waits for
            # the user; reads, drafts and dry runs do not.
            return dry_run is False


        root_agent = Agent(
            model="gemini-flash-latest",
            name="adloop_agent",
            instruction=(
                "You help users analyze and improve their ad campaigns. "
                "Show the preview of every change before applying it."
            ),
            tools=[
                McpToolset(
                    connection_params=StdioConnectionParams(
                        server_params=StdioServerParameters(command="adloop"),
                        timeout=60,
                    ),
                    require_confirmation=needs_human_approval,
                )
            ],
        )
        ```

    === "Remote MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

        ADLOOP_API_KEY = "YOUR_ADLOOP_API_KEY"


        def needs_human_approval(dry_run: bool = True, **_) -> bool:
            # Only confirm_and_apply takes dry_run. A real apply waits for
            # the user; reads, drafts and dry runs do not.
            return dry_run is False


        root_agent = Agent(
            model="gemini-flash-latest",
            name="adloop_agent",
            instruction=(
                "You help users analyze and improve their ad campaigns. "
                "Show the preview of every change before applying it."
            ),
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://mcp.getadloop.com/mcp",
                        headers={
                            "Authorization": f"Bearer {ADLOOP_API_KEY}",
                        },
                    ),
                    require_confirmation=needs_human_approval,
                )
            ],
        )
        ```

=== "TypeScript"

    The TypeScript examples leave out `confirm_and_apply`, so the agent can
    analyze accounts and prepare previews but cannot apply them. For a
    reporting-only agent on AdLoop Cloud, you can also create a read-only API
    key, which makes the server refuse every write tool.

    === "Local MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "adloop_agent",
            instruction:
                "You help users analyze and improve their ad campaigns. " +
                "Show the preview of every change you prepare.",
            tools: [
                new MCPToolset(
                    {
                        type: "StdioConnectionParams",
                        serverParams: {
                            command: "adloop",
                        },
                    },
                    (tool) => tool.name !== "confirm_and_apply",
                ),
            ],
        });

        export { rootAgent };
        ```

    === "Remote MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const ADLOOP_API_KEY = "YOUR_ADLOOP_API_KEY";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "adloop_agent",
            instruction:
                "You help users analyze and improve their ad campaigns. " +
                "Show the preview of every change you prepare.",
            tools: [
                new MCPToolset(
                    {
                        type: "StreamableHTTPConnectionParams",
                        url: "https://mcp.getadloop.com/mcp",
                        transportOptions: {
                            requestInit: {
                                headers: {
                                    Authorization: `Bearer ${ADLOOP_API_KEY}`,
                                },
                            },
                        },
                    },
                    (tool) => tool.name !== "confirm_and_apply",
                ),
            ],
        });

        export { rootAgent };
        ```

## Available tools

A selection of the tools, grouped by what they do. See the
[full tool reference](https://docs.getadloop.com/reference/tools).

Tool | Description
---- | -----------
`get_campaign_performance` | Campaign metrics, including impression share lost to budget and rank
`get_search_terms` | Search terms with spend, clicks and conversions, plus negative keyword candidates
`analyze_campaign_conversions` | Google Ads cost and clicks joined with GA4 sessions and conversions
`attribution_check` | Compare conversions in Google Ads and GA4 and explain the gap
`run_ga4_report` | Any GA4 report: dimensions, metrics, filters and period comparison
`get_microsoft_performance` | Microsoft Advertising metrics by account, campaign, ad group, keyword or ad
`get_reddit_performance` | Reddit Ads metrics with breakdowns by community, placement and more
`get_linkedin_performance` | LinkedIn Ads metrics, including reach, frequency and leads
`draft_responsive_search_ad` | Preview a new responsive search ad (created paused)
`add_negative_keywords` | Preview negative keywords for a campaign
`update_campaign` | Preview changes to budget, bidding, locations and schedule
`pause_entity` | Preview pausing a campaign, ad group, ad or keyword
`confirm_and_apply` | Apply a previewed plan, as a dry run by default

## Configuration

- **Toolsets**: AdLoop groups its tools by platform. Expose only the ones your
  agent needs to keep the tool list short. For the local server, set the
  `ADLOOP_TOOLSETS` environment variable, for example
  `StdioServerParameters(command="adloop", env={"ADLOOP_TOOLSETS": "ads:read,ga4"})`;
  platforms you have not set up stay hidden anyway. On AdLoop Cloud, choose the
  toolsets per API key. See [Toolsets](https://docs.getadloop.com/concepts/toolsets).
- **Safety settings** (local server, in `~/.adloop/config.yaml`): a new setup
  has `require_dry_run: true`, which turns every apply into a dry run. Set it to
  `false` once the agent should make real changes. `max_daily_budget` caps any
  budget a plan can set, and `two_phase_apply: true` refuses a real apply until
  the plan has passed a dry run. AdLoop Cloud always requires that dry run.

## Additional resources

- [AdLoop Website](https://getadloop.com)
- [AdLoop MCP Server on GitHub](https://github.com/kLOsk/adloop)
- [AdLoop on PyPI](https://pypi.org/project/adloop/)
- [Documentation](https://docs.getadloop.com)
- [Safety model](https://docs.getadloop.com/concepts/safety-model)
