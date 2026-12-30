---
catalog_title: Automatio
catalog_description: Search, read pages, screenshot them, or hand off a web task
catalog_icon: /integrations/assets/automatio.png
catalog_tags: ["search", "connectors"]
---

# Automatio tools for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

[Automatio](https://automatio.ai) gives an ADK agent four function tools: search
the web, read a page as markdown, take a screenshot of a page, and give a task in
plain words to a separate Automatio agent that does the searching and reading in
its own context and returns a written result.

The Python tools come from the
[`automatio`](https://pypi.org/project/automatio/) package and the TypeScript
tools from
[`@automatio-ai/google-adk`](https://www.npmjs.com/package/@automatio-ai/google-adk).

## Use cases

- **Research with sources**: Search for a topic, read the pages that matter, and
  answer with their addresses.

- **Long research off the main context**: Hand a multi-page question to a
  separate agent and get one written result back.

- **Page checks**: Take a screenshot of a page to see how it looks.

## Prerequisites

- An [Automatio API key](https://automatio.ai/integrations?tab=api-keys), set as
  the `AUTOMATIO_API_KEY` environment variable. To use the task tool, switch on
  agent runs for the key.

Calls spend credits of the key's owner. See the
[API documentation](https://automatio.ai/api-docs) for prices.

## Installation

=== "Python"

    ```bash
    pip install google-adk automatio
    ```

=== "TypeScript"

    ```bash
    npm install @google/adk zod @automatio-ai/google-adk
    ```

## Use with agent

=== "Python"

    ```python
    from automatio.tools import agent_tools
    from google.adk.agents import Agent

    root_agent = Agent(
        model="gemini-flash-latest",
        name="researcher",
        instruction="Answer with sources.",
        tools=agent_tools(),  # reads AUTOMATIO_API_KEY
    )
    ```

=== "TypeScript"

    ```typescript
    import { LlmAgent } from "@google/adk";
    import { automatioTools } from "@automatio-ai/google-adk";

    export const rootAgent = new LlmAgent({
        model: "gemini-flash-latest",
        name: "researcher",
        instruction: "Answer with sources.",
        tools: automatioTools(), // reads AUTOMATIO_API_KEY
    });
    ```

## Available tools

Python | TypeScript | Description
------ | ---------- | -----------
`automatio_search` | `automatioSearch()` | Search the web and get the title, address and a short description of each page
`automatio_read_page` | `automatioReadPage()` | Read one page as markdown
`automatio_screenshot` | `automatioScreenshot()` | Take a screenshot of a page and get a link to the picture
`automatio_run_task` | `automatioRunTask()` | Give a goal to a separate agent and wait for its written result

A task can take several minutes. If it takes longer than the tool waits, the tool
returns the status `running` and the task id, and the task keeps running.

## Additional resources

- [Python package and source](https://github.com/automatio-co/automatio-python)
- [TypeScript package and source](https://github.com/automatio-co/automatio-js)
- [Automatio API documentation](https://automatio.ai/api-docs)
