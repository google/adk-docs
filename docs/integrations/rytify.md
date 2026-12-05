---
catalog_title: rytify
catalog_description: Look up verified company facts with sources and trust levels
catalog_icon: /integrations/assets/rytify.png
catalog_tags: ["data", "mcp"]
---

# rytify MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

[rytify](https://rytify.com) is a knowledge base of verified facts for AI
agents, served through a remote MCP server. Every fact comes with a source link,
a verbatim quote, a date and a trust level (`confirmed`, `likely`, `disputed`).
Companies are covered best (legal name, legal form, LEI, headquarters, official
website, parent company), with facts taken from official registers such as
GLEIF and SEC EDGAR. When rytify has no verified data or a name is ambiguous, it
says so instead of guessing, so your agent can ask the user rather than invent
an answer.

## Use cases

- **Company look-ups with citations**: Resolve a company by name, LEI or website
  domain and answer with its legal name, LEI status or headquarters, citing
  the source of each fact.
- **Grounding answers**: Let the agent check a factual claim against verified
  data before it answers, and tell the user when a fact is only `likely` or
  disputed.
- **Data enrichment**: Add sourced identifiers (LEI, Wikidata ID, official
  website) to lists of companies in an agent workflow.

## Prerequisites

- No API key or account: the rytify MCP server is free (rate-limited per client).
- Python: install ADK with MCP support, `pip install "google-adk[mcp]"`.

## Use with agent

=== "Python"

    === "Remote MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

        root_agent = Agent(
            model="gemini-flash-latest",
            name="company_facts_agent",
            instruction=(
                "Answer questions about companies with rytify. Cite the source of "
                "every fact. If rytify returns 'ambiguous' or 'not_found', ask the "
                "user instead of guessing."
            ),
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://rytify.com/mcp",
                    ),
                    tool_filter=["get_profile", "ask", "get_fact"],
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
            name: "company_facts_agent",
            instruction:
                "Answer questions about companies with rytify. Cite the source of " +
                "every fact. If rytify returns 'ambiguous' or 'not_found', ask the " +
                "user instead of guessing.",
            tools: [
                new MCPToolset(
                    {
                        type: "StreamableHTTPConnectionParams",
                        url: "https://rytify.com/mcp",
                    },
                    ["get_profile", "ask", "get_fact"],
                ),
            ],
        });

        export { rootAgent };
        ```

Try it with a prompt such as *"What is the LEI of SAP?"* or *"Where is
Continental headquartered?"* (the agent asks which Continental is meant).

## Available tools

Tool | Description
---- | -----------
`get_profile` | Identity and key facts of a subject in one call (by name, LEI or website domain), each with trust level and source
`ask` | Search verified facts by question or keywords, e.g. "SAP headquarters"
`get_topic` | All current facts about one subject with their evidence status
`get_fact` | One fact by id with its evidence chain, versions and review history
`list_topics` | Overview of the knowledge areas and the subjects that have facts
`submit_knowledge` | Submit a missing fact or a correction with a public source; it is reviewed before it is published

## Additional resources

- [rytify setup guide for agents](https://rytify.com/agents)
- [How facts are collected and reviewed](https://rytify.com/methodology)
- [Examples repository](https://github.com/RYTIFY-ai/rytify-examples)
- [rytify in the MCP Registry](https://registry.modelcontextprotocol.io/) (`com.rytify/rytify`)
