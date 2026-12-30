---
catalog_title: BlindPay
catalog_description: Quote and track stablecoin payouts to bank accounts
catalog_icon: /integrations/assets/blindpay.png
catalog_tags: ["mcp"]
---

# BlindPay MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

The [BlindPay MCP Server](https://github.com/blindpaylabs/blindpay-mcp) connects
your ADK agent to [BlindPay](https://blindpay.com), a stablecoin API for global
payments. This integration gives your agent the ability to look up customers,
bank accounts, wallets, payouts and payins using natural language, and to create
quotes and payments when you allow it.

## Use cases

- **Answer payment questions**: Find a payout or payin and explain its status,
  amount and fees without opening the dashboard.

- **Prepare a payout**: List the payment rails for a country, get the fields that
  a bank account needs, and price a payout from USDC or USDT to local currency.

- **Test a payment flow**: Create quotes, payouts and payins on a development
  instance, where settlement is simulated and no real money moves.

## Prerequisites

- Create a [BlindPay account](https://app.blindpay.com) and a development
  instance
- Create an [API key](https://blindpay.com/docs/learn/api-keys) and copy the
  instance ID
- Install [Node.js](https://nodejs.org/) to run the local MCP server

## Use with agent

=== "Python"

    === "Local MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StdioConnectionParams
        from mcp import StdioServerParameters

        BLINDPAY_API_KEY = "YOUR_BLINDPAY_API_KEY"
        BLINDPAY_INSTANCE_ID = "YOUR_BLINDPAY_INSTANCE_ID"

        root_agent = Agent(
            model="gemini-flash-latest",
            name="blindpay_agent",
            instruction="Help users check their BlindPay payments",
            tools=[
                McpToolset(
                    connection_params=StdioConnectionParams(
                        server_params=StdioServerParameters(
                            command="npx",
                            args=["-y", "@blindpay/mcp"],
                            env={
                                "BLINDPAY_API_KEY": BLINDPAY_API_KEY,
                                "BLINDPAY_INSTANCE_ID": BLINDPAY_INSTANCE_ID,
                                # Remove this line to let the agent create payments
                                "BLINDPAY_MCP_PROFILE": "readonly",
                            },
                        ),
                        timeout=60,
                    ),
                )
            ],
        )
        ```

!!! warning

    Without the `readonly` profile, the agent can create payouts. On a production
    instance, payouts move real money. Use a development instance to test, and
    ask the user to confirm before the agent calls a tool that creates a payment.

## Available tools

These are the most used tools. The server lists every operation of the
[BlindPay API](https://blindpay.com/docs).

### Read tools

Tool | Description
---- | -----------
`GetV1InstancesById` | Get the instance, including whether it is development or production
`GetV1InstancesCustomers` | List customers
`GetV1InstancesCustomersBankAccounts` | List the bank accounts of a customer
`GetV1InstancesCustomersWalletsBalance` | Get the stablecoin balance of a wallet
`GetV1InstancesPayouts` | List payouts
`GetV1InstancesPayoutsById` | Get a payout and its status
`GetV1InstancesPayins` | List payins
`GetV1AvailableRails` | List the supported payment rails
`GetV1AvailableBankDetails` | Get the fields that a bank account needs for a rail

### Write tools

Tool | Description
---- | -----------
`PostV1InstancesQuotes` | Price a payout to a bank account
`PostV1InstancesPayoutsEvm` | Create a payout from a quote
`PostV1InstancesPayinQuotes` | Price a payin to a wallet
`PostV1InstancesPayinsEvm` | Create a payin from a quote

## Additional resources

- [BlindPay MCP documentation](https://blindpay.com/docs/mcp)
- [BlindPay MCP Server repository](https://github.com/blindpaylabs/blindpay-mcp)
- [BlindPay API documentation](https://blindpay.com/docs)
