---
catalog_title: TranscriptFetch
catalog_description: Fetch transcripts and search videos on YouTube, TikTok, and Instagram
catalog_icon: /integrations/assets/transcriptfetch.png
catalog_tags: ["mcp"]
---

# TranscriptFetch MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [TranscriptFetch MCP server](https://transcriptfetch.com/docs/mcp)
connects your ADK agent to [TranscriptFetch](https://transcriptfetch.com), a
transcript API for video. Your agent can get timestamped transcripts for YouTube,
TikTok, and Instagram videos and for direct audio or video file URLs, search
YouTube, and list the videos in a channel or playlist. It can then summarize,
quote, or analyze what was said.

The hosted server runs at `https://transcriptfetch.com/mcp` over streamable
HTTP. You can also run the server locally with `npx`.

## Use cases

- **Summarize and quote videos**: Get the transcript of a video and answer
  questions about it, with timestamps for each passage.

- **Research a topic across videos**: Search YouTube, TikTok, or Instagram for
  videos on a topic, then read the transcripts of the best matches.

- **Process a channel or playlist**: List the videos in a channel or playlist
  and fetch their transcripts in turn.

- **Transcribe videos without captions**: When a video has no captions, the
  agent can call `get_transcript` again with `ai_fallback: true` to transcribe
  the audio.

- **Watch for new videos**: Create a monitor on a channel or profile and read
  the new videos it finds.

## Prerequisites

- For Python, install ADK with the MCP extra:
  `pip install "google-adk[mcp]"`
- For TypeScript, install ADK and the MCP SDK peer dependency:
  `npm install @google/adk @modelcontextprotocol/sdk`
- A [TranscriptFetch](https://transcriptfetch.com) account and an API key from
  the [API keys page](https://transcriptfetch.com/app/keys). New
  accounts include 50 free credits, and failed requests are free.
- For the local server, install Node.js.

Set the API key as the `TRANSCRIPTFETCH_API_KEY` environment variable. Keep the
key out of source files.

## Use with agent

=== "Python"

    === "Local MCP Server"

        ```python
        import os

        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StdioConnectionParams
        from mcp import StdioServerParameters

        root_agent = Agent(
            model="gemini-flash-latest",
            name="transcriptfetch_agent",
            instruction=(
                "Help users find videos and answer questions about what is said "
                "in them, using transcripts"
            ),
            tools=[
                McpToolset(
                    connection_params=StdioConnectionParams(
                        server_params=StdioServerParameters(
                            command="npx",
                            args=["-y", "transcriptfetch-mcp"],
                            env={
                                "TRANSCRIPTFETCH_API_KEY": os.environ["TRANSCRIPTFETCH_API_KEY"],
                            },
                        ),
                        timeout=30,
                    ),
                )
            ],
        )
        ```

    === "Remote MCP Server"

        ```python
        import os

        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

        root_agent = Agent(
            model="gemini-flash-latest",
            name="transcriptfetch_agent",
            instruction=(
                "Help users find videos and answer questions about what is said "
                "in them, using transcripts"
            ),
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://transcriptfetch.com/mcp",
                        headers={
                            "Authorization": f"Bearer {os.environ['TRANSCRIPTFETCH_API_KEY']}",
                        },
                    ),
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
            name: "transcriptfetch_agent",
            instruction:
                "Help users find videos and answer questions about what is said " +
                "in them, using transcripts",
            tools: [
                new MCPToolset({
                    type: "StdioConnectionParams",
                    serverParams: {
                        command: "npx",
                        args: ["-y", "transcriptfetch-mcp"],
                        env: {
                            TRANSCRIPTFETCH_API_KEY: process.env.TRANSCRIPTFETCH_API_KEY!,
                        },
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

    === "Remote MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "transcriptfetch_agent",
            instruction:
                "Help users find videos and answer questions about what is said " +
                "in them, using transcripts",
            tools: [
                new MCPToolset({
                    type: "StreamableHTTPConnectionParams",
                    url: "https://transcriptfetch.com/mcp",
                    transportOptions: {
                        requestInit: {
                            headers: {
                                Authorization: `Bearer ${process.env.TRANSCRIPTFETCH_API_KEY}`,
                            },
                        },
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

Try this prompt:

> Get the transcript of https://www.youtube.com/watch?v=jNQXAC9IVRw and
> summarize it in one sentence.

## Available tools

The server exposes 12 tools. Nine are read-only. The three monitor tools
(`create_monitor`, `check_monitor_now`, and `delete_monitor`) change state on
your account.

### Transcripts

Tool | Description
---- | -----------
`get_transcript` | Fetch the transcript for a YouTube, TikTok, or Instagram video or a direct media file URL, with optional timestamps. If a video has no captions, call it again with `ai_fallback: true` to transcribe the audio

### Search and listings

Tool | Description
---- | -----------
`search_videos` | Search for videos on YouTube (default), TikTok, or Instagram
`search_channels` | Search YouTube for channels (default) or playlists
`list_channel_videos` | List the items of a YouTube channel, a TikTok profile, or an Instagram profile, newest first by default
`list_channel_playlists` | List a YouTube channel's playlists or podcasts
`list_playlist_videos` | List the items in a YouTube or TikTok playlist

### Monitors and account

Tool | Description
---- | -----------
`create_monitor` | Watch a YouTube channel or a TikTok or Instagram profile for new videos
`check_monitor_now` | Run a monitor's check immediately instead of waiting for its schedule
`delete_monitor` | Delete a monitor and the new videos it has found
`list_monitors` | List the monitors on the account and their limits
`get_new_videos` | Read the new videos the account's monitors have found
`get_credits` | Check the remaining credit balance

## Configuration

Clients that support OAuth can connect to the hosted server without an API key.
For ADK, send the API key as a Bearer token as shown above.

Each successful request uses credits, and failed requests are free. Use
`tool_filter` on `McpToolset` to limit which tools the agent can call, for
example to leave out the monitor tools:

```python
McpToolset(
    connection_params=StreamableHTTPConnectionParams(
        url="https://transcriptfetch.com/mcp",
        headers={"Authorization": f"Bearer {os.environ['TRANSCRIPTFETCH_API_KEY']}"},
    ),
    tool_filter=[
        "get_transcript",
        "search_videos",
        "search_channels",
        "list_channel_videos",
        "list_channel_playlists",
        "list_playlist_videos",
        "get_credits",
    ],
)
```

## Additional resources

- [TranscriptFetch MCP documentation](https://transcriptfetch.com/docs/mcp)
- [TranscriptFetch website](https://transcriptfetch.com)
- [TranscriptFetch API keys](https://transcriptfetch.com/app/keys)
- [ADK MCP tools documentation](/tools-custom/mcp-tools/)
