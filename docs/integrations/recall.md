---
catalog_title: Polign Recall
catalog_description: Give agents memory that keeps each correction and its history
catalog_icon: /integrations/assets/recall.png
catalog_tags: ["data","mcp"]
---

# Polign Recall MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [Recall MCP Server](https://github.com/Polign/recall) connects your ADK
agent to [Polign Recall](https://polign.com/recall), open-source memory for
agents. This integration gives your agent the ability to remember what a user
tells it across sessions, replace a fact when the user corrects it, and say
what it believed before and when that changed.

## Use cases

- **Memory that can be corrected**: When a user says they moved or changed
  their mind, the new fact replaces the old one instead of sitting next to it,
  so the agent stops answering with stale information.

- **History of what changed**: Nothing is deleted. The agent can show how a
  fact changed over time, answer what it believed on an earlier date, and list
  what changed between two dates.

- **Memory you keep**: Memory is stored in a local database by default, or in
  a database you run: PostgreSQL, MongoDB, Qdrant, or polign_db on your own S3
  bucket.

## Prerequisites

- The `recall` binary on your `PATH`. Running `pip install polign-recall`
  installs it on Linux, macOS, and Windows. See the
  [Recall repository](https://github.com/Polign/recall) for other ways to
  install.
- An API key for the model that works out the facts in remembered text. Recall
  supports Anthropic, OpenAI, any OpenAI-compatible endpoint, and Ollama.
  Without a model, Recall keeps text as written and can search it, but a newer
  statement does not replace an older one.

## Use with agent

=== "Python"

    === "Local MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StdioConnectionParams
        from mcp import StdioServerParameters

        OPENAI_API_KEY = "YOUR_OPENAI_API_KEY"

        root_agent = Agent(
            model="gemini-flash-latest",
            name="recall_agent",
            instruction=(
                "Before assuming anything about the user, ask recall. "
                "When the user states a preference, a fact, a decision, or a "
                "correction, save it with remember."
            ),
            tools=[
                McpToolset(
                    connection_params=StdioConnectionParams(
                        server_params=StdioServerParameters(
                            command="recall",
                            args=["mcp", "-write"],
                            env={
                                "RECALL_EXTRACT_MODEL": "openai:gpt-5-mini",
                                "OPENAI_API_KEY": OPENAI_API_KEY,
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

        const OPENAI_API_KEY = "YOUR_OPENAI_API_KEY";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "recall_agent",
            instruction:
                "Before assuming anything about the user, ask recall. " +
                "When the user states a preference, a fact, a decision, or a " +
                "correction, save it with remember.",
            tools: [
                new MCPToolset({
                    type: "StdioConnectionParams",
                    serverParams: {
                        command: "recall",
                        args: ["mcp", "-write"],
                        env: {
                            RECALL_EXTRACT_MODEL: "openai:gpt-5-mini",
                            OPENAI_API_KEY: OPENAI_API_KEY,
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
`remember` | Keep a preference, a fact, a decision, or a correction. A newer statement replaces an older one
`recall` | Ask what is remembered now, or what was believed at an earlier time. Each answer lists what it replaced
`forget` | Stop believing what a description names. The history is kept
`history` | Show how something remembered changed, oldest statement first
`diff` | List what began or stopped being believed between two instants

Start the server without `-write` to serve only the tools that read.

## Configuration

The Recall MCP server can be configured using environment variables:

Variable | Description | Default
-------- | ----------- | -------
`RECALL_EXTRACT_MODEL` | Model that works out the facts in remembered text, as `provider:model` | `None` (text is kept as written)
`RECALL_BACKEND` | Where memory is stored: `local`, `polign`, `pgvector`, `mongodb`, or `qdrant` | `local`
`RECALL_BACKEND_URL` | Address of the database, in the form that backend uses | The backend's default
`RECALL_BACKEND_KEY` | Credential for the database, when it takes one | `None`
`RECALL_COLLECTION` | Name of the collection that holds the memories | One per embedding model
`RECALL_EMBED_MODEL` | Embedding model for search by meaning, as `provider:model` | Follows `RECALL_EXTRACT_MODEL`

## Additional resources

- [Recall Repository](https://github.com/Polign/recall)
- [Recall MCP Documentation](https://github.com/Polign/recall/blob/main/docs/mcp.md)
- [Polign Recall](https://polign.com/recall)
