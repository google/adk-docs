---
catalog_title: Clousd
catalog_description: Give your agent cloud Android phones to run tasks and use apps
catalog_icon: /integrations/assets/clousd.png
catalog_tags: ["mcp"]
---

# Clousd MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [Clousd MCP Server](https://github.com/Clousd-Android/clousd-sdk/tree/main/mcp)
connects your ADK agent to [Clousd](https://clousd.com/), a service that runs
Android phones in the cloud. Each phone is a full Android system on the Android
version you pick (12 to 17), with its own network exit, and keeps its apps and
data between sessions. This integration lets your agent give a phone a task in
plain words, or drive the screen step by step with screenshots, taps, swipes
and typing.

## Use cases

- **Delegate a task to a phone**: Give one phone, or up to 32 phones at once, a
  goal in plain words. Clousd's phone agent works the screen and returns the
  answer, a replay of every step and, if you ask for it, JSON in your schema.

- **Drive the screen step by step**: Take a screenshot with a number on every
  element, then tap, long press, swipe, scroll, type, press keys, or open apps
  and links, and check the result after each step.

- **Test Android apps**: Upload your own APK, install it on running phones, and
  let the agent walk through the app and report what it sees.

- **Manage phones**: List phones, start, stop, restart or reset a phone to a
  fresh state, and check the plan and the money left on the account.

- **Use saved logins without exposing them**: Pass a saved login to a task and
  it is typed on the phone without your agent or the model seeing the values.

## Prerequisites

- Create a [Clousd account](https://clousd.com/signup/)
- Create an API key in the Clousd dashboard under **Settings > Connections > API
  keys**. A `read` key can only look; a `read & write` key can act and run
  tasks.
- For the local MCP server, install the
  [clousd-mcp](https://pypi.org/project/clousd-mcp/) package (Python 3.10 or
  later):

    ```bash
    pip install clousd-mcp
    ```

## Use with agent

=== "Python"

    === "Local MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StdioConnectionParams
        from mcp import StdioServerParameters

        CLOUSD_API_KEY = "YOUR_CLOUSD_API_KEY"

        root_agent = Agent(
            model="gemini-flash-latest",
            name="clousd_agent",
            instruction="Help users run tasks and use apps on their Clousd Android phones",
            tools=[
                McpToolset(
                    connection_params=StdioConnectionParams(
                        server_params=StdioServerParameters(
                            command="clousd-mcp",
                            env={
                                "CLOUSD_API_KEY": CLOUSD_API_KEY,
                            }
                        ),
                        # The run tool can wait up to 50 seconds for a result
                        timeout=90,
                    ),
                )
            ],
        )
        ```

    === "Remote MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

        CLOUSD_API_KEY = "YOUR_CLOUSD_API_KEY"

        root_agent = Agent(
            model="gemini-flash-latest",
            name="clousd_agent",
            instruction="Help users run tasks and use apps on their Clousd Android phones",
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://api.clousd.com/mcp",
                        headers={
                            "Authorization": f"Bearer {CLOUSD_API_KEY}",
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

        const CLOUSD_API_KEY = "YOUR_CLOUSD_API_KEY";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "clousd_agent",
            instruction: "Help users run tasks and use apps on their Clousd Android phones",
            tools: [
                new MCPToolset({
                    type: "StdioConnectionParams",
                    serverParams: {
                        command: "clousd-mcp",
                        env: {
                            CLOUSD_API_KEY: CLOUSD_API_KEY,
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

        const CLOUSD_API_KEY = "YOUR_CLOUSD_API_KEY";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "clousd_agent",
            instruction: "Help users run tasks and use apps on their Clousd Android phones",
            tools: [
                new MCPToolset({
                    type: "StreamableHTTPConnectionParams",
                    url: "https://api.clousd.com/mcp",
                    transportOptions: {
                        requestInit: {
                            headers: {
                                Authorization: `Bearer ${CLOUSD_API_KEY}`,
                            },
                        },
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

## Available tools

### Tasks

Tool | Description
---- | -----------
`run` | Give one or many phones a task in plain words; returns the status, the answer or what the run waits on, and a replay link
`run_status` | Follow a run (status, last steps, per-phone results), list recent runs, cancel a run, or send a message to the running agent
`answer` | Reply to a run that asks a question or asks permission for a step
`schedules` | List, add, pause, or delete tasks that run at a set time on chosen days
`credentials` | List saved logins (package, name, and which fields are set, never the values) to pass to `run`

### Screen

Tool | Description
---- | -----------
`observe` | Get a fresh screenshot with a number on every element, the app in front, and the elements as text
`act` | Tap an element or a point, long press, swipe, scroll, type, press keys, open apps, links and settings pages; read notifications, clipboard, app info, and crashes

### Phones and account

Tool | Description
---- | -----------
`devices` | List phones; start, stop, restart, reset to a fresh state, rename, delete, or restore from Trash
`apps` | List, upload, install, or delete your own APKs on running phones
`library` | List your files on Clousd, upload a local file, or send files to phones
`account` | Get the plan, phones, money left, and account warnings

## Configuration

The local Clousd MCP server can be configured using environment variables:

Variable | Description | Default
-------- | ----------- | -------
`CLOUSD_API_KEY` | Your Clousd API key | Required (stdio mode)
`CLOUSD_SHOT_WIDTH` | Screenshot width for `observe`, from 240 to 1080 | `540`

For the remote server, pass the API key in the `Authorization: Bearer` header.
The server refuses a key passed in the URL.

## Additional resources

- [Clousd MCP Server on GitHub](https://github.com/Clousd-Android/clousd-sdk/tree/main/mcp)
- [clousd-mcp on PyPI](https://pypi.org/project/clousd-mcp/)
- [Clousd MCP documentation](https://clousd.com/docs/mcp/)
- [Clousd API reference](https://clousd.com/docs/reference/)
