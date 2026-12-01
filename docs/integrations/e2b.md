---
catalog_title: E2B
catalog_description: Run commands and edit files in an isolated cloud sandbox
catalog_icon: /integrations/assets/e2b.png
catalog_tags: ["code"]
---

# E2B environment for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v2.14.0</span>
</div>

The ***E2BEnvironment*** class connects an Agent Development Kit (ADK) agent to
an [E2B](https://e2b.dev) sandbox, so the agent can run shell commands and read
and write files in an isolated cloud workspace instead of on your machine.
Files the agent writes and packages it installs stay in the sandbox across tool
calls and agent turns, until the sandbox expires or the environment closes it.
E2B is a hosted service: the environment creates sandboxes in your E2B account,
and you don't run any sandbox infrastructure yourself.

You use ***E2BEnvironment*** with the
[Environment Toolset](/integrations/environment-toolset/), which provides the
agent tools for file operations and command execution.

## Use cases

-   **Run generated code remotely:** Write a script, run it, and report the
    actual output, without running AI-generated code on your local machine.
-   **Analyze data from the internet:** Download a public dataset into the
    sandbox, install libraries such as `pandas` on demand, and process the
    data with scripts.
-   **Control the runtime:** Choose the E2B template the sandbox starts from
    and the environment variables available to commands.

## Prerequisites

-   Python 3.11 or later
-   An [E2B account and API key](https://docs.e2b.dev/api-key)
-   Credentials for your model, such as a
    [Gemini API key](https://aistudio.google.com/app/api-keys)

## Installation

Install ADK with the `e2b` extra:

```bash
pip install "google-adk[e2b]"
```

Set your E2B API key and model credentials as environment variables:

```bash
export E2B_API_KEY="your-e2b-api-key"
export GOOGLE_API_KEY="your-google-api-key"
```

## Use with agent

Add an ***EnvironmentToolset*** with an ***E2BEnvironment*** instance to your
agent's tools. By default, the environment creates a sandbox from E2B's public
`base` template on the agent's first tool call, and kills the sandbox when the
toolset closes.

```python
from google.adk.agents import Agent
from google.adk.integrations.e2b import E2BEnvironment
from google.adk.tools.environment import EnvironmentToolset

root_agent = Agent(
    model="gemini-flash-latest",
    name="e2b_coding_agent",
    instruction="""
    You are a coding assistant. Work only through the environment tools,
    which run inside an isolated E2B sandbox. Write the smallest script
    needed to solve the request, run it, and use its actual output in your
    answer. If a command fails, read stderr, fix the problem, and retry.
    """,
    tools=[
        EnvironmentToolset(
            environment=E2BEnvironment(),
        ),
    ],
)
```

To run the agent, save the code as `agent.py` in a folder such as
`e2b_agent/`, add an `__init__.py` file that contains `from . import agent`,
and start the ADK web UI from the parent folder:

```bash
adk web
```

For a full implementation, see the
[E2B environment sample](https://github.com/google/adk-python/tree/main/contributing/samples/environment_and_skills/e2b_environment),
a data analysis agent that downloads a public dataset and analyzes it in the
sandbox.

### Try with agent

Try the following prompt in an interactive session with the agent:

```none
Write a Python script fib.py that prints the 20th Fibonacci number,
run it, and tell me the working directory and the output.
```

The agent typically writes `fib.py` to the sandbox with the ***WriteFile***
tool, runs it with the ***Execute*** tool, and reports the output returned from
the sandbox, `6765`, along with the working directory, `/home/user`.

## Available tools

The ***EnvironmentToolset*** gives the agent the following tools, which operate
on the sandbox workspace:

Tool | Description
---- | -----------
`Execute` | Run shell commands in the sandbox
`ReadFile` | Read a file from the sandbox
`WriteFile` | Create or overwrite a file in the sandbox
`EditFile` | Edit an existing file in the sandbox

## Manage the sandbox lifecycle

How you configure the sandbox lifetime determines whether the agent's
workspace state survives between requests.

### Sandbox start and shutdown

The environment creates the sandbox on the agent's first tool call, so a turn
in which the model calls no tools doesn't start one. The agent reuses the same
sandbox for every later tool call. When the toolset closes, for example when
`adk run` or `adk web` exits or your code calls `runner.close()`, the
environment kills the sandbox. In ADK Python versions earlier than 2.15.0, the
sandbox starts on the agent's first model request instead of its first tool
call.

One ***E2BEnvironment*** instance has one sandbox at a time, and every session
and user of the agent shares it. Files the agent writes in one session are
visible to the agent in any other session. If sessions must not see each
other's files, give each session its own ***E2BEnvironment*** instance, for
example by creating the agent per session in your application, and close that
session's runner when the session ends so the environment kills its sandbox.

### Sandbox lifetime

The `timeout` parameter sets the sandbox lifetime in seconds. The default is
300 seconds. Every command, file read, and file write the agent performs
resets the lifetime to the full `timeout` value, so a sandbox in active use
does not expire because of `timeout`.

If the sandbox expires after a period without tool calls, the next tool call
creates a new sandbox from the same template, with the same environment
variables, and ADK logs a warning. The new sandbox does not contain the files
or installed packages from the expired one, and the tool result doesn't tell
the agent that its workspace was reset. Set `timeout` longer than the idle
periods you expect, for example while a user reads results between requests,
if the agent needs to keep its workspace state. A longer `timeout` also keeps
an idle sandbox running, and billed, for longer.

E2B also caps how long a sandbox can run continuously: 1 hour on the Hobby
plan and 24 hours on the Pro plan. Resetting the lifetime doesn't extend this
cap, so a sandbox in active use is replaced in the same way when it reaches the
cap. For details, see
[Sandbox lifetime](https://docs.e2b.dev/faq/sandbox-lifetime) in the E2B
documentation.

### File paths

With the default `base` template, the agent's working directory in the
sandbox is `/home/user`, the home directory of the sandbox's default `user`
account. The file tools always resolve relative paths under `/home/user`, and
the ***Execute*** tool runs commands in the template's working directory, which
is also `/home/user` for `base`. When the agent writes a file, any missing
parent directories are created.

If you build a custom template, keep `/home/user` as its working directory.
With a different working directory, commands run there while the file tools
still use `/home/user`, so the agent can't run a script it wrote with a
relative path.

## Configuration

The ***E2BEnvironment*** class supports the following parameters:

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `image` | `str` | `"base"` | Name or ID of the E2B template the sandbox is created from. The default is E2B's public `base` template, available to every account. |
| `timeout` | `int` | `300` | Sandbox lifetime in seconds. Reset on every command and file operation. |
| `api_key` | `str` | `None` | E2B API key. When omitted, the environment reads the `E2B_API_KEY` environment variable. |
| `env_vars` | `dict[str, str]` | `None` | Environment variables set inside the sandbox. Commands the agent runs can read them, so don't put values here that the model must not see. |

The following example creates a sandbox from a custom template, with a
longer lifetime and an environment variable:

```python
environment = E2BEnvironment(
    image="my-data-template",
    timeout=900,
    env_vars={"LOG_LEVEL": "DEBUG"},
)
```

To preinstall packages or files, build your own template with the
[E2B template guide](https://docs.e2b.dev/template/quickstart) and pass its
name or ID as `image`. Keep the template's working directory at `/home/user`,
as described in [File paths](#file-paths).

## Limitations

-   All sessions and users of an agent share one sandbox, so they can read and
    change each other's files.
-   When a sandbox expires or reaches E2B's continuous runtime cap, the
    replacement sandbox starts empty. Files and installed packages from the
    previous sandbox are lost, and the agent isn't told.
-   The ***Execute*** tool stops commands that run longer than 30 seconds and
    returns a timeout error to the agent. Long-running commands, such as large
    package installs, can time out.
-   The environment always creates its own sandbox. You can't attach it to an
    existing E2B sandbox by ID.
-   The file tools always use `/home/user` as the working directory, even when
    a custom template sets a different one.
-   Since the sandbox is remote, every operation incurs network latency, and
    the environment requires a valid E2B API key and an internet connection.

## Additional resources

-   [Environment Toolsets](/integrations/environment-toolset/): Learn about the
    tools available to agents in an environment and how to build custom
    environments.
-   [E2BEnvironment source](https://github.com/google/adk-python/blob/main/src/google/adk/integrations/e2b/_e2b_environment.py):
    Review the implementation in ADK Python.
-   [E2B documentation](https://docs.e2b.dev/): Learn about sandboxes,
    templates, and API keys.
