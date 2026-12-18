---
catalog_title: Platinum
catalog_description: Run shell commands, Python, and file operations in microVM sandboxes
catalog_icon: /integrations/assets/platinum.png
catalog_tags: ["code"]
---

# Platinum plugin for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

The [Platinum ADK plugin](https://github.com/kortix-ai/platinum/blob/main/packages/sdk-py/platinum/adk.py)
connects your ADK agent to [Platinum](https://platinum.dev) sandboxes. Each
sandbox is a Linux microVM. The plugin gives your agent tools to run shell
commands and Python programs, and to write, read, and list files, all in one
sandbox. The sandbox is created on the first tool call, and files and installed
packages persist between calls.

## Use cases

- **Code execution**: Run the Python programs your agent writes in a microVM
  instead of your local environment.

- **Shell commands**: Install packages, run builds, and run tests, with a
  working directory and a timeout for each command.

- **File workflows**: Write scripts and data into the sandbox, run them, then
  read and list the results.

## Prerequisites

- Python 3.11 or later
- A [Platinum](https://platinum.dev) account
- A Platinum [API key](https://platinum.dev/docs/api-keys), set as the
  `PT_TOKEN` environment variable

## Installation

```bash
pip install "platinum-sdk[adk]"
```

## Use with agent

Give the agent the plugin's tools, or use the package's `PlatinumEnvironment`
with ADK's [Environment Toolset](/integrations/environment-toolset/).

=== "Plugin tools"

    ```python
    from google.adk.agents import Agent
    from google.adk.apps import App
    from platinum.adk import PlatinumPlugin

    # Reads your API key from the PT_TOKEN environment variable
    plugin = PlatinumPlugin()

    root_agent = Agent(
        model="gemini-flash-latest",
        name="sandbox_agent",
        instruction="Run code and shell commands in the Platinum sandbox.",
        tools=plugin.get_tools(),
    )

    # Register the plugin on the app so that closing the runner
    # deletes the sandbox.
    app = App(name="sandbox_app", root_agent=root_agent, plugins=[plugin])
    ```

=== "Environment Toolset"

    ```python
    from google.adk.agents import Agent
    from google.adk.tools.environment import EnvironmentToolset
    from platinum.adk import PlatinumEnvironment

    root_agent = Agent(
        model="gemini-flash-latest",
        name="sandbox_agent",
        instruction="Work on files and run commands in the Platinum sandbox.",
        tools=[EnvironmentToolset(environment=PlatinumEnvironment())],
    )
    ```

    The toolset's `Execute`, `ReadFile`, `EditFile`, and `WriteFile` tools run
    in the sandbox. Closing the runner deletes the sandbox.

## Available tools

Tool | Description
---- | -----------
`execute_command_in_platinum` | Run a shell command (bash), with an optional working directory and timeout
`execute_code_in_platinum` | Run a Python 3 program, with optional arguments and timeout
`write_file_to_platinum` | Create or overwrite a text file
`read_file_from_platinum` | Read a text file, such as a script's output or a generated file
`list_files_in_platinum` | List a directory, with each entry's name, type, and size
`delete_platinum_sandbox` | Delete the sandbox the plugin created when the work is done

## Configuration

Environment variable | Description
-------------------- | -----------
`PT_TOKEN` | Your Platinum API key (required)
`PT_API_URL` | The Platinum API URL. Default: `https://api.platinum.dev`

Both `PlatinumPlugin` and `PlatinumEnvironment` accept these optional keyword
arguments:

Argument | Description
-------- | -----------
`template` | Template of a new sandbox. Default: `pt-base`
`cpu`, `ram_mb`, `disk_gb` | Size of a new sandbox. Default: the template's defaults
`env` | Environment variables for every command
`working_dir` | Directory that commands start in and relative paths resolve against. Default: `/workspace`
`sandbox_id` | ID of an existing sandbox to use instead of creating one. A stopped sandbox is started again
`delete_on_close` | Whether closing deletes the sandbox. Default: a created sandbox is deleted, one attached with `sandbox_id` is kept
`command_timeout` | Plugin only. Seconds a command may run when the model passes no timeout. Default: `300`
`max_output_chars` | Plugin only. Characters of each output or file returned to the model. Default: `30000`

## Additional resources

- [Platinum ADK guide](https://platinum.dev/docs/frameworks/adk)
- [Platinum documentation](https://platinum.dev/docs)
- [platinum-sdk on PyPI](https://pypi.org/project/platinum-sdk/)
- [Platinum ADK plugin on GitHub](https://github.com/kortix-ai/platinum/blob/main/packages/sdk-py/platinum/adk.py)
