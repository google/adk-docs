---
catalog_title: PopNow
catalog_description: Generate AI images, videos, music, and speech with USD cost quotes
catalog_icon: /integrations/assets/popnow.png
catalog_tags: ["mcp"]
---

# PopNow MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [PopNow Developer MCP Server](https://github.com/popnow-ai/popnow-api-mcp)
connects your ADK agent to [PopNow](https://popnow.ai/) for AI image, video,
music, and speech generation across models such as Nano Banana, GPT Image,
Flux, Kling, Seedance, Wan, Vidu, MiniMax, and Suno. Your agent can discover
models, request a USD price quote before spending, run named media tools or any
model by its API ID, and collect asynchronous task results.

Every paid tool returns an exact USD quote before it runs
(`needs_confirmation: true`, `cost_usd`, `available_usd`) and executes once the
agent confirms with `max_usd`; failed tasks are refunded automatically.

The hosted server runs at `https://api.popnow.ai/api/v1/mcp` over Streamable
HTTP. You can also run the local stdio bridge with `npx -y @popnow/mcp`.

## Use cases

- **Image generation and editing**: Generate images from text prompts or edit
  existing photos, remove backgrounds, erase objects, and upscale outputs.

- **Video production**: Turn prompts or still frames into short videos, extend
  clips, apply effects, and assemble finished videos with narration and music.

- **Music and voiceovers**: Generate songs, instrumentals, sound effects, and
  natural speech from scripts, or transcribe recorded audio to text.

- **Budget-controlled media workflows**: Inspect live model rates with
  `list_models`, verify balances with `check_balance`, and require explicit
  per-call USD caps (`max_usd`) before any paid job starts.

## Prerequisites

- For Python, install ADK with the MCP extra:
  `pip install "google-adk[mcp]"`
- For TypeScript, install ADK and the MCP SDK peer dependency:
  `npm install @google/adk @modelcontextprotocol/sdk`
- Create a [PopNow account](https://popnow.ai/api), generate an API key
  (`sk-popnow-...`) in the [PopNow API Console](https://popnow.ai/api/console/keys),
  and add funds to your USD API balance in
  [API Billing](https://popnow.ai/api/console/billing)
- For the local stdio bridge (`@popnow/mcp`), install Node.js 18 or later

## Use with agent

=== "Python"

    === "Local MCP Server"

        ```python
        import os

        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StdioConnectionParams
        from mcp import StdioServerParameters

        POPNOW_API_KEY = os.environ["POPNOW_API_KEY"]

        root_agent = Agent(
            model="gemini-flash-latest",
            name="popnow_agent",
            instruction=(
                "Help users generate and edit AI images, videos, music, and speech "
                "using PopNow. Always show the USD price quote before confirming a "
                "paid generation with max_usd."
            ),
            tools=[
                McpToolset(
                    connection_params=StdioConnectionParams(
                        server_params=StdioServerParameters(
                            command="npx",
                            args=["-y", "@popnow/mcp"],
                            env={
                                "POPNOW_API_KEY": POPNOW_API_KEY,
                            },
                        ),
                        timeout=60,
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
        from google.adk.tools.mcp_tool.mcp_session_manager import (
            StreamableHTTPConnectionParams,
        )

        POPNOW_API_KEY = os.environ["POPNOW_API_KEY"]

        root_agent = Agent(
            model="gemini-flash-latest",
            name="popnow_agent",
            instruction=(
                "Help users generate and edit AI images, videos, music, and speech "
                "using PopNow. Always show the USD price quote before confirming a "
                "paid generation with max_usd."
            ),
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://api.popnow.ai/api/v1/mcp",
                        headers={
                            "Authorization": f"Bearer {POPNOW_API_KEY}",
                        },
                        timeout=60,
                    ),
                )
            ],
        )
        ```

=== "TypeScript"

    === "Local MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const POPNOW_API_KEY = process.env.POPNOW_API_KEY ?? "";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "popnow_agent",
            instruction:
                "Help users generate and edit AI images, videos, music, and speech using PopNow. Always show the USD price quote before confirming a paid generation with max_usd.",
            tools: [
                new MCPToolset({
                    type: "StdioConnectionParams",
                    serverParams: {
                        command: "npx",
                        args: ["-y", "@popnow/mcp"],
                        env: {
                            POPNOW_API_KEY: POPNOW_API_KEY,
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

        const POPNOW_API_KEY = process.env.POPNOW_API_KEY ?? "";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "popnow_agent",
            instruction:
                "Help users generate and edit AI images, videos, music, and speech using PopNow. Always show the USD price quote before confirming a paid generation with max_usd.",
            tools: [
                new MCPToolset({
                    type: "StreamableHTTPConnectionParams",
                    url: "https://api.popnow.ai/api/v1/mcp",
                    transportOptions: {
                        requestInit: {
                            headers: {
                                Authorization: `Bearer ${POPNOW_API_KEY}`,
                            },
                        },
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

## Available tools

### Image generation and editing

Tool | Description
---- | -----------
`create_image` | Generate an image from a text prompt
`edit_image` | Edit an existing photo with natural-language instructions
`remove_background` | Cut out the subject as a transparent PNG
`upscale` | Upscale and sharpen an image or video
`erase_object` | Remove an object or person from an image and fill the area
`expand_image` | Extend an image beyond its original borders
`split_layers` | Separate an image into transparent PNG layers

### Video generation and composition

Tool | Description
---- | -----------
`create_video` | Generate a video from a text prompt or animate a still image
`apply_effect` | Apply a preset video or photo effect
`extend_video` | Continue a video beyond its final frame
`edit_video` | Edit a video with instructions while preserving motion
`copy_motion` | Animate a character image using motion from a reference video
`create_video_from_references` | Generate a video preserving subjects from reference images
`compose_video` | Assemble earlier results into a finished MP4 with audio, captions, and a title (free)

### Music and speech

Tool | Description
---- | -----------
`create_music` | Generate an original song or instrumental track
`create_speech` | Convert text to speech across multiple voices and languages
`create_sound_effects` | Generate sound effects and ambience from a prompt
`add_sound` | Generate matching audio for a silent video
`transcribe_audio` | Transcribe recorded speech to text

### Discovery, tasks, and balance

Tool | Description
---- | -----------
`list_models` | List image, video, and audio models with exact API IDs, USD rates, and input schemas (free)
`check_balance` | Check available USD API balance and funds held for running tasks (free)
`create_task` | Run any PopNow model by its exact API ID with model-specific `input` parameters
`get_task` | Poll an asynchronous task by `job_id` and collect its output URLs (free)
`list_tasks` | List recent tasks created with the current API key (free)
`install_skill` | Fetch a PopNow agent skill playbook and installation instructions (free)

## Resources

- [PopNow Developer MCP Documentation](https://popnow.ai/docs/mcp)
- [PopNow API Quickstart](https://popnow.ai/docs/quickstart)
- [PopNow Developer MCP GitHub Repository](https://github.com/popnow-ai/popnow-api-mcp)
- [`@popnow/mcp` on npm](https://www.npmjs.com/package/@popnow/mcp)
