---
catalog_title: JobsPipe
catalog_description: Search live job postings, hiring companies, and advertised salaries
catalog_icon: /integrations/assets/jobspipe.png
catalog_tags: ["data", "mcp"]
---

# JobsPipe MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [JobsPipe MCP Server](https://docs.jobspipe.dev/ai-agents/mcp) connects your
ADK agent to [JobsPipe](https://jobspipe.dev), a job postings API that covers
60+ sources in one schema. Your agent can search postings, count and group them,
compare advertised pay, and look up the companies behind them using natural
language, for example "Which companies in Germany opened data engineering roles
this week?".

The hosted server runs at `https://mcp.jobspipe.dev/mcp` over streamable HTTP.
There is nothing to install or run locally.

## Use cases

- **Job search agents**: Find open roles by title, skill, location, salary, or
  remote policy, then read a posting in full with a link to the original.

- **Labor market research**: Count and group postings by country, seniority, or
  month to answer "how many" and "trend" questions without reading each one.

- **Salary benchmarks**: Get percentiles of advertised pay for a role, based on
  postings that state a salary.

- **Hiring signals**: List the companies behind a search and see what changed
  at one company, such as roles opened and closed.

## Prerequisites

- For Python, install ADK with the MCP extra:
  `pip install "google-adk[mcp]"`
- For TypeScript, install ADK and the MCP SDK peer dependency:
  `npm install @google/adk @modelcontextprotocol/sdk`
- Create a [JobsPipe account](https://jobspipe.dev/signup) and generate an API
  key in the dashboard under **Settings > API Keys**

Searches use credits from your JobsPipe account. See
[pricing](https://jobspipe.dev/pricing) for what each plan includes.

## Use with agent

=== "Python"

    === "Remote MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

        JOBSPIPE_API_KEY = "YOUR_JOBSPIPE_API_KEY"

        root_agent = Agent(
            model="gemini-flash-latest",
            name="jobspipe_agent",
            instruction="Help users search job postings and research who is hiring",
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://mcp.jobspipe.dev/mcp?toolsets=jobs,companies",
                        headers={
                            "Authorization": f"Bearer {JOBSPIPE_API_KEY}",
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

        const JOBSPIPE_API_KEY = "YOUR_JOBSPIPE_API_KEY";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "jobspipe_agent",
            instruction: "Help users search job postings and research who is hiring",
            tools: [
                new MCPToolset({
                    type: "StreamableHTTPConnectionParams",
                    url: "https://mcp.jobspipe.dev/mcp?toolsets=jobs,companies",
                    transportOptions: {
                        requestInit: {
                            headers: {
                                Authorization: `Bearer ${JOBSPIPE_API_KEY}`,
                            },
                        },
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

## Available tools

The samples load the `jobs` and `companies` toolsets. Every connection also
includes a few helper tools, such as `search_documentation` and
`get_account_info`.

### Jobs

Tool | Description
---- | -----------
`search` | Search postings from a plain-language query and return results to cite
`fetch` | Read one posting in full by the ID a search returned
`search_jobs` | Search postings with every filter, including title, location, salary, seniority, and skills
`plan_search` | Turn a plain-language question into `search_jobs` filters without running the search
`aggregate_jobs` | Count the postings a search matches, grouped by one or two dimensions
`describe_filter` | Show what one `search_jobs` filter accepts
`benchmark_salary` | Return percentiles of advertised yearly pay for a role

### Companies

Tool | Description
---- | -----------
`search_hiring_companies` | Return one row per company behind a job search, with its number of matching jobs
`suggest_companies` | Suggest companies for the start of a name
`resolve_company` | Look up one company by its domain or name
`get_company_profile` | Read one company's profile and hiring trends
`get_company_changes` | Show what changed at one company since a date, such as roles opened and closed
`search_layoffs` | Search US WARN Act notices of mass layoffs and plant closures

## Configuration

Use the `toolsets` query parameter in the server URL to choose which tools the
agent loads. Other toolsets include `technologies`, `signals`, and `people`.
Leave the parameter out to load every tool your account can use, including tools
that save data or cost more credits. See the
[toolsets reference](https://docs.jobspipe.dev/ai-agents/mcp#toolsets) for the
full list.

## Additional resources

- [JobsPipe MCP Server Documentation](https://docs.jobspipe.dev/ai-agents/mcp)
- [JobsPipe MCP Server Repository](https://github.com/jobspipe/mcp)
- [JobsPipe API Documentation](https://docs.jobspipe.dev)
