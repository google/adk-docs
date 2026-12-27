---
catalog_title: SparkRay
catalog_description: Generate images, video, audio, and text via one multimodal API
catalog_icon: /integrations/assets/sparkray.png
catalog_tags: ["mcp"]
---

# SparkRay MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [SparkRay MCP Server](https://github.com/sparkray-ai/sparkray-mcp) connects
your ADK agent to [SparkRay](https://sparkray.ai), a unified multimodal API for
image, video, audio, 3D, and text generation with direct USD pay-as-you-go
metering. Your agent can inspect the live model catalog, check exact input
schemas, request free USD quotes before spending, submit confirmed generation
tasks, and manage saved assets using natural language.

The hosted server runs at `https://mcp.sparkray.ai/mcp` over Streamable HTTP
with OAuth 2.1 or Bearer API key authentication. You can also run the server
locally over stdio with `npx`.

## Use cases

- **Multimodal asset generation**: Generate images, video clips, speech, sound
  effects, and 3D assets from an ADK agent using live model schemas across
  hundreds of models.
- **Cost-aware model selection**: List models by modality and compare free USD
  quotes across 2 to 8 candidate models before committing spend.
- **Guarded task execution**: Enforce explicit `maxCostUsd` spend ceilings and
  idempotency keys so headless agents never exceed an approved budget or double
  charge on retries.
- **Asset library and character workflows**: Save task outputs or public HTTPS
  media as reusable `sparkray://a/<id>` asset URIs and reference saved character
  image sets across multi-shot generations.

## Prerequisites

- For Python, install ADK with the MCP extra:
  `pip install "google-adk[mcp]"`
- For TypeScript, install ADK and the MCP SDK peer dependency:
  `npm install @google/adk @modelcontextprotocol/sdk`
- Create a SparkRay account and generate an API key (`sk-sr-...`) in the
  [SparkRay Console](https://sparkray.ai/console)
- For the local stdio server, install Node.js 22.13 or later

The hosted server requires either OAuth 2.1 authentication or a Bearer API key
in the `Authorization` header. Read-only tools (service status, documentation
search, catalog browsing, quotes, and balance reads) are free and do not spend
USD.

## Use with agent

=== "Python"

    === "Remote MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

        SPARKRAY_API_KEY = "YOUR_SPARKRAY_API_KEY"

        root_agent = Agent(
            model="gemini-flash-latest",
            name="sparkray_agent",
            instruction=(
                "Help users browse SparkRay multimodal models, check free USD quotes "
                "before spending, and run confirmed media generation tasks"
            ),
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://mcp.sparkray.ai/mcp",
                        headers={
                            "Authorization": f"Bearer {SPARKRAY_API_KEY}",
                        },
                    ),
                )
            ],
        )
        ```

    === "Local MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StdioConnectionParams
        from mcp import StdioServerParameters

        SPARKRAY_API_KEY = "YOUR_SPARKRAY_API_KEY"

        root_agent = Agent(
            model="gemini-flash-latest",
            name="sparkray_agent",
            instruction=(
                "Help users browse SparkRay multimodal models, check free USD quotes "
                "before spending, and run confirmed media generation tasks"
            ),
            tools=[
                McpToolset(
                    connection_params=StdioConnectionParams(
                        server_params=StdioServerParameters(
                            command="npx",
                            args=[
                                "--yes",
                                "--package=@sparkray/mcp",
                                "sparkray-mcp",
                            ],
                            env={
                                "SPARKRAY_API_KEY": SPARKRAY_API_KEY,
                            },
                        ),
                        timeout=30,
                    ),
                )
            ],
        )
        ```

