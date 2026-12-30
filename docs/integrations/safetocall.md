---
catalog_title: SafeToCall
catalog_description: Check an EVM token or contract for risk before a swap or approval
catalog_icon: /integrations/assets/safetocall.png
catalog_tags: ["mcp"]
---

# SafeToCall MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [SafeToCall MCP server](https://github.com/AvrahamAdvisory/safetocall-mcp) gives your
ADK agent a read-only risk check for an EVM token or contract, to run before the agent
swaps, approves a token spender or deposits. For tokens it reports simulated buy and sell
results (honeypot, taxes) and owner powers. For any contract it reports recent proxy
upgrades, queued timelock changes with the time they can execute, and who can change the
contract. The check sends no transaction.

The server is hosted at `https://safetocall.xyz/mcp` over streamable HTTP, so no local
install and no API key are required for the free, rate-limited endpoint.

## Use cases

- **Check before a swap**: Have the agent check the token it is about to buy and stop when
  the verdict is `stop`.

- **Check before an approval or deposit**: Check the spender or vault contract for a recent
  upgrade, a queued timelock change, or a single key that can change it.

- **Audit trail**: Keep the verdict, the reason and the `not_checked` list with each
  transaction the agent proposes.

## Prerequisites

- A working [ADK installation](/get-started/installation/)
- No account or API key for the free endpoint (10 checks per minute and 30 per day per IP).
  Higher volume and signed answers are described at
  [safetocall.xyz/docs](https://safetocall.xyz/docs).

## Use with agent

=== "Python"

    ```python
    from google.adk.agents import Agent
    from google.adk.tools.mcp_tool import McpToolset
    from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

    root_agent = Agent(
        model="gemini-flash-latest",
        name="pre_trade_checker",
        instruction=(
            "Before you propose a swap, token approval or deposit, call "
            "check_contract_before_send with the chain id and the 0x address of the "
            "token or contract. Report the verdict, the reason and the not_checked list. "
            "Do not propose the transaction when the verdict is stop. no_flags_found "
            "means no listed check raised a warning; it is not an audit."
        ),
        tools=[
            McpToolset(
                connection_params=StreamableHTTPConnectionParams(
                    url="https://safetocall.xyz/mcp",
                    timeout=30,
                ),
            )
        ],
    )
    ```

=== "TypeScript"

    ```typescript
    import { LlmAgent, MCPToolset } from "@google/adk";

    const rootAgent = new LlmAgent({
        model: "gemini-flash-latest",
        name: "pre_trade_checker",
        instruction:
            "Before you propose a swap, token approval or deposit, call " +
            "check_contract_before_send with the chain id and the 0x address of the " +
            "token or contract. Report the verdict, the reason and the not_checked list. " +
            "Do not propose the transaction when the verdict is stop. no_flags_found " +
            "means no listed check raised a warning; it is not an audit.",
        tools: [
            new MCPToolset({
                type: "StreamableHTTPConnectionParams",
                url: "https://safetocall.xyz/mcp",
            }),
        ],
    });

    export { rootAgent };
    ```

## Available tools

Tool | Description
---- | -----------
`check_contract_before_send` | Read-only risk check of one EVM token or contract (chain id and address). Returns a verdict (`no_flags_found`, `caution` or `stop`), a reason and the list of checks that were not run.

## Additional resources

- [SafeToCall documentation](https://safetocall.xyz/docs)
- [SafeToCall MCP server repository](https://github.com/AvrahamAdvisory/safetocall-mcp)
- [Accuracy and proof pages](https://safetocall.xyz/accuracy)
