---
catalog_title: HYPD AI
catalog_description: Analyze and manage paid ads across Google, Meta, GA4, and Search Console
catalog_icon: /integrations/assets/hypd.png
catalog_tags: ["mcp", "connectors"]
---

# HYPD AI MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [HYPD AI MCP Server](https://github.com/HYPD-AI/hypd-mcp-registry) connects
your ADK agent to [HYPD AI](https://www.hypd.ai), a platform for analyzing and
managing paid marketing. This integration gives your agent access to live data
from the ad and analytics accounts you connect, including Google Ads, Meta Ads,
Google Analytics 4, Merchant Center, and Search Console. HYPD AI reads by
default. Changes are prepared as drafts, and each one needs your approval.

## Use cases

- **Performance analysis**: Compare spend, conversions, and ROAS across Google
  Ads and Meta Ads campaigns, and find out why a metric changed.
- **Wasted spend review**: Check search terms, keywords, and campaigns that
  spend without converting, and list candidates to pause or exclude.
- **Paid and organic search**: Compare Google Ads search terms with Search
  Console queries to see where paid and organic results overlap.
- **Product feed checks**: Summarize Merchant Center disapprovals and item
  issues that keep products from showing.

## Prerequisites

- A [HYPD AI account](https://app.hypd.ai) (free plan available)
- At least one ad or analytics account connected on the **Ad Platforms** page in
  HYPD AI. See the [quickstart](https://docs.hypd.ai/getting-started/quickstart).
- [Node.js](https://nodejs.org/), which runs the `mcp-remote` sign-in bridge
- For Python, ADK with the MCP extra: `pip install "google-adk[mcp]"`
- For TypeScript, ADK and the MCP SDK:
  `npm install @google/adk @modelcontextprotocol/sdk`

## Use with agent

=== "Python"

    === "Local MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StdioConnectionParams
        from mcp import StdioServerParameters

        root_agent = Agent(
            model="gemini-flash-latest",
            name="hypd_agent",
            instruction=(
                "You help users analyze their paid marketing. Call init first, "
                "then hypd_list_connected_accounts to find account IDs. Base "
                "every number on tool results and name the date range you used."
            ),
            tools=[
                McpToolset(
                    connection_params=StdioConnectionParams(
                        server_params=StdioServerParameters(
                            command="npx",
                            args=[
                                "-y",
                                "mcp-remote",
                                "https://mcp.hypd.ai/mcp/latest",
                            ],
                        ),
                        timeout=120,
                    ),
                    tool_filter=[
                        "init",
                        "hypd_list_connected_accounts",
                        "google_ads_get_report",
                        "google_ads_run_gaql",
                        "meta_insights",
                        "google_analytics_run_report",
                        "search_console_query_search_analytics",
                        "merchant_center_summarize_issues",
                    ],
                )
            ],
        )
        ```

=== "TypeScript"

    === "Local MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "hypd_agent",
            instruction:
                "You help users analyze their paid marketing. Call init first, " +
                "then hypd_list_connected_accounts to find account IDs. Base " +
                "every number on tool results and name the date range you used.",
            tools: [
                new MCPToolset(
                    {
                        type: "StdioConnectionParams",
                        serverParams: {
                            command: "npx",
                            args: [
                                "-y",
                                "mcp-remote",
                                "https://mcp.hypd.ai/mcp/latest",
                            ],
                        },
                        timeout: 120,
                    },
                    [
                        "init",
                        "hypd_list_connected_accounts",
                        "google_ads_get_report",
                        "google_ads_run_gaql",
                        "meta_insights",
                        "google_analytics_run_report",
                        "search_console_query_search_analytics",
                        "merchant_center_summarize_issues",
                    ],
                ),
            ],
        });

        export { rootAgent };
        ```

!!! note

    When you run this agent for the first time, a browser window opens so you
    can sign in to HYPD AI and approve access with OAuth. HYPD AI does not use
    API keys for this connection.

!!! tip "Choose the tools your agent needs"

    The server offers many more tools than the ones listed here. Keep a tool
    filter in place, and add tools by name, so that each model request stays
    small.

## Available tools

These are the tools selected in the samples:

Tool | Description
---- | -----------
`init` | Return the getting-started guide: platforms, account ID formats, and plan status
`hypd_list_connected_accounts` | List the connected accounts on every platform, with the IDs other tools take
`google_ads_get_report` | Report on an account, campaigns, ads, keywords, or search terms
`google_ads_run_gaql` | Run a Google Ads Query Language (GAQL) query
`meta_insights` | Get Meta Ads spend, clicks, conversions, and ROAS by account, campaign, ad set, or ad
`google_analytics_run_report` | Run a Google Analytics 4 report with your choice of dimensions and metrics
`search_console_query_search_analytics` | Get organic clicks, impressions, CTR, and position from Search Console
`merchant_center_summarize_issues` | Summarize product approval status and item issues in Merchant Center

## Making changes

Tools that change an account follow three steps: create a draft, approve it, and
apply it. For example, `google_ads_draft_budget_changes` prepares new budgets,
`approve_change_draft` records your approval, and `apply_change_draft` applies
the change. The account owner first has to set the account to **Read & write** in
HYPD AI. Google Analytics 4, Merchant Center, and Search Console are read-only.

## Supported platforms

Category | Platforms
-------- | ---------
Advertising | Google Ads, Meta Ads, Microsoft Ads, LinkedIn Ads, TikTok Ads, Amazon Ads
Analytics and search | Google Analytics 4, Search Console, Tag Manager
Commerce and local | Merchant Center, Google Business Profile

## Additional resources

- [HYPD AI documentation](https://docs.hypd.ai)
- [HYPD AI MCP Server on GitHub](https://github.com/HYPD-AI/hypd-mcp-registry)
- [Security and privacy](https://docs.hypd.ai/resources/security-privacy)
