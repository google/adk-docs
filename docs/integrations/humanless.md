---
catalog_title: Humanless
catalog_description: Get email verification codes and TOTP 2FA codes for test sign-ups
catalog_icon: /integrations/assets/humanless.png
catalog_tags: ["mcp"]
---

# Humanless MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [Humanless MCP Server](https://github.com/usehumanless/mcp) connects your
ADK agent to [Humanless](https://usehumanless.com), which gives agents and
end-to-end tests disposable email inboxes and authenticators. When an agent
signs up for, or logs in to, an app and the app sends an email code, magic link
or authenticator prompt, this integration returns the code or link already
parsed, so the agent can finish the flow without a person.

Use Humanless for your own apps, or apps you have permission to test. It is not
for creating accounts in bulk or for getting around verification on services
you are not authorized to test.

## Use cases

- **Sign-up and email verification**: Create a fresh inbox, enter its address
  in the sign-up form, and wait for the emailed OTP code or magic link, which
  comes back already extracted from the message.

- **Authenticator 2FA**: Import a site's 2FA setup from its `otpauth://` URI,
  base32 setup key or QR image, then get the current TOTP code whenever a login
  asks for one. Store recovery codes and hand them out one at a time.

- **Repeatable QA runs**: Give each test run its own identity and delete it at
  the end, so sign-up, login and 2FA flows can run in CI without a shared
  mailbox or phone.

## Prerequisites

- Get an API key from the [Humanless dashboard](https://api.usehumanless.com/app).
  To try it without an account, mint a free 1-hour sandbox key with
  `curl -X POST https://api.usehumanless.com/v1/sandbox/keys`. Sandbox keys
  only receive mail from the Humanless demo app at
  `https://api.usehumanless.com/demo/acme` and only import its authenticator.

## Installation

For Python, install ADK with the MCP extra, without which the MCP classes are
not importable:

```bash
pip install "google-adk[mcp]"
```

## Use with agent

=== "Python"

    === "Remote MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

        HUMANLESS_API_KEY = "YOUR_HUMANLESS_API_KEY"

        root_agent = Agent(
            model="gemini-flash-latest",
            name="humanless_agent",
            instruction=(
                "Help users test sign-up, login and 2FA flows of apps they own or "
                "are authorized to test. Delete identities when finished."
            ),
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://api.usehumanless.com/mcp",
                        headers={
                            "Authorization": f"Bearer {HUMANLESS_API_KEY}",
                        },
                    ),
                )
            ],
        )
        ```

=== "TypeScript"

    === "Remote MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const HUMANLESS_API_KEY = "YOUR_HUMANLESS_API_KEY";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "humanless_agent",
            instruction:
                "Help users test sign-up, login and 2FA flows of apps they own or " +
                "are authorized to test. Delete identities when finished.",
            tools: [
                new MCPToolset({
                    type: "StreamableHTTPConnectionParams",
                    url: "https://api.usehumanless.com/mcp",
                    transportOptions: {
                        requestInit: {
                            headers: {
                                Authorization: `Bearer ${HUMANLESS_API_KEY}`,
                            },
                        },
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

Humanless returns codes; it does not open web pages. To fill in and submit
forms, give the same agent a browser tool as well, such as the
[Computer Use](/integrations/computer-use/) toolset (Python).

## Available tools

### Identities and email

Tool | Description
---- | -----------
`create_verification_identity` | Create a disposable identity with an email inbox and/or a TOTP secret
`wait_for_verification_code` | Wait for the next email to an identity and return the parsed OTP code and/or magic link
`delete_verification_identity` | Delete an identity when you are done with it
`list_identities` | List the identities this API key can use

### Authenticator 2FA

Tool | Description
---- | -----------
`get_totp_code` | Get the current code of an identity's own TOTP secret
`enroll_authenticator` | Import a site's authenticator setup from an `otpauth://` URI, setup key or QR image
`get_authenticator_code` | Get the current code of an imported authenticator
`list_authenticators` | List the authenticators on an identity (never shows secrets)
`store_backup_codes` | Save the recovery codes a site shows when 2FA is turned on
`use_backup_code` | Take the next unused recovery code
`revoke_authenticator` | Remove an imported authenticator

## Additional resources

- [Humanless MCP Server Repository](https://github.com/usehumanless/mcp)
- [Humanless Documentation](https://usehumanless.com/docs/mcp)
- [Humanless Terms](https://usehumanless.com/terms)
