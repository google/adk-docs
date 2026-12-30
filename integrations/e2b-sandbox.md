# E2B sandbox for ADK

Supported in ADKPython v2.16.0

The `E2BEnvironment` class provides a remote workspace backed by an [E2B](https://e2b.dev/) sandbox whose state persists across turns until idle expiration or `close()`. It implements the Agent Development Kit (ADK) `BaseEnvironment` interface so your agents can execute shell commands, read and write files, and install software on demand inside a remote Linux sandbox separate from your local host filesystem. E2B provides the sandbox isolation, not ADK.

You typically pass `E2BEnvironment` to [EnvironmentToolset](/integrations/environment-toolset/) for general file and shell workflows, or to [SkillToolset](/skills/) to run skill scripts remotely.

## Use cases

- **Remote code execution**: Run untrusted or model-generated scripts and shell commands in a remote E2B sandbox instead of on your local machine. E2B provides the sandbox isolation, not ADK. Review E2B's documentation to confirm its isolation model and network access meet your security requirements, and add approval controls if needed because `Execute` runs commands without a confirmation prompt.
- **Data analysis with on-demand packages**: Download datasets, install Python or system packages at runtime, such as with `pip install` or `apt install`, and run analysis scripts in a workspace that persists across turns while active.
- **Remote skill script execution**: Pair `E2BEnvironment` with `SkillToolset` to materialize skill resources and execute bundled scripts inside a remote sandbox.

## Prerequisites

- Python 3.11 or later.
- An [E2B](https://e2b.dev/) account and API key from the [E2B Console](https://console.e2b.dev/?tab=keys).
- An ADK project configured with model credentials, such as a Gemini API key set in `GOOGLE_API_KEY`.

Third-party service

The `E2BEnvironment` class transmits commands, file contents, materialized skill resources, and configured `env_vars` to E2B's external service, which processes them under E2B's terms and privacy policy.

## Installation

Install ADK with the `e2b` extra:

```bash
pip install "google-adk[e2b]"
```

Export your E2B API key to `E2B_API_KEY` instead of hardcoding `api_key` in your source code so `E2BEnvironment` can authenticate automatically:

```bash
export E2B_API_KEY="e2b_your_api_key"
```

## Use with agent

Attach `E2BEnvironment` to a toolset for agent workflows, or manage it directly in async code.

### Use with EnvironmentToolset

Pass an `E2BEnvironment` instance to `EnvironmentToolset` so your agent can run commands and manage files inside the remote sandbox:

```python
from google.adk.agents import Agent
from google.adk.integrations.e2b import E2BEnvironment
from google.adk.tools.environment import EnvironmentToolset

# Configure the environment with a 10-minute idle timeout
environment = E2BEnvironment(timeout=600)

root_agent = Agent(
    model="gemini-flash-latest",
    name="e2b_sandbox_agent",
    instruction=(
        "You have access to a remote Linux sandbox. Use it to download "
        "datasets, install needed Python packages, and run analysis scripts."
    ),
    tools=[EnvironmentToolset(environment=environment)],
)
```

### Use with SkillToolset

To execute bundled [skill](/skills/) scripts inside an E2B sandbox, pass `E2BEnvironment` to `SkillToolset`:

```python
import pathlib

from google.adk.agents import Agent
from google.adk.integrations.e2b import E2BEnvironment
from google.adk.skills import load_skills_from_dir
from google.adk.tools.skill_toolset import SkillToolset

skills = load_skills_from_dir(pathlib.Path(__file__).parent / "skills")

skill_toolset = SkillToolset(
    skills=skills,
    environment=E2BEnvironment(),
)

root_agent = Agent(
    model="gemini-flash-latest",
    name="e2b_skill_agent",
    instruction=(
        "Use your available skills to complete tasks and execute skill "
        "scripts in the remote sandbox."
    ),
    tools=[skill_toolset],
)
```

### Direct environment usage

You can also manage an `E2BEnvironment` directly in async Python code for custom setup, package installation, or file I/O using the `BaseEnvironment` methods `initialize()`, `execute()`, `read_file()`, `read_file_stream()`, `write_file()`, and `close()`, as well as the `working_dir` property. Always call `initialize()` before running operations and `close()` to terminate the sandbox when done:

```python
import asyncio

from google.adk.integrations.e2b import E2BEnvironment


async def run_in_sandbox() -> None:
    env = E2BEnvironment(image="base", timeout=300)
    await env.initialize()
    try:
        await env.execute("pip install pandas")
        result = await env.execute(
            "python -c 'import pandas; print(pandas.__version__)'"
        )
        print(result.stdout)
    finally:
        await env.close()


asyncio.run(run_in_sandbox())
```

## Available tools

When you attach `E2BEnvironment` to `EnvironmentToolset`, ADK exposes the following tools to the agent:

| Tool        | Description                                                         |
| ----------- | ------------------------------------------------------------------- |
| `Execute`   | Run shell commands, installers, and scripts inside the E2B sandbox. |
| `ReadFile`  | Read file contents from the sandbox filesystem.                     |
| `EditFile`  | Perform targeted text replacements in an existing sandbox file.     |
| `WriteFile` | Create or overwrite a file in the sandbox filesystem.               |

## Configuration

Configure `E2BEnvironment` using the following keyword-only parameters:

| Option     | Type                     | Default  | Description                                                            |
| ---------- | ------------------------ | -------- | ---------------------------------------------------------------------- |
| `image`    | `str`                    | `"base"` | E2B template name or ID used to create the sandbox.                    |
| `timeout`  | `int`                    | `300`    | Sandbox time-to-live (TTL) in seconds, reset on every operation.       |
| `api_key`  | `str \| None`            | `None`   | E2B API key. Uses the `E2B_API_KEY` environment variable when omitted. |
| `env_vars` | `dict[str, str] \| None` | `None`   | Environment variables set inside the sandbox.                          |

### Sandbox lifecycle and path handling

- **Automatic keepalive**: One sandbox starts when you call `initialize()`, which `EnvironmentToolset` and `SkillToolset` invoke automatically on the first tool call that uses the environment, and stops when you call `close()`. Every call to `execute()`, `read_file()`, `read_file_stream()`, or `write_file()` resets the sandbox TTL to `timeout` seconds so an active workspace does not expire mid-task.
- **Working directory and path validation**: The `working_dir` property is always `/home/user`. The `read_file()`, `read_file_stream()`, and `write_file()` methods validate relative paths and paths under `/home/user` against directory traversal and raise `ValueError`, which `EnvironmentToolset` surfaces as a tool error response. Explicit absolute paths outside `/home/user`, such as `/tmp/data.csv`, pass through unchanged. Path validation does not resolve symlinks inside the sandbox or restrict shell commands run through `Execute`.
- **Command results and timeouts**: Non-zero exit codes and timed-out commands return an `ExecutionResult` rather than raising an exception. The `timeout` parameter on `E2BEnvironment` sets the sandbox idle TTL, not the per-command timeout: direct `E2BEnvironment.execute()` calls default to `timeout=None`, the `Execute` tool in `EnvironmentToolset` enforces a 30-second command timeout and defaults to truncating `stdout` and `stderr` at 30,000 characters each via `max_output_chars`, and `SkillToolset` uses `script_timeout`, which defaults to 300 seconds. See the [E2BEnvironment.execute() Python API reference](/api-reference/python/google-adk.html#google.adk.integrations.e2b.E2BEnvironment.execute) for return-field details.

## Limitations

- **Volatile state after idle expiration**: If the sandbox stays idle longer than `timeout` seconds, E2B reclaims it. On the next operation, `E2BEnvironment` logs a warning and transparently creates a fresh sandbox from the configured `image`, losing previously installed packages and files.
- **Shared environment scope**: The `E2BEnvironment` class inherits `EnvironmentScope.SHARED` from `BaseEnvironment`. Agent runs sharing the same `E2BEnvironment` instance share one remote sandbox, including its filesystem, running processes, and `env_vars`. In multi-user or multi-session deployments, create separate `E2BEnvironment` instances per user or session, and avoid passing sensitive credentials in `env_vars` when executing untrusted or model-generated code.

## Additional resources

- [Environment Toolsets for ADK](/integrations/environment-toolset/)
- [Skills for ADK agents](/skills/)
- [E2BEnvironment Python API reference](/api-reference/python/google-adk.html#google.adk.integrations.e2b.E2BEnvironment)
- [E2B environment sample agent](https://github.com/google/adk-python/tree/main/contributing/samples/environment_and_skills/e2b_environment)
- [E2B SkillToolset sample agent](https://github.com/google/adk-python/tree/main/contributing/samples/environment_and_skills/e2b_env_skill_toolset)
- [E2B documentation](https://docs.e2b.dev)
- [E2B on GitHub](https://github.com/e2b-dev/E2B)
- [google-adk on PyPI](https://pypi.org/project/google-adk/)
