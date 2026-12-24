---
catalog_title: Paymos
catalog_description: Manage crypto invoices, payment channels, and webhooks
catalog_icon: /integrations/assets/paymos.png
catalog_tags: ["mcp"]
---

# Paymos MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [Paymos MCP server](https://github.com/Paymos-labs/mcp) connects your ADK
agent to [Paymos](https://paymos.io/), a custodial crypto payment processor
supporting four stablecoins (`USDT`, `USDC`, `USD1`, `DAI`) and gold-backed
`XAUT` across 13 deposit networks and 11 withdrawal networks, plus 45 fiat
invoicing currencies.

Your agent can run the `@paymos/mcp` server locally over stdio in two modes:
a key-based **Sandbox mode** (15 tools that strictly reject live and payout
keys) or **Connect mode** (3 zero-network offline tools, 30 compiled
`paymos://docs/*` resources, and optional OAuth 2.1 PKCE access to 187 merchant
workspace and Sandbox tools).

## Use cases

- **Test payment flows in Sandbox**: Create invoices, inspect statuses, and
  simulate `paid`, `paid_late`, `overpaid`, `underpay`, and `cancel` scenarios
  without real cryptocurrency.

- **Manage Payment Channels**: Create per-customer deposit channels, simulate
  `confirming`, `reorged`, and `confirmed` deposits, and poll cursor-based
  confirmed deposit feeds.

- **Verify webhooks offline**: Validate `X-Webhook-Signature` headers against
  raw request payloads locally using HMAC-SHA256, including dual-`v1` secret
  rotation windows.

- **Guide integration architecture**: Recommend the right Paymos integration
  path (hosted checkout, payment channels, low-code widget, POS terminal, or
  official CMS plugins) and read built-in documentation resources offline.

## Prerequisites

- A working [ADK installation](/get-started/installation/)
- Node.js 22.12 or later (for `npx -y @paymos/mcp`)
- For Sandbox API calls: a [Paymos](https://paymos.io/) account with a Sandbox
  Payment API key pair (`pk_test_...` and `sk_test_...`) from the Merchant
  Dashboard (Developer -> API Keys)

## Use with agent

=== "Python"

    === "Local Sandbox (API Keys)"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StdioConnectionParams
        from mcp import StdioServerParameters

        PAYMOS_API_KEY_ID = "pk_test_YOUR_KEY_ID"
        PAYMOS_API_SECRET = "sk_test_YOUR_API_SECRET"

        root_agent = Agent(
            model="gemini-flash-latest",
            name="paymos_sandbox_agent",
            instruction=(
                "You are a Paymos payment integration assistant. Use the Paymos "
                "Sandbox tools to create and inspect test invoices, simulate "
                "payment outcomes, manage payment channels, and verify webhook "
                "signatures."
            ),
            tools=[
                McpToolset(
                    connection_params=StdioConnectionParams(
                        server_params=StdioServerParameters(
                            command="npx",
                            args=["-y", "@paymos/mcp"],
                            env={
                                "PAYMOS_API_KEY_ID": PAYMOS_API_KEY_ID,
                                "PAYMOS_API_SECRET": PAYMOS_API_SECRET,
                            },
                        ),
                        timeout=30,
                    ),
                )
            ],
        )
        ```

    === "Local OAuth Bridge (Connect Mode)"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StdioConnectionParams
        from mcp import StdioServerParameters

        root_agent = Agent(
            model="gemini-flash-latest",
            name="paymos_connect_agent",
            instruction=(
                "You are a Paymos merchant assistant. Help developers choose "
                "integration patterns, verify webhook signatures offline, and "
                "operate merchant workspace and Sandbox resources."
            ),
            tools=[
                McpToolset(
                    connection_params=StdioConnectionParams(
                        server_params=StdioServerParameters(
                            command="npx",
                            args=["-y", "@paymos/mcp", "connect"],
                        ),
                        timeout=30,
                    ),
                )
            ],
        )
        ```

=== "TypeScript"

    === "Local Sandbox (API Keys)"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const PAYMOS_API_KEY_ID = "pk_test_YOUR_KEY_ID";
        const PAYMOS_API_SECRET = "sk_test_YOUR_API_SECRET";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "paymos_sandbox_agent",
            instruction:
                "You are a Paymos payment integration assistant. Use the Paymos " +
                "Sandbox tools to create and inspect test invoices, simulate " +
                "payment outcomes, manage payment channels, and verify webhook " +
                "signatures.",
            tools: [
                new MCPToolset({
                    type: "StdioConnectionParams",
                    serverParams: {
                        command: "npx",
                        args: ["-y", "@paymos/mcp"],
                        env: {
                            PAYMOS_API_KEY_ID: PAYMOS_API_KEY_ID,
                            PAYMOS_API_SECRET: PAYMOS_API_SECRET,
                        },
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

    === "Local OAuth Bridge (Connect Mode)"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "paymos_connect_agent",
            instruction:
                "You are a Paymos merchant assistant. Help developers choose " +
                "integration patterns, verify webhook signatures offline, and " +
                "operate merchant workspace and Sandbox resources.",
            tools: [
                new MCPToolset({
                    type: "StdioConnectionParams",
                    serverParams: {
                        command: "npx",
                        args: ["-y", "@paymos/mcp", "connect"],
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

!!! note

    **Sandbox safety**: Local Sandbox mode rejects live (`pk_live_*`,
    `sk_live_*`) and payout (`rk_*`) API keys at startup and on every tool call.
    You can also point `PAYMOS_CREDENTIALS_FILE` to a local `0600` JSON file
    instead of passing key environment variables directly.

## Available tools

### Local Sandbox tools

Tool | Description
---- | -----------
`recommend_payment_integration` | Recommend invoices, payment channels, widget, POS terminal, or official CMS plugins
`verify_webhook_signature` | Verify `X-Webhook-Signature` locally against a raw webhook payload (supports dual-`v1` rotation)
`create_invoice` | Create an idempotent Sandbox invoice and return its hosted `payment_url`
`get_invoice` | Fetch the current status and payment details of a Sandbox invoice
`list_invoices` | List one cursor page of Sandbox invoices with optional filters
`cancel_invoice` | Cancel an unpaid Sandbox invoice with a reason
`simulate_invoice_payment` | Simulate `paid`, `paid_late`, `overpaid`, `underpay`, or `cancel` invoice events
`create_payment_channel` | Create an idempotent Sandbox payment channel for recurring deposits
`get_payment_channel` | Inspect a payment channel status and its deposit addresses
`list_payment_channels` | List one cursor page of Sandbox payment channels
`block_payment_channel` | Set a Sandbox payment channel status to blocked
`unblock_payment_channel` | Clear a Sandbox payment channel blocked status
`simulate_payment_channel_deposit` | Simulate `confirming`, `reorged`, or `confirmed` channel deposit events
`get_payment_channel_deposit` | Fetch a Sandbox payment channel deposit at any stage
`list_payment_channel_deposits` | Poll confirmed Sandbox deposits oldest-first using a 24-hour `next_cursor`

### Connect mode offline and workspace tools

In `connect` mode (`npx -y @paymos/mcp connect`), the server exposes
`paymos_auth_status`, `recommend_payment_integration`, and
`verify_webhook_signature` offline along with 30 compiled `paymos://docs/*`
documentation resources. When signed in via OAuth 2.1 PKCE, it also exposes 187
merchant workspace and Sandbox tools (`get_connection_status`, `merchant_*`,
and `playground_*`).

## Additional resources

- [Paymos MCP and AI Agents Guide](https://paymos.io/docs/mcp)
- [Paymos MCP Server Repository](https://github.com/Paymos-labs/mcp)
- [Paymos Server SDKs Documentation](https://paymos.io/docs/server-sdks)
- [Paymos Webhooks Documentation](https://paymos.io/docs/webhooks)
- [Paymos Sandbox Testing Guide](https://paymos.io/docs/testing)
