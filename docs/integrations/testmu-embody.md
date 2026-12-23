---
catalog_title: TestMu Embody
catalog_description: Lease real phones, Macs, and Linux desktops for your agent
catalog_icon: /integrations/assets/testmu-embody.png
catalog_tags: ["mcp", "code"]
---

# TestMu Embody MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [TestMu Embody MCP server](https://github.com/LambdaTest/embody) gives your
ADK agent a machine of its own: a macOS VM with Xcode, an iOS Simulator, a
Linux desktop, an Android emulator, a real Android phone, or a real iPhone. The
agent leases a machine, looks at the screen, taps and types, installs a build,
runs shell commands on the desktops, reads the device log, and releases the
machine when the work is done. Each machine is wiped before the next lease.

The hosted server runs at `https://embody-mcp.lambdatest.com/mcp` over
streamable HTTP. Sign-in is OAuth in the browser on a developer machine, or
HTTP Basic auth from environment variables for CI and headless agents.

## Use cases

- **Check a build on real hardware**: Install an APK or an iOS build on a real
  phone, walk the screen that changed, and read logcat or the iOS syslog while
  the app runs.

- **Mobile work without a device lab**: Boot an Android emulator or the iOS
  Simulator, tap through a flow, and keep a screen recording of what happened.

- **Tasks that need macOS**: Build with Xcode, open Safari on a Mac, or run a
  command that only exists on macOS, without keeping a Mac of your own.

- **Reproduce a bug on the reported device**: Lease the model and OS version
  from the report, repeat the steps, and hand back the screenshot, the
  recording, and the log.

## Prerequisites

- For Python, install ADK with the MCP extra: `pip install "google-adk[mcp]"`
- For TypeScript, install ADK and the MCP SDK peer dependency:
  `npm install @google/adk @modelcontextprotocol/sdk`
- A [TestMu AI account](https://www.testmuai.com/register/). The free plan
  includes TestMu Embody credits.
- For CI and headless agents, the account's `LT_USERNAME` and `LT_ACCESS_KEY`
  from the [TestMu AI profile page](https://accounts.lambdatest.com/detail/profile)
- Node.js for the local option, which runs
  [mcp-remote](https://www.npmjs.com/package/mcp-remote) with `npx`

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
            name="embody_agent",
            instruction="Help users run and check apps on leased phones, Macs and Linux desktops",
            tools=[
                McpToolset(
                    connection_params=StdioConnectionParams(
                        server_params=StdioServerParameters(
                            command="npx",
                            args=[
                                "-y",
                                "mcp-remote@latest",
                                "https://embody-mcp.lambdatest.com/mcp",
                            ],
                        ),
                        timeout=60,
                    ),
                )
            ],
        )
        ```

        !!! note

            The first run opens a browser window to sign in to TestMu AI over
            OAuth. Approve the request to let the agent lease machines on your
            account.

    === "Remote MCP Server"

        ```python
        import base64
        import os

        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

        basic = base64.b64encode(
            f"{os.environ['LT_USERNAME']}:{os.environ['LT_ACCESS_KEY']}".encode()
        ).decode()

        root_agent = Agent(
            model="gemini-flash-latest",
            name="embody_agent",
            instruction="Help users run and check apps on leased phones, Macs and Linux desktops",
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://embody-mcp.lambdatest.com/mcp",
                        headers={"Authorization": f"Basic {basic}"},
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
            name: "embody_agent",
            instruction: "Help users run and check apps on leased phones, Macs and Linux desktops",
            tools: [
                new MCPToolset({
                    type: "StdioConnectionParams",
                    serverParams: {
                        command: "npx",
                        args: [
                            "-y",
                            "mcp-remote@latest",
                            "https://embody-mcp.lambdatest.com/mcp",
                        ],
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

    === "Remote MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const basic = Buffer.from(
            `${process.env.LT_USERNAME}:${process.env.LT_ACCESS_KEY}`,
        ).toString("base64");

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "embody_agent",
            instruction: "Help users run and check apps on leased phones, Macs and Linux desktops",
            tools: [
                new MCPToolset({
                    type: "StreamableHTTPConnectionParams",
                    url: "https://embody-mcp.lambdatest.com/mcp",
                    transportOptions: {
                        requestInit: {
                            headers: {
                                Authorization: `Basic ${basic}`,
                            },
                        },
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

## Available tools

### Machines

Tool | Description
---- | -----------
`lease_create` | Lease a macOS VM, an iOS Simulator, a Linux desktop, an Android emulator, a real Android phone, or a real iPhone
`lease_get` | Read a lease's state and time left, or list active leases and the templates the account can use
`lease_extend` | Push the expiry out and restart the idle clock on a ready lease
`lease_release` | End the lease now, after which the machine is wiped or replaced
`lease_metrics` | Report CPU, memory, and network use for the lease
`dashboard` | Return the lease's dashboard page, where a person can watch the screen live

### See and act

Tool | Description
---- | -----------
`look` | Take a screenshot and, where the machine has one, return a numbered UI tree
`act` | Run up to 20 steps in order: tap, type, swipe, scroll, click, key presses, and app launches
`wait_for` | Wait for text to appear or disappear, or for the screen to stop changing
`record` | Start and stop a screen recording, and return the video link
`device_control` | Press home, back, or volume, open a URL on the iOS Simulator, and rotate the screen
`simulator` | List, boot, install on, and launch apps in the iOS Simulator inside a macOS lease
`browser_endpoint` | Return the CDP endpoint of a cloud Chrome for Playwright or Puppeteer, with no lease

### Apps and files

Tool | Description
---- | -----------
`app_upload` | Put a build on the lease from an HTTPS URL and install it
`app_control` | Install, launch, stop, reset, or uninstall an app on the machine
`exec` | Run a command on a macOS VM, a Linux desktop, or the Android emulator
`file_transfer` | Push, pull, and list files on the machine

### Logs and help

Tool | Description
---- | -----------
`device_logs` | Read logcat or the iOS syslog, during the lease and after it ends
`logs` | Read what agents did on the lease, one entry per call
`guide` | Read the server's own how-to pages, from choosing a machine to error codes
`report_issue` | Build a prefilled bug report or feature request for the public repository

### Account

Tool | Description
---- | -----------
`credits_balance` | Report how many credits the signed-in account has left
`buy_credits` | Buy credits for the signed-in account
`plan_status` | Report the account's plan, its status, and the next charge
`subscribe_plan` | Subscribe the account to a plan
`cancel_plan` | End the account's plan at the close of the paid period
`set_billing_details` | Add billing details when the account has none

## Configuration

Set these environment variables for the remote option. Build the header in the
environment from secrets rather than writing it into a file.

Variable | Description
-------- | -----------
`LT_USERNAME` | The TestMu AI account username
`LT_ACCESS_KEY` | The account's access key

A lease runs 30 minutes by default and up to 6 hours depending on the plan, and
it ends after 10 idle minutes. Pass `ttl_seconds` to `lease_create` for a
shorter or longer lease within that limit.

## Additional resources

- [TestMu Embody documentation](https://www.testmuai.com/support/docs/embody-overview/)
- [TestMu Embody repository](https://github.com/LambdaTest/embody)
- [Sign-in and CI guide](https://github.com/LambdaTest/embody/blob/main/docs/sign-in.md)
- [TestMu Embody on npm](https://www.npmjs.com/package/@testmuai/embody)
