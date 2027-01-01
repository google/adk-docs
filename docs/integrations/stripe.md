---
catalog_title: Stripe
catalog_description: Manage payments, customers, subscriptions, and invoices
catalog_icon: /integrations/assets/stripe.png
catalog_tags: ["mcp"]
---

# Stripe MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [Stripe MCP Server](https://docs.stripe.com/mcp) connects your ADK agent to
the [Stripe](https://stripe.com/) ecosystem. Your agent can use Stripe's API to
manage payments, customers, subscriptions, invoices, and other account
resources.

## Use cases

- **Automate payment operations**: Create payment links, process refunds, and
  list payment intents through conversational commands.

- **Streamline invoicing**: Generate and finalize invoices, add line items, and
  track outstanding payments without leaving your development environment.

- **Access business insights**: Query account balances, list products and
  prices, and search across Stripe resources.

## Prerequisites

- Create a [Stripe account](https://dashboard.stripe.com/register).
- Create an [Agent API key](https://docs.stripe.com/keys#api-keys-for-autonomous-agents) in the
  Stripe Dashboard. Grant only the permissions your agent needs and store the
  key in an environment variable named `STRIPE_AGENT_API_KEY`.

!!! warning "Stripe MCP authentication"
    Starting January 11, 2027, Stripe MCP will reject full-access secret keys
    and restricted API keys that were not created as Agent API keys. Requests
    using those keys receive a `401` response. The examples below use an Agent
    API key with the hosted Stripe MCP server. Stripe also supports OAuth for
    interactive clients; see the [Stripe MCP setup guide](https://docs.stripe.com/mcp)
    for details.

## Use with agent

=== "Python"

    ```python
    import os

    from google.adk.agents import Agent
    from google.adk.tools.mcp_tool import McpToolset
    from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

    STRIPE_AGENT_API_KEY = os.environ["STRIPE_AGENT_API_KEY"]

    root_agent = Agent(
        model="gemini-flash-latest",
        name="stripe_agent",
        instruction="Help users manage their Stripe account",
        tools=[
            McpToolset(
                connection_params=StreamableHTTPConnectionParams(
                    url="https://mcp.stripe.com",
                    headers={
                        "Authorization": f"Bearer {STRIPE_AGENT_API_KEY}",
                    },
                ),
            )
        ],
    )
    ```

=== "TypeScript"

    ```typescript
    import { LlmAgent, MCPToolset } from "@google/adk";

    const stripeAgentApiKey = process.env.STRIPE_AGENT_API_KEY;
    if (!stripeAgentApiKey) {
        throw new Error("Set STRIPE_AGENT_API_KEY before starting the agent.");
    }

    const rootAgent = new LlmAgent({
        model: "gemini-flash-latest",
        name: "stripe_agent",
        instruction: "Help users manage their Stripe account",
        tools: [
            new MCPToolset({
                type: "StreamableHTTPConnectionParams",
                url: "https://mcp.stripe.com",
                transportOptions: {
                    requestInit: {
                        headers: {
                            Authorization: `Bearer ${stripeAgentApiKey}`,
                        },
                    },
                },
            }),
        ],
    });

    export { rootAgent };
    ```

!!! tip "Best practices"
    Enable your MCP client's tool-approval setting so you can review actions
    before they run. Be especially careful when using the Stripe MCP server
    alongside other MCP servers to reduce prompt-injection risk.

## Available tools

Tool | Description
---- | -----------
`stripe_api_search` | Search for Stripe API methods by keyword.
`stripe_api_details` | Get parameter details for a Stripe API method.
`stripe_api_read` | Read data using a supported Stripe API GET method.
`stripe_api_write` | Write data using a supported Stripe API POST, PATCH, PUT, or DELETE method.
`get_stripe_account_info` | Retrieve Stripe account information.
`search_stripe_documentation` | Search Stripe's documentation.
`stripe_implementation_planner` | Get guidance for planning a Stripe integration.
`send_stripe_feedback` | Send feedback about Stripe products.

The hosted server also exposes product-specific tools. See the
[Stripe MCP documentation](https://docs.stripe.com/mcp) for the current list.

## Additional resources

- [Stripe MCP Server Documentation](https://docs.stripe.com/mcp)
- [Stripe Agent API keys](https://docs.stripe.com/keys#api-keys-for-autonomous-agents)
- [Build on Stripe with LLMs](https://docs.stripe.com/building-with-llms)
- [Add Stripe to your agentic workflows](https://docs.stripe.com/agents)
