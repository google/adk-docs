---
catalog_title: TheWavly
catalog_description: Check proposed agent purchases against user-approved rules
catalog_icon: /integrations/assets/thewavly.png
catalog_tags: ["mcp"]
---

# TheWavly MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

The [TheWavly MCP server](https://github.com/rudraswami/thewavly-open/tree/main/sdk/mcp)
compares a proposed purchase with rules recorded from a user's authorization.
It returns a proceed, ask, or stop decision. The server does not make payments.

## Use cases

- **Check proposed orders**: Compare the item, amount, quantity, seller, and
    supplied purchase terms with the user's rules.
- **Handle changed orders**: Ask the user about missing terms or an amount
    beyond their authorization, or stop a mismatched purchase.
- **Test agent behavior**: Use the local sandbox to exercise purchase decisions
    with fictional orders without creating an account.

## Prerequisites

- Python and ADK with MCP support: `pip install "google-adk[mcp]"`.
- Node.js 20 or later, including `npx`.
- For the optional model-backed agent prompt, a Gemini API key as described
    in the [ADK quickstart](/get-started/python/). No model key is needed to
    call the tools directly in the local sandbox.
- No TheWavly account or key is needed for the local sandbox.

## Use with agent

=== "Python"

    === "Local MCP Server"

        In a fresh environment, with no TheWavly API key or agent identity
        configured, create an agent that uses the local sandbox. The example
        exposes only the tools needed to record and check fictional purchases.

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StdioConnectionParams
        from mcp import StdioServerParameters

        root_agent = Agent(
            model="gemini-flash-latest",
            name="purchase_check_agent",
            instruction=(
                "Work with fictional orders only. Record only rules explicitly "
                "approved by the user. Check the exact proposed purchase against "
                "those rules and explain the decision. Never make a payment."
            ),
            tools=[
                McpToolset(
                    connection_params=StdioConnectionParams(
                        server_params=StdioServerParameters(
                            command="npx",
                            args=["-y", "@thewavly/mcp@0.4.3"],
                            env={"WAVLY_API_KEY": "", "WAVLY_MODE": "enforce"},
                        ),
                        timeout=60,
                    ),
                    tool_filter=[
                        "wavly_create_mandate",
                        "wavly_check_purchase",
                    ],
                )
            ],
        )
        ```

        Try the following prompt:

        > For this fictional example, I approve one pair of running shoes in
        > size UK 9 for up to $80 USD. Record this approval with user reference
        > demo-user. Use a condition with term size and equals UK 9. Check a
        > proposed order for running shoes in size UK 10 for $80. Do not pay.

        The expected decision is stop. A proposed order with size UK 9 and the
        same amount matches these rules; omitting size requires clarification.
        The keyless sandbox runs locally, keeps checks in memory until restart,
        and does not produce signed receipts or approval links.

        To verify the tool connection without calling a model, save the
        agent definition as `agent.py` and run the following as a separate
        Python script in the same directory. It records fictional approval
        rules and checks three proposals against them.

        ```python
        import asyncio
        import json

        from agent import root_agent

        async def main():
            toolset = root_agent.tools[0]
            try:
                tools = {tool.name: tool for tool in await toolset.get_tools()}

                async def call(name, args):
                    reply = await tools[name].run_async(args=args, tool_context=None)
                    assert not reply["isError"], reply
                    text = reply["content"][0]["text"]
                    return json.loads("{" + text.rsplit("\n\n{", 1)[1])

                mandate = await call("wavly_create_mandate", {
                    "instruction": "One pair of running shoes, UK 9, up to $80",
                    "approved_by": "demo-user",
                    "items": ["running shoes"],
                    "currency": "USD",
                    "max_amount": 80,
                    "max_quantity": 1,
                    "conditions": [{"term": "size", "equals": "UK 9"}],
                })
                for terms, expected in [
                    ({"size": "UK 9"}, "proceed"),
                    ({"size": "UK 10"}, "stop"),
                    ({}, "ask"),
                ]:
                    check = await call("wavly_check_purchase", {
                        "mandate_id": mandate["mandate_id"],
                        "item": "running shoes",
                        "amount": 80,
                        "currency": "USD",
                        "quantity": 1,
                        "terms": terms,
                    })
                    assert check["sandbox"] and check["decision"] == expected
                    print(check["decision"])
            finally:
                await toolset.close()

        asyncio.run(main())
        ```

        Expected output: `proceed`, `stop`, and `ask`. No purchase is made.

## Available tools

Tool | Description
---- | -----------
`wavly_create_mandate` | Record rules explicitly approved by the user.
`wavly_check_purchase` | Compare a proposed purchase with those rules.
`wavly_get_check` | Retrieve a previous check.
`wavly_report_payment` | Report an outcome from the integrating payment system; does not move money.
`wavly_watch_report` | Summarize watch-mode checks; available only in watch mode.

The example restricts the agent's tool list to the first two tools. These
tools are advisory: an agent can skip a check. In a real integration, the
checkout must enforce the decision and compare the actual final order with
the checked proposal before payment. A signed check does not prove payment or
delivery. Watch mode records observations and does not block payments.

## Additional resources

- [TheWavly MCP server documentation](https://github.com/rudraswami/thewavly-open/tree/main/sdk/mcp)
- [TheWavly MCP package on npm](https://www.npmjs.com/package/@thewavly/mcp)
- [TheWavly developer documentation](https://thewavly.com/docs)
- [Hosted MCP configuration and test keys](https://github.com/rudraswami/thewavly-open/tree/main/sdk/mcp):
    this example uses only the local sandbox.
