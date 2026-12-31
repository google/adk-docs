---
catalog_title: SV Number
catalog_description: Rent virtual phone numbers so agents can read SMS verification codes
catalog_icon: /integrations/assets/sv-number.png
catalog_tags: ["mcp"]
---

# SV Number MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [SV Number MCP Server](https://github.com/sv-number/mcp-server)
connects your ADK agent to [SV Number](https://sms-verification-number.com), a
virtual phone number service built for AI agents. This integration lets your
agent order a private phone number, receive the SMS verification code sent to
it, and release the number when done.

## Use cases

- **Test your own SMS flows**: Run the signup and phone verification flow of
  your app or bot end to end. The agent orders a number, triggers the SMS, and
  `wait_for_code` returns the code already parsed out of the message.

- **Give the agent its own number**: The agent uses a private number instead
  of yours. Each number belongs to one activation and is not shared.

- **Get a second code on the same number**: For a password reset or a repeated
  prompt, `request_another_sms` asks for one more code on the number the agent
  already used.

- **Pay only for delivered codes**: The price is held at order time and
  charged when the code arrives. If no code comes, `cancel_activation` returns
  the full amount to the balance.

## Prerequisites

- Create an [SV Number account](https://sms-verification-number.com/en/register/)
- Generate an API key on the
  [profile page](https://sms-verification-number.com/en/user/profile/)
- Install the MCP dependencies: `pip install "google-adk[mcp]"` for Python, or
  `npm install @modelcontextprotocol/sdk` for TypeScript

## Use with agent

=== "Python"

    === "Local MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StdioConnectionParams
        from mcp import StdioServerParameters

        SVN_API_KEY = "YOUR_SVN_API_KEY"

        root_agent = Agent(
            model="gemini-flash-latest",
            name="sv_number_agent",
            instruction="Help users order phone numbers and read SMS verification codes",
            tools=[
                McpToolset(
                    connection_params=StdioConnectionParams(
                        server_params=StdioServerParameters(
                            command="npx",
                            args=[
                                "-y",
                                "sv-number-mcp",
                            ],
                            env={
                                "SVN_API_KEY": SVN_API_KEY,
                            }
                        ),
                        timeout=30,
                    ),
                )
            ],
        )
        ```

=== "TypeScript"

    === "Local MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const SVN_API_KEY = "YOUR_SVN_API_KEY";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "sv_number_agent",
            instruction: "Help users order phone numbers and read SMS verification codes",
            tools: [
                new MCPToolset({
                    type: "StdioConnectionParams",
                    serverParams: {
                        command: "npx",
                        args: ["-y", "sv-number-mcp"],
                        env: {
                            SVN_API_KEY: SVN_API_KEY,
                        },
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

## Available tools

Tool | Description
---- | -----------
`get_balance` | Get the current account balance
`list_countries` | List every country the numbers can come from, with its id and operators
`list_services` | List services available in a country, best match first; search by site name or domain
`order_number` | Order a private number for one service in one country
`wait_for_code` | Wait for the verification code on an ordered number and return it, already parsed out of the SMS
`finish_activation` | Close an activation after the code was used
`cancel_activation` | Cancel an activation when no code arrived; the money returns to the balance
`request_another_sms` | Ask for one more code on the same number, for a password reset or a re-send
`totp_code` | Compute an authenticator code locally by RFC 6238

## Configuration

The SV Number MCP server can be configured using environment variables:

Variable | Description | Default
-------- | ----------- | -------
`SVN_API_KEY` | Your SV Number API key | Required
`SVN_API_BASE` | Override the API base URL | `https://sms-verification-number.com/stubs/handler_api`
`SVN_LANG` | Language and currency of the API answers | `en`
`SVN_POLL_SECONDS` | Interval between status polls | `4`

## Additional resources

- [SV Number MCP Server on GitHub](https://github.com/sv-number/mcp-server)
- [sv-number-mcp on npm](https://www.npmjs.com/package/sv-number-mcp)
- [SV Number Website](https://sms-verification-number.com)
