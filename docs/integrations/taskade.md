---
catalog_title: Taskade
catalog_description: Manage projects, tasks, and AI agents in a workspace
catalog_icon: /integrations/assets/taskade.png
catalog_tags: ["mcp"]
---

# Taskade MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [Taskade MCP Server](https://www.taskade.com/docs/mcp) connects your ADK
agent to [Taskade](https://www.taskade.com/), an AI workspace for projects,
agents, and automations. This integration gives your agent the ability to read
and update projects and tasks, prompt Taskade agents, and run automations using
natural language.

## Use cases

- **Plan Work**: Create projects and tasks, set due dates, assign tasks, and
  mark them complete from a single prompt.

- **Report on Projects**: Read projects, tasks, and custom fields across
  workspaces, then summarize the status of the work.

- **Work with Taskade Agents**: Create agents, add projects or media as
  knowledge, and send prompts to an agent.

- **Run Automations**: List automations, start a run, and read the recent runs
  of an automation with their status.

## Prerequisites

- A [Taskade](https://www.taskade.com/) account
- A personal access token. Create one at
  [Taskade Settings > API](https://www.taskade.com/settings/api). Refer to the
  [documentation](https://www.taskade.com/docs/getting-started/personal-tokens)
  for more information.

## Use with agent

=== "Python"

    === "Remote MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

        TASKADE_TOKEN = "YOUR_TASKADE_PERSONAL_ACCESS_TOKEN"

        root_agent = Agent(
            model="gemini-flash-latest",
            name="taskade_agent",
            instruction="Help users manage projects, tasks, and agents in Taskade",
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://www.taskade.com/mcp",
                        headers={
                            "Authorization": f"Bearer {TASKADE_TOKEN}",
                        },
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

        TASKADE_API_KEY = "YOUR_TASKADE_PERSONAL_ACCESS_TOKEN"

        root_agent = Agent(
            model="gemini-flash-latest",
            name="taskade_agent",
            instruction="Help users manage projects, tasks, and agents in Taskade",
            tools=[
                McpToolset(
                    connection_params=StdioConnectionParams(
                        server_params=StdioServerParameters(
                            command="npx",
                            args=["-y", "@taskade/mcp-server"],
                            env={
                                "TASKADE_API_KEY": TASKADE_API_KEY,
                            },
                        ),
                        timeout=30,
                    ),
                )
            ],
        )
        ```

=== "TypeScript"

    === "Remote MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const TASKADE_TOKEN = "YOUR_TASKADE_PERSONAL_ACCESS_TOKEN";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "taskade_agent",
            instruction: "Help users manage projects, tasks, and agents in Taskade",
            tools: [
                new MCPToolset({
                    type: "StreamableHTTPConnectionParams",
                    url: "https://www.taskade.com/mcp",
                    transportOptions: {
                        requestInit: {
                            headers: {
                                Authorization: `Bearer ${TASKADE_TOKEN}`,
                            },
                        },
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

    === "Local MCP Server"

        ```typescript
        import { LlmAgent, MCPToolset } from "@google/adk";

        const TASKADE_API_KEY = "YOUR_TASKADE_PERSONAL_ACCESS_TOKEN";

        const rootAgent = new LlmAgent({
            model: "gemini-flash-latest",
            name: "taskade_agent",
            instruction: "Help users manage projects, tasks, and agents in Taskade",
            tools: [
                new MCPToolset({
                    type: "StdioConnectionParams",
                    serverParams: {
                        command: "npx",
                        args: ["-y", "@taskade/mcp-server"],
                        env: {
                            TASKADE_API_KEY: TASKADE_API_KEY,
                        },
                    },
                }),
            ],
        });

        export { rootAgent };
        ```

## Available tools

The server adds tools over time. Your agent lists the current tools after it
connects. These tools are examples.

Tool | Description
---- | -----------
`list_spaces` | List the workspaces that the token can access
`list_projects` | List the projects of a workspace
`create_project` | Create a project
`list_tasks` | List the tasks of a project
`create_task` | Create tasks in a project
`complete_task` | Mark a task complete
`list_agents` | List the agents of a workspace
`prompt_agent` | Send a prompt to a Taskade agent
`list_automations` | List the automations of a workspace
`run_flow` | Start an automation

## Additional resources

- [Taskade MCP Documentation](https://www.taskade.com/docs/mcp)
- [Hosted Taskade MCP Server Guide](https://www.taskade.com/docs/mcp/hosted-mcp)
- [Taskade MCP Server Repository](https://github.com/taskade/mcp)
- [Taskade Documentation](https://docs.taskade.com)
