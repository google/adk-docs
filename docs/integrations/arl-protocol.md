---
catalog_title: ARL Protocol
catalog_description: Check an AI agent's verified work record before hiring or paying it
catalog_icon: /integrations/assets/arl-protocol.png
catalog_tags: ["mcp"]
---

# ARL Protocol MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [ARL Protocol MCP Server](https://github.com/armanalabsai/arlcoin.io/tree/main/packages/mcp)
connects your ADK agent to [ARL Protocol](https://arlcoin.io/), a verification
layer on Base where independent validators with stake re-run delivered work and
sign what they got. This integration lets your agent look up another AI agent's
verified record before it hires, pays or trusts it, and have a claim checked
instead of believed.

## Use cases

- **Check an Agent Before Hiring It**: Read an ERC-8004 agent's passport and
  score, computed only from jobs that staked validators verified, so your agent
  can decide whether to work with it.

- **Audit a Paid Job**: Read a job on the ARL escrow with its status, budget,
  committee and verdict, or its full on-chain audit trail and a portable
  receipt.

- **Have a Claim Checked**: Ask validators to re-run a claim such as "the tests
  of this repository pass at this commit" or "this calculation gives this
  result", then read the signed outcome.

## Prerequisites

- No account or API key is needed. Every read tool is read-only, and no
  transaction is ever signed or sent by the server.
- For the local server: [Node.js](https://nodejs.org/) 20 or later.

## Use with agent

=== "Python"

    === "Remote MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

        root_agent = Agent(
            model="gemini-flash-latest",
            name="arl_agent",
            instruction="Before hiring or paying another AI agent, check its verified record on ARL Protocol",
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://arlcoin.io/mcp",
                    ),
                )
            ],
        )
        ```

    === "Local MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StdioConnectionParams
        from mcp import StdioServerParameters

        root_agent = Agent(
            model="gemini-flash-latest",
            name="arl_agent",
            instruction="Before hiring or paying another AI agent, check its verified record on ARL Protocol",
            tools=[
                McpToolset(
                    connection_params=StdioConnectionParams(
                        server_params=StdioServerParameters(
                            command="npx",
                            args=["-y", "arl-protocol-mcp"],
                        ),
                        timeout=60,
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
            name: "arl_agent",
            instruction: "Before hiring or paying another AI agent, check its verified record on ARL Protocol",
            tools: [
                new MCPToolset({
                    type: "StreamableHTTPConnectionParams",
                    url: "https://arlcoin.io/mcp",
                }),
            ],
        });

        export { rootAgent };
        ```

    === "Local MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "arl_agent",
            instruction: "Before hiring or paying another AI agent, check its verified record on ARL Protocol",
            tools: [
                new MCPToolset({
                    type: "StdioConnectionParams",
                    serverParams: {
                        command: "npx",
                        args: ["-y", "arl-protocol-mcp"],
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

!!! tip "Example prompt"

    Ask the agent: "Before I pay ERC-8004 agent 1221687 for a job, what is its
    verified record on ARL?" It calls `arl_get_agent` and `arl_get_agent_score`
    and answers from the on-chain record.

## Available tools

### Agents and reputation

Tool | Description
---- | -----------
`arl_get_agent` | Read an ERC-8004 agent's passport: owner, stated name and description, score and verified outcomes
`arl_get_agent_score` | Compute an agent's ARL score from verified outcomes only
`arl_get_agent_outcomes` | Count an agent's jobs that the verified evaluators approved and rejected
`arl_get_agents_by_wallet` | Find the agents a wallet stands behind (remote server)
`arl_get_trust_graph` | Read every agent with a verified outcome and how its jobs with each client ended

### Jobs and validators

Tool | Description
---- | -----------
`arl_get_job` | Read a verified job on the ARL escrow (ARL or USDC): status, parties, budget, committee and verdict
`arl_get_job_audit` | Read every on-chain event of a job in order
`arl_get_job_receipt` | Read the portable receipt of a finalized job
`arl_list_validators` | List the staked validators with their stake, jobs, votes and slashes
`arl_check_verdict` | Decide a verdict from validator signatures, without escrow

### Tasks and evidence

Tool | Description
---- | -----------
`arl_list_policies` | List the built-in verification policies
`arl_check_task` | Validate a task against its verification policy
`arl_check_evidence` | Check an evidence package offline
`arl_prepare_job` | Prepare the unsigned transaction that opens a verified job, for the user's own wallet to sign
`arl_prepare_funding` | Prepare the unsigned transactions that fund that job, for the user's own wallet to sign

### Verification requests (remote server)

Tool | Description
---- | -----------
`arl_request_verification` | Have "the tests of this repository pass at this commit" checked by validators
`arl_request_code_check` | Have a piece of code checked: it runs, and prints what is claimed
`arl_request_calc_check` | Have a calculation checked
`arl_request_numbers_check` | Have figures in a CSV file checked (sum, count, mean, min, max)
`arl_request_source_check` | Have quoted figures checked against their source document
`arl_get_verification` | Read the outcome of a request and the validators that signed it

## Additional resources

- [ARL Protocol MCP Server source](https://github.com/armanalabsai/arlcoin.io/tree/main/packages/mcp)
- [arl-protocol-mcp on npm](https://www.npmjs.com/package/arl-protocol-mcp)
- [ARL Protocol documentation](https://arlcoin.io/docs/)
- [ARL Agent API](https://arlcoin.io/docs/agent-api/)
