---
catalog_title: Eurobase
catalog_description: Run shell commands and edit files in isolated EU Linux VM sandboxes
catalog_icon: /integrations/assets/eurobase.svg
catalog_tags: ["code"]
---

# Eurobase environment for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

The `EurobaseEnvironment` class from the [`eurobase`](https://pypi.org/project/eurobase/)
PyPI package implements the ADK `BaseEnvironment` interface on top of
[Eurobase](https://eurobase.dev/products/sandboxes) Linux virtual machines hosted
on European infrastructure. Your agents can run shell commands, install packages,
and read or edit files inside a remote VM instead of on your local host. Eurobase
provides the sandbox isolation, not ADK.

You can pass `EurobaseEnvironment` to
[EnvironmentToolset](/integrations/environment-toolset/) for shell and file
workflows, or to [SkillToolset](/skills/) to execute bundled skill scripts
remotely.

## Use cases

- **Isolated code execution**: Run model-generated scripts, package installs,
  and test suites inside a European Linux VM instead of on the host machine.
  Review Eurobase's documentation to confirm its isolation model and network
  policies fit your security requirements, and add confirmation controls where
  needed because `Execute` runs commands without a prompt.
- **Controlled network egress**: Restrict outbound network access from the VM
  with `egress_mode="closed"` or `egress_mode="allowlist"` and an explicit
  `allowed_domains` list.
- **Resumable agent workspaces**: Set `on_exit="stop"` to preserve files outside
  `/tmp` for up to 30 days and reattach in a later run with `sandbox_id`.

## Prerequisites

- Python 3.11 or later.
- A [Eurobase](https://eurobase.dev/) account and a workspace sandbox key
  (`ebw_...`), which only the workspace owner can create in the dashboard under
  **Sandboxes > Keys > Create key**.
- Model credentials configured for ADK, such as a Gemini API key in
  `GOOGLE_API_KEY`.

!!! note "Third-party service"
    The `EurobaseEnvironment` class transmits commands, file contents,
    materialized skill resources, and configured `env` values to Eurobase's
    external service, which processes them under Eurobase's terms and privacy
    policy.

## Installation

Install `eurobase` with the `google-adk` extra:

```bash
pip install "eurobase[google-adk]"
```

Export your Eurobase sandbox key and model key in the host environment instead
of hardcoding them in source code or prompts:

```bash
export EUROBASE_API_KEY="ebw_your_sandbox_key"
export GOOGLE_API_KEY="your_gemini_api_key"
```

## Use with agent

Pass a `EurobaseEnvironment` instance to `EnvironmentToolset` or `SkillToolset`,
or call its `BaseEnvironment` methods directly in async Python code.

### Use with EnvironmentToolset

Use `EurobaseEnvironment` as an async context manager around `InMemoryRunner` so
closing retries any failed cleanup and surfaces remaining errors:

```python
import asyncio

from eurobase.google_adk import EurobaseEnvironment
from google.adk.agents import Agent
from google.adk.runners import InMemoryRunner
from google.adk.tools.environment import EnvironmentToolset


async def main() -> None:
    environment = EurobaseEnvironment(size="m")
    root_agent = Agent(
        model="gemini-flash-latest",
        name="eurobase_sandbox_agent",
        instruction=(
            "Write code, run tests with python3, and inspect failures inside "
            "the sandbox workspace."
        ),
        tools=[EnvironmentToolset(environment=environment)],
    )
    async with environment, InMemoryRunner(
        agent=root_agent, app_name="eurobase_coding"
    ) as runner:
        await runner.run_debug(
            "Create hello.py that prints 'hello from the EU' and run it with python3."
        )


if __name__ == "__main__":
    asyncio.run(main())
```

### Use with SkillToolset

To execute bundled [skill](/skills/) scripts inside a Eurobase sandbox, pass
`EurobaseEnvironment` to `SkillToolset`:

```python
from eurobase.google_adk import EurobaseEnvironment
from google.adk.agents import Agent
from google.adk.skills import models
from google.adk.tools.skill_toolset import SkillToolset

check_skill = models.Skill(
    frontmatter=models.Frontmatter(
        name="python-check",
        description="Run a Python check script inside the remote sandbox.",
    ),
    instructions="Run scripts/check.py with python3 and report its output.",
    resources=models.Resources(
        scripts={
            "check.py": models.Script(
                src=(
                    "import platform\n"
                    "print(platform.system(), platform.python_version())\n"
                )
            ),
        },
    ),
)

environment = EurobaseEnvironment(
    size="m",
    egress_mode="allowlist",
    allowed_domains=["pypi.org", "files.pythonhosted.org"],
)

root_agent = Agent(
    model="gemini-flash-latest",
    name="eurobase_skill_agent",
    instruction=(
        "Use your available skills to complete tasks and execute skill "
        "scripts in the remote sandbox."
    ),
    tools=[SkillToolset(skills=[check_skill], environment=environment)],
)
```

### Direct environment usage

You can also manage `EurobaseEnvironment` directly in async Python using
`initialize()`, `execute()`, `read_file()`, `write_file()`, and `close()`:

```python
import asyncio

from eurobase.google_adk import EurobaseEnvironment


async def run_in_sandbox() -> None:
    async with EurobaseEnvironment(size="s") as env:
        await env.initialize()
        await env.write_file("hello.py", "print('hello from the EU')\n")
        result = await env.execute("python3 hello.py")
        print(result.exit_code, result.stdout)


asyncio.run(run_in_sandbox())
```

## Available tools

When you attach `EurobaseEnvironment` to `EnvironmentToolset`, ADK exposes the
following tools to the agent:

| Tool | Description |
| :--- | :--- |
| `Execute` | Run shell commands, installers, and scripts inside the Eurobase VM. |
| `ReadFile` | Read file contents from the sandbox filesystem. |
| `EditFile` | Perform targeted text replacements in an existing sandbox file. |
| `WriteFile` | Create or overwrite a file in the sandbox filesystem (parent directories are created automatically). |

## Configuration

Configure `EurobaseEnvironment` with keyword-only parameters. Passing
`sandbox_id` cannot be combined with any of the six creation options (`size`,
`egress_mode`, `allowed_domains`, `timeout_minutes`, `idle_minutes`, or `name`):

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `size` | `"s"`, `"m"`, `"l"`, `"xl"`, or `None` | `None` (uses `"m"` on create) | VM size (`s`: 2 vCPU / 1.5 GB, `m`: 3 vCPU / 3.3 GB, `l`: 4 vCPU / 7.3 GB, `xl`: 4 vCPU / 11.3 GB). Creation-only. |
| `egress_mode` | `"open"`, `"allowlist"`, `"closed"`, or `None` | `None` (server default `"open"`) | Outbound network mode (`open` allows internet except email ports 25, 465, 587; `allowlist` requires `allowed_domains`). Creation-only. |
| `allowed_domains` | `Sequence[str]` or `None` | `None` | Allowed HTTP/HTTPS host patterns when `egress_mode="allowlist"` (up to 100 entries). Creation-only. |
| `env` | `Mapping[str, str]` or `None` | `None` | Environment variables passed to the sandbox and commands. |
| `timeout_minutes` | `int` or `None` | `None` (server default 60) | Maximum sandbox lifetime in minutes (positive integer; max 24 hours). Creation-only. |
| `idle_minutes` | `int` or `None` | `None` (server default 15) | Idle auto-stop window in minutes (5 to 60). Creation-only. |
| `name` | `str` or `None` | `None` | Display name shown in the Eurobase dashboard. Creation-only. |
| `sandbox_id` | `str` or `None` | `None` | Existing sandbox ID (`sbx_...`) to reattach to instead of creating a new VM. |
| `working_dir` | `str` or `os.PathLike[str]` | `"/workspace"` | Absolute POSIX working directory for commands and relative file paths. |
| `start_timeout_s` | `float` | `600.0` | Seconds to wait for the VM to enter the running state. |
| `on_exit` | `"delete"`, `"stop"`, `"keep"`, or `None` | `None` (`"delete"` on create, `"keep"` with `sandbox_id`) | Cleanup action on `close()`. Setting `"stop"` preserves files outside `/tmp` for 30 days. |
| `api_key` | `str` or `None` | `None` | Eurobase sandbox key. Uses `EUROBASE_API_KEY` when omitted, and is never stored in ADK session or pickled state. |
| `api_url` | `str` or `None` | `None` | Optional custom Eurobase API base URL. |
| `http_client` | `httpx.AsyncClient` or `None` | `None` | Optional caller-managed `httpx.AsyncClient` instance for API requests. |

### Sandbox lifecycle and path handling

- **Lazy allocation**: Constructing `EurobaseEnvironment` does not allocate a
  VM. Calling `initialize()`, or letting `EnvironmentToolset` run its first tool
  call, starts or reattaches the sandbox and waits until it is running.
- **Stop and resume**: Pass `on_exit="stop"` to preserve files outside `/tmp`
  for 30 days and save `environment.sandbox_id` for a later run with
  `EurobaseEnvironment(sandbox_id=...)`. Reattaching defaults to
  `on_exit="keep"`; pass `on_exit="stop"` or `on_exit="delete"` to stop or
  delete it when that run ends.
- **Path validation**: Relative paths and paths under `working_dir` are
  normalized and rejected with `ValueError` if they escape `working_dir` (for
  example `../secret` fails, while `a/../b` resolves to `/workspace/b`).
  Explicit absolute paths outside `working_dir`, such as `/tmp/data.csv`, pass
  through unchanged. Path validation does not resolve symlinks inside the VM or
  restrict shell commands run via `Execute`.
- **Command results and timeouts**: Standard output and standard error arrive
  together in `ExecutionResult.stdout` in write order (Eurobase caps the stream
  buffer at 8 MiB, and ADK's `Execute` tool separately truncates `stdout` and
  `stderr` at 30,000 characters each via `max_output_chars`). The `Execute` tool
  in `EnvironmentToolset` enforces a 30-second timeout; direct `execute()` calls
  default to Eurobase's 3,600-second limit when `timeout=None` and round
  positive timeouts up to whole seconds (up to 86,400 seconds). Because Eurobase
  reports both timeout and manual termination as killed, a killed command with a
  timeout set reports `timed_out=True`.

## Limitations

- **VM startup latency**: Eurobase allocates a full Linux virtual machine rather
  than a warm container. Allow 1 to 2 minutes for first-call startup, so this
  environment fits multi-step coding or repository tasks better than single
  sub-second snippets.
- **Shared environment scope**: All sessions using the same
  `EurobaseEnvironment` instance share one sandbox filesystem, running
  processes, and environment variables. Create a separate instance for each
  isolated user or session, and avoid passing sensitive credentials in `env`
  when running untrusted code.
- **Unsupported features**: This environment does not expose PTYs, forwarded
  ports, host volume mounts, or manual region selection, and the default VM
  image provides `python3` rather than a `python` alias.

## Additional resources

- [Environment Toolsets for ADK](/integrations/environment-toolset/)
- [Skills for ADK agents](/skills/)
- [Eurobase sandboxes documentation](https://eurobase.dev/docs/sandboxes)
- [eurobase on PyPI](https://pypi.org/project/eurobase/)
