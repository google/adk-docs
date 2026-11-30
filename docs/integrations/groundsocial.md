---
catalog_title: Groundsocial
catalog_description: Read public social media and web data as JSON
catalog_icon: /integrations/assets/groundsocial.png
catalog_tags: ["data", "mcp"]
---

# Groundsocial MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [Groundsocial MCP server](https://github.com/shivanshmehendiratta/groundsocial-mcp)
connects your ADK agent to [Groundsocial](https://groundsocial.dev), an API for
public social and web data. It exposes one read-only tool per endpoint: Reddit
threads with their full comment trees, X posts and profiles, TikTok, Instagram
and YouTube videos with comments and transcripts, LinkedIn company pages,
Bluesky, Hacker News, Google results, web pages as Markdown, and more. Results
come back as JSON in each platform's own shape.

The server is hosted at `https://api.groundsocial.dev/mcp` over streamable
HTTP, so there is nothing to install or run. Calls are paid in prepaid credits;
new accounts get 100 free credits.

## Use cases

- **Social listening**: Search Reddit, Hacker News and Bluesky for a brand or
  topic and have the agent read the threads and summarize what people say.

- **Video research**: Find YouTube or TikTok videos on a topic and pull their
  transcripts and comments so the agent can compare what each one covers.

- **Creator and competitor research**: Look up profiles, recent posts and
  engagement on X, Instagram, TikTok and LinkedIn before an outreach or
  partnership decision.

- **Grounding with fresh data**: Give the agent current search results and
  page content (Google, web pages as Markdown) instead of relying on training
  data.

## Prerequisites

- A working [ADK installation](/get-started/installation/). The Python MCP
  tools need the `mcp` extra: `pip install "google-adk[mcp]"`. In TypeScript,
  install `@modelcontextprotocol/sdk` next to `@google/adk`.
- A Groundsocial API key (it starts with `gs_live_`). Create one at
  [groundsocial.dev](https://groundsocial.dev/app/sign-in?new=1).

## Use with agent

The agent connects to the hosted server and sends your key as a Bearer token.
The `platforms` query parameter limits which tools the server lists; this
example loads Reddit, YouTube and Hacker News (67 tools). Leave it out to load
every platform (about 590 tools).

=== "Python"

    ```python
    from google.adk.agents import Agent
    from google.adk.tools.mcp_tool import McpToolset
    from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

    GROUNDSOCIAL_API_KEY = "YOUR_GROUNDSOCIAL_API_KEY"

    root_agent = Agent(
        model="gemini-flash-latest",
        name="social_research_agent",
        instruction=(
            "You research what people say online. Use the Groundsocial tools to "
            "search Reddit, YouTube and Hacker News, read threads, comments and "
            "transcripts, and cite the posts you used. Call estimate_cost before "
            "large batches of calls."
        ),
        tools=[
            McpToolset(
                connection_params=StreamableHTTPConnectionParams(
                    url="https://api.groundsocial.dev/mcp?platforms=reddit,youtube,hackernews",
                    headers={"Authorization": f"Bearer {GROUNDSOCIAL_API_KEY}"},
                ),
            )
        ],
    )
    ```

=== "TypeScript"

    ```typescript
    import { LlmAgent, MCPToolset } from "@google/adk";

    const GROUNDSOCIAL_API_KEY = "YOUR_GROUNDSOCIAL_API_KEY";

    const rootAgent = new LlmAgent({
        model: "gemini-flash-latest",
        name: "social_research_agent",
        instruction:
            "You research what people say online. Use the Groundsocial tools to " +
            "search Reddit, YouTube and Hacker News, read threads, comments and " +
            "transcripts, and cite the posts you used. Call estimate_cost before " +
            "large batches of calls.",
        tools: [
            new MCPToolset({
                type: "StreamableHTTPConnectionParams",
                url: "https://api.groundsocial.dev/mcp?platforms=reddit,youtube,hackernews",
                transportOptions: {
                    requestInit: {
                        headers: {
                            Authorization: `Bearer ${GROUNDSOCIAL_API_KEY}`,
                        },
                    },
                },
            }),
        ],
    });

    export { rootAgent };
    ```

## Available tools

The server lists one tool per endpoint. A selection:

Tool | Description
---- | -----------
`reddit_search_posts` | Search posts across Reddit or in one subreddit
`reddit_post_get` | One Reddit post with its full comment tree
`youtube_search_videos` | Search YouTube videos, Shorts, channels or playlists
`youtube_video_transcript` | A YouTube video's transcript, timestamped and as full text
`tiktok_video_get` | One TikTok video with stats, author, music and caption tracks
`x_tweet_get` | One X post with its author, metrics (including views) and media
`x_user_get` | A public X profile with follower and post counts
`linkedin_company_get` | A LinkedIn company page: about, size, followers and locations
`hackernews_search_stories` | Full-text search over Hacker News stories
`google_search_web` | Google web results: organic results, knowledge graph and answer box
`web_scrape_get` | Any public web page as Markdown, HTML, text and links
`list_endpoints` | Every platform and tool with its price in credits (free)
`estimate_cost` | The credit cost of a planned set of calls (free)
`account_balance` | The credits left on the account (free)

## Configuration

- **Choose platforms**: Set `platforms` in the URL to a comma-separated list of
  platform ids, for example `?platforms=reddit,x,tiktok`. The ids are listed at
  [api.groundsocial.dev/v1/platforms](https://api.groundsocial.dev/v1/platforms),
  which needs no key.
- **Filter tools further**: In Python, pass `tool_filter=["reddit_search_posts", "reddit_post_get"]`
  to `McpToolset` to expose only the tools you name.

## Additional resources

- [Groundsocial MCP server documentation](https://groundsocial.dev/docs/mcp)
- [Groundsocial MCP server repository](https://github.com/shivanshmehendiratta/groundsocial-mcp)
- [Platform and price list](https://api.groundsocial.dev/v1/platforms)
- [Groundsocial homepage](https://groundsocial.dev)
