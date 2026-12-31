---
catalog_title: SupaBird
catalog_description: Draft, schedule and review social media posts
catalog_icon: /integrations/assets/supabird.png
catalog_tags: ["mcp", "connectors"]
---

# SupaBird MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

The [SupaBird MCP server](https://github.com/Farid18baku/supabird-mcp) connects
your ADK agent to [SupaBird](https://supabird.io), a social media growth agent
for X, LinkedIn, Threads, Bluesky, Instagram and TikTok. The agent works on your
own SupaBird account: it reads your calendar, drafts and reports, writes in your
style, and schedules posts.

SupaBird is a paid app with a free trial; there is no free plan. Some
actions use credits from your SupaBird wallet.

## Use cases

- **Plan the week**: Read free posting slots, the queue and saved drafts, then
  fill the gaps.
- **Draft and schedule**: Write posts in your own style and schedule them after
  you approve the text and time.
- **Review results**: Read the daily performance report and decide what to post
  next.

## Prerequisites

- Python 3.11 or later and a configured model provider. Follow the
  [Python quickstart](/get-started/python/) to set up Gemini access.
- A paid [SupaBird](https://supabird.io) account (or its free trial) with your
  social accounts connected.
- A browser on the same machine, and local port 3030 free for the sign-in
  redirect.

The server uses OAuth, so there is no API key to copy.

## Use with agent

Install ADK and create an agent project:

```shell
python -m pip install "google-adk[mcp]" "mcp>=2"
adk create supabird_agent
```

Replace the generated agent definition with this code:

=== "Python"

    === "Remote MCP Server"

        ```python title="supabird_agent/agent.py"
        import asyncio
        import webbrowser
        from http.server import BaseHTTPRequestHandler, HTTPServer
        from urllib.parse import parse_qs, urlparse

        import httpx2
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams
        from mcp.client.auth import OAuthClientProvider, TokenStorage
        from mcp.shared.auth import AuthorizationCodeResult, OAuthClientMetadata

        SERVER_URL = "https://api.supabird.io/mcp"
        REDIRECT_URI = "http://localhost:3030/callback"


        class MemoryTokenStorage(TokenStorage):
            """Keeps tokens in memory, so you sign in once per run."""

            def __init__(self):
                self.tokens = None
                self.client_info = None

            async def get_tokens(self):
                return self.tokens

            async def set_tokens(self, tokens):
                self.tokens = tokens

            async def get_client_info(self):
                return self.client_info

            async def set_client_info(self, client_info):
                self.client_info = client_info


        async def open_sign_in(url):
            print(f"Sign in to SupaBird: {url}")
            webbrowser.open(url)


        def receive_redirect():
            """Waits on localhost for the browser to come back from the sign-in page."""
            params = {}

            class Handler(BaseHTTPRequestHandler):
                def do_GET(self):
                    url = urlparse(self.path)
                    if url.path == "/callback":
                        params.update({k: v[0] for k, v in parse_qs(url.query).items()})
                    self.send_response(200)
                    self.send_header("Content-Type", "text/plain")
                    self.end_headers()
                    self.wfile.write(b"You can close this tab.")

                def log_message(self, *args):
                    pass

            with HTTPServer(("localhost", 3030), Handler) as server:
                while "code" not in params and "error" not in params:
                    server.handle_request()
            if "error" in params:
                raise RuntimeError(f"Sign-in failed: {params['error']}")
            return AuthorizationCodeResult(
                code=params["code"], state=params.get("state"), iss=params.get("iss")
            )


        async def wait_for_sign_in():
            return await asyncio.to_thread(receive_redirect)


        oauth = OAuthClientProvider(
            server_url=SERVER_URL,
            client_metadata=OAuthClientMetadata(
                client_name="ADK agent",
                redirect_uris=[REDIRECT_URI],
                grant_types=["authorization_code", "refresh_token"],
                response_types=["code"],
                token_endpoint_auth_method="none",
                scope="mcp",
            ),
            storage=MemoryTokenStorage(),
            redirect_handler=open_sign_in,
            callback_handler=wait_for_sign_in,
        )

        # The tools this agent can call. Remove the list to expose everything.
        TOOLS = [
            "get_connected_socials",
            "get_posting_slots",
            "get_drafts",
            "get_scheduled_posts",
            "get_daily_performance_report",
            "write_in_my_style",
            "schedule_post",
            "unschedule_post",
        ]

        INSTRUCTION = (
            "You manage the user's social media posts with SupaBird. Before scheduling, "
            "cancelling or writing with a tool that uses credits, show what you are about "
            "to do, including the post text, networks, time and time zone, and wait for "
            "the user to say yes."
        )


        def http_client(headers=None, timeout=None, auth=None):
            """Gives ADK an HTTP client that signs in to SupaBird with OAuth."""
            return httpx2.AsyncClient(
                headers=headers,
                timeout=timeout or httpx2.Timeout(30, read=300),
                auth=oauth,
            )


        root_agent = Agent(
            model="gemini-flash-latest",
            name="supabird_agent",
            instruction=INSTRUCTION,
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url=SERVER_URL,
                        timeout=300,  # leaves time to sign in on the first run
                        httpx_client_factory=http_client,
                    ),
                    tool_filter=TOOLS,
                )
            ],
        )
        ```

Run the agent:

```shell
adk run supabird_agent
```

On the first request, a browser tab opens for you to sign in to SupaBird (approve
access if it asks). The terminal also prints the sign-in address. Tokens stay in
memory, so you sign in again after a restart.

Try this prompt:

> Which social accounts are connected, and which posting slots are free this
> week?

## Available tools

The example enables these tools. Remove the `tool_filter` argument to expose
everything the server offers.

Tool | Description
---- | -----------
`get_connected_socials` | List connected accounts, their status and character limits.
`get_posting_slots` | Show free, filled and past posting slots.
`get_drafts` | List saved drafts.
`get_scheduled_posts` | List queued posts.
`get_daily_performance_report` | Get the performance report for a day.
`write_in_my_style` | Write drafts in your own style. Uses credits.
`schedule_post` | Schedule a post on X, with optional cross-posting. Uses credits.
`unschedule_post` | Cancel a queued post.

## Configuration

The agent instruction asks for your approval before it schedules, cancels or
spends credits. An instruction guides the model but does not enforce anything,
so review each request before you approve it.

## Additional resources

- [SupaBird MCP server documentation](https://github.com/Farid18baku/supabird-mcp)
- [SupaBird website](https://supabird.io)
- [Privacy policy](https://supabird.io/privacy) and
  [terms of service](https://supabird.io/terms)
- [ADK MCP tools documentation](/tools-custom/mcp-tools/)