=== "TypeScript"

    === "Remote MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const SPARKRAY_API_KEY = "YOUR_SPARKRAY_API_KEY";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "sparkray_agent",
            instruction:
                "Help users browse SparkRay multimodal models, check free USD quotes before spending, and run confirmed media generation tasks",
            tools: [
                new MCPToolset({
                    type: "StreamableHTTPConnectionParams",
                    url: "https://mcp.sparkray.ai/mcp",
                    transportOptions: {
                        requestInit: {
                            headers: {
                                Authorization: `Bearer ${SPARKRAY_API_KEY}`,
                            },
                        },
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

    === "Local MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const SPARKRAY_API_KEY = "YOUR_SPARKRAY_API_KEY";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "sparkray_agent",
            instruction:
                "Help users browse SparkRay multimodal models, check free USD quotes before spending, and run confirmed media generation tasks",
            tools: [
                new MCPToolset({
                    type: "StdioConnectionParams",
                    serverParams: {
                        command: "npx",
                        args: [
                            "--yes",
                            "--package=@sparkray/mcp",
                            "sparkray-mcp",
                        ],
                        env: {
                            SPARKRAY_API_KEY: SPARKRAY_API_KEY,
                        },
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

## Available tools

### Catalog, pricing, and status

Tool | Description
---- | -----------
`sparkray_service_status` | Check public health and readiness status (no key required)
`sparkray_docs_search` | Search the bundled SparkRay API documentation index
`sparkray_models_list` | List live models with pricing and optional input schemas
`sparkray_model_get` | Inspect one model's input schema and pricing details
`sparkray_task_quote` | Get a free USD quote (`amountUsd` and `worstCaseUsd`) for an exact request
`sparkray_quotes_compare` | Compare 2 to 8 exact USD quotes for the same input
`sparkray_balance_get` | Read available and held USD balance
`sparkray_usage_get` | Summarize calls and USD spend over a UTC date range

### Task execution and prompt enhancement

Tool | Description
---- | -----------
`sparkray_task_create` | Create a paid generation task after quoting and spend approval
`sparkray_task_retry` | Retry a finished task's request as a new guarded task
`sparkray_task_get` | Inspect task status, cost status, and output files
`sparkray_task_wait` | Poll a running task until completion (up to 300 seconds per call)
`sparkray_tasks_list` | List tasks created by the API key with cursor pagination
`sparkray_download_url_create` | Generate a fresh short-lived download URL for an output file
`sparkray_task_purge` | Permanently delete a finished task's inputs and outputs
`sparkray_prompt_enhance` | Rewrite a prompt with optional task type, approach, and look after confirmation

### Files, assets, and characters

Tool | Description
---- | -----------
`sparkray_file_import` | Import a public HTTPS media file or LoRA weights
`sparkray_upload_file` | Upload a local file and return a `sparkray://f/...` URI (local stdio server only)
`sparkray_assets_list` | List saved library assets with kind, source, and query filters
`sparkray_assets_usage_get` | Check asset library storage plan, usage, and limits
`sparkray_asset_save` | Save a task output, upload, or local file as a reusable `sparkray://a/...` asset
`sparkray_asset_rename` | Rename a saved asset
`sparkray_asset_delete` | Permanently delete a saved asset after confirmation
`sparkray_characters_list` | List saved characters (named reference image sets)
`sparkray_character_get` | Read one character and its ordered reference images

The hosted server exposes 24 tools and disables local disk reads
(`sparkray_upload_file` and local `path` arguments on `sparkray_asset_save`).
When using the hosted endpoint, pass public HTTPS URLs or saved asset URIs
(`sparkray://a/<id>`) instead.

## Configuration

The local stdio server reads these environment variables:

Variable | Description | Default
-------- | ----------- | -------
`SPARKRAY_API_KEY` | SparkRay API key (`sk-sr-...`). Required for all tools except status and docs search | Required
`SPARKRAY_API_BASE_URL` | Override the SparkRay API origin | `https://api.sparkray.ai`
`SPARKRAY_MCP_UPLOAD_ROOTS` | PATH-delimited directories that `sparkray_upload_file` may read | User home directory
`HTTPS_PROXY` | Forward API requests through an HTTP or HTTPS proxy | Unset

### Spend protection

Paid task creation fails closed. In clients that do not render interactive MCP
confirmations, `sparkray_task_create` and `sparkray_task_retry` refuse to send
a request unless `maxCostUsd` is supplied and covers the fresh quote's worst
case (`worstCaseUsd`). Each create call also supports an `idempotencyKey` so
timed-out requests can be safely replayed without duplicate billing.

## Additional resources

- [SparkRay Hosted MCP Documentation](https://sparkray.ai/docs/mcp)
- [SparkRay MCP Server Repository](https://github.com/sparkray-ai/sparkray-mcp)
- [SparkRay API Documentation](https://sparkray.ai/docs)
