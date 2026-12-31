---
catalog_title: Cleave Protocol
catalog_description: Plan swaps split across DEX pools and cross-chain swaps to sign
catalog_icon: /integrations/assets/cleave.png
catalog_tags: ["mcp"]
---

# Cleave Protocol MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [Cleave Protocol MCP server](https://cleave.fi/docs/agents/mcp) plans
token swaps that can be split across several DEX pools, on Ethereum, Arbitrum,
Base, BNB Chain, Polygon and Optimism, and cross-chain swaps between any two of
them. Your ADK agent gets a plan with the expected amount, the minimum and any
notices, plus the unsigned calls for the user's wallet to sign. The quoted
output includes swap and route fees; the wallet pays network gas separately.
The user's own wallet signs every
transaction, so the agent needs no private key, and the server needs no API
key.

## Use cases

- **Plan a swap**: Quote a token swap on one chain and return the unsigned
  calls, in signing order, for the user's wallet.
- **Plan a cross-chain swap**: Plan a transfer from one chain to another, with
  a swap on either side when needed, in one plan.
- **Find the right token**: Resolve a symbol or contract address to a token on
  a chain, and flag look-alike tokens before planning.
- **Track a sent swap**: Report whether a sent swap or cross-chain transfer is
  pending, in flight or delivered, and what arrived.

## Prerequisites

- A configured model provider. Follow the [Python quickstart](/get-started/python/)
  or the [TypeScript quickstart](/get-started/typescript/) to set up Gemini
  access for ADK. In Python, install ADK with the MCP extra:
  `pip install "google-adk[mcp]"`.
- No Cleave account or API key. The server is public and keyless.
- The address of the wallet that will sign. The agent plans for that wallet;
  it never needs a private key.

## Use with agent

=== "Python"

    === "Remote MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

        root_agent = Agent(
            model="gemini-flash-latest",
            name="cleave_agent",
            instruction=(
                "Help users plan token swaps and cross-chain swaps with Cleave Protocol. "
                "Ask for the wallet address that will sign. If a plan is blocked, stop and "
                "explain its notices. If it requires confirmation, ask the user first. "
                "Plan again once validUntil has passed. Before handing off the calls, show "
                "the signer, the recipient, the chains, any destination claim, the notices, "
                "the expected amount and the minimum. "
                "Never ask for a private key or a seed phrase."
            ),
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://api.cleave.fi/mcp",
                    ),
                )
            ],
        )
        ```

=== "TypeScript"

    === "Remote MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "cleave_agent",
            instruction:
                "Help users plan token swaps and cross-chain swaps with Cleave Protocol. " +
                "Ask for the wallet address that will sign. If a plan is blocked, stop and " +
                "explain its notices. If it requires confirmation, ask the user first. " +
                "Plan again once validUntil has passed. Before handing off the calls, show " +
                "the signer, the recipient, the chains, any destination claim, the notices, " +
                "the expected amount and the minimum. " +
                "Never ask for a private key or a seed phrase.",
            tools: [
                new MCPToolset({
                    type: "StreamableHTTPConnectionParams",
                    url: "https://api.cleave.fi/mcp",
                }),
            ],
        });

        export { rootAgent };
        ```

        !!! note

            When a server answers with an event stream, the TypeScript client
            may log `MCP transport error` lines that end in
            `This operation was aborted` as it closes the stream. The tool
            calls still complete.

Run the agent and ask, for example, "Plan a swap of 100 USDC to WETH on Base
for wallet 0x...". The plan is a quote: nothing moves until the user signs and
sends the returned calls from their own wallet.

## Available tools

Tool | Description
---- | -----------
`cleave_plan_swap` | Plans a swap on one chain, a cross-chain swap or a bridge, and returns the expected amount, the minimum, notices and unsigned calls in signing order
`cleave_track_swap` | Reports the state of a sent plan or gas order, and what arrived
`cleave_find_token` | Finds a token by symbol or contract address and flags look-alike tokens
`cleave_get_gas` | Offers native gas for USDC, then may submit the order the wallet signed

## Configuration

Settings go in the server URL. They apply to every tool call on that
connection, and the model cannot change them.

- **Pin a wallet**: Add the wallet to the path, for example
  `https://api.cleave.fi/mcp/0xYourWalletAddress`. Plans and gas orders are then
  made only for that wallet, and a plan to any other recipient comes back
  blocked.
- **Cap the value**: A plan worth more than `maxUsd` US dollars is blocked,
  for example `https://api.cleave.fi/mcp/0xYourWalletAddress?maxUsd=250`.
- **Listed tokens only**: With `listedOnly=1` (the default), a plan whose token
  to receive is not on Cleave's token list is blocked. With `listedOnly=0`, it
  is allowed.

To expose only some tools to the model, pass a tool filter. This example leaves
out the gas top-up tool:

=== "Python"

    ```python
    McpToolset(
        connection_params=StreamableHTTPConnectionParams(
            url="https://api.cleave.fi/mcp",
        ),
        tool_filter=["cleave_plan_swap", "cleave_track_swap", "cleave_find_token"],
    )
    ```

=== "TypeScript"

    ```typescript
    new MCPToolset(
        { type: "StreamableHTTPConnectionParams", url: "https://api.cleave.fi/mcp" },
        ["cleave_plan_swap", "cleave_track_swap", "cleave_find_token"],
    )
    ```

Requests are rate limited per caller; see
[Limits](https://cleave.fi/docs/agents/mcp#limits) in the server documentation.

## Additional resources

- [Cleave Protocol MCP server documentation](https://cleave.fi/docs/agents/mcp)
- [Cleave Protocol agent tools overview](https://cleave.fi/docs/agents)
- [Cleave Protocol on the MCP Registry](https://registry.modelcontextprotocol.io/v0/servers?search=fi.cleave/swap)
