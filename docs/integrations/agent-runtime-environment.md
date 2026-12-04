---
catalog_title: Agent Runtime Environment
catalog_description: Run shell commands and remote browsers in isolated cloud sandboxes
catalog_icon: /integrations/assets/agent-platform.svg
catalog_tags: ["code", "google"]
---

# Agent Runtime Environment for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-preview">Experimental</span>
</div>

The Agent Runtime Environment integration (`google.adk.integrations.vmaas`)
connects your Agent Development Kit (ADK) agent to managed sandboxes hosted in
[Google Cloud Agent Runtime](https://cloud.google.com/vertex-ai/generative-ai/docs/agent-engine/overview).
You can use this integration to give an agent either a persistent remote Linux
shell workspace or a remote Chromium browser without running untrusted code or
browser automation on your local machine (see [Limitations](#limitations) for
per-user isolation guidance).

The module provides two sandbox backends and a low-level client:

- **Shell workspaces with `AgentEngineEnvironment`**: Implements
  `BaseEnvironment` on top of a managed Agent Runtime shell sandbox with an
  isolated Linux container and persistent filesystem. Pair it with the
  [Environment Toolset](/integrations/environment-toolset/) to give an agent
  shell command execution and file tools.
- **Remote browser control with `AgentEngineSandboxComputer`**: Implements
  `BaseComputer` on top of an Agent Runtime Computer Use sandbox. Pair it with
  `ComputerUseToolset` to let a computer-use model navigate, click, type, and
  capture screenshots in a hosted browser.
- **Direct browser protocol access with `SandboxClient`**: Provides a low-level
  Chrome DevTools Protocol (CDP) client that sends browser commands through the
  Agent Platform SDK.

If you only need inline execution of model-generated code blocks rather than
shell tools or remote browser automation, use the
[Agent Runtime Code Execution tool](/integrations/code-exec-agent-runtime/)
(`AgentEngineSandboxCodeExecutor`) instead.

!!! example "Experimental and Preview"

    The `AgentEngineEnvironment` class is an experimental release gated by the
    `AGENT_ENGINE_SANDBOX_ENVIRONMENT` feature flag, which is enabled by
    default. The `ComputerUseToolset` and Gemini Computer Use models are also in
    Preview. These features may have limitations and are not recommended for
    production use.

## Use cases

- **Isolated shell and script execution**: Run agent-generated scripts, builds,
  and file operations inside a managed Linux sandbox container in your Google
  Cloud project instead of on your local host.
- **Persistent workspaces across pauses**: Keep files between turns and pause
  the sandbox when idle so you stop consuming compute while preserving the
  filesystem for the next run.
- **Hosted browser automation**: Automate multi-step web workflows inside a
  managed remote browser with per-session auto-created sandboxes and automatic
  access token refresh.

## Prerequisites

- Python 3.11 or later with ADK Python installed (`v2.13.0` or later for
  `AgentEngineEnvironment`; `v2.15.0` or later for pickling an environment
  after use).
- A Google Cloud project with the Agent Platform API
  (`aiplatform.googleapis.com`) enabled.
- Authentication configured with
  [Application Default Credentials](https://cloud.google.com/docs/authentication/provide-credentials-adc)
  (`gcloud auth application-default login`) or a service account that has
  permissions to create and manage Agent Runtime resources and sandboxes, such
  as `roles/aiplatform.user`. See
  [Connect to Google Cloud and Agent Platform](/get-started/google-cloud/).
- For `AgentEngineSandboxComputer`: a service account with the
  `roles/iam.serviceAccountTokenCreator` role to generate sandbox access tokens,
  and a Gemini model that supports [Computer Use](/integrations/computer-use/).

## Installation

Install ADK with the `gcp` extra, which installs the Agent Platform SDK
(`google-cloud-agentplatform[agent_engines]`):

```bash
pip install "google-adk[gcp]"
```

## Use with agent

Choose `AgentEngineEnvironment` with `EnvironmentToolset` for shell and file
workflows, or `AgentEngineSandboxComputer` with `ComputerUseToolset` for remote
browser automation.

### Shell workspace with `AgentEngineEnvironment`

Create an `AgentEngineEnvironment` and pass it to `EnvironmentToolset`. The
toolset initializes the sandbox lazily on the first tool call.

```python
from google.adk.agents import Agent
from google.adk.integrations.vmaas import AgentEngineEnvironment
from google.adk.tools.environment import EnvironmentToolset

environment = AgentEngineEnvironment(
    project_id="my-project",
    location="us-central1",
    agent_engine_name=(
        "projects/my-project/locations/us-central1/reasoningEngines/1234"
    ),
)

root_agent = Agent(
    model="gemini-flash-latest",
    name="sandbox_worker",
    description="An agent that runs code in a remote sandbox.",
    instruction=(
        "You have a Linux sandbox with a persistent filesystem. Use it to "
        "write files, run scripts, and verify outputs."
    ),
    tools=[EnvironmentToolset(environment=environment)],
)
```

Passing `agent_engine_name` is optional, but recommended for any agent that
starts more than once. Sandbox templates belong to an Agent Runtime resource, so
reusing one `agent_engine_name` lets subsequent runs reuse the existing shell
template instead of waiting to create a new template.

For a complete runnable agent, see the
[AgentEngineEnvironment sample](https://github.com/google/adk-python/tree/main/contributing/samples/environment_and_skills/agent_engine_environment).

### Remote browser with `AgentEngineSandboxComputer`

Create an `AgentEngineSandboxComputer` and pass it to `ComputerUseToolset`. Each
agent session gets its own remote browser sandbox, or you can attach to an
existing sandbox with `sandbox_name`.

```python
from google.adk.agents import Agent
from google.adk.integrations.vmaas import AgentEngineSandboxComputer
from google.adk.tools.computer_use.computer_use_toolset import ComputerUseToolset

computer = AgentEngineSandboxComputer(
    project_id="my-project",
    location="us-central1",
    service_account_email="sa@my-project.iam.gserviceaccount.com",
)

root_agent = Agent(
    model="gemini-2.5-computer-use-preview-10-2025",
    name="sandbox_browser_agent",
    description="An agent that operates a remote browser in an Agent Runtime sandbox.",
    instruction="Use the browser tools to navigate web pages and complete user tasks.",
    tools=[ComputerUseToolset(computer=computer)],
)
```

For supported Computer Use models and browser tool details, see
[Computer Use](/integrations/computer-use/) and the
[AgentEngineSandboxComputer sample](https://github.com/google/adk-python/tree/main/contributing/samples/integrations/sandbox_computer_use).

## Available tools

When you pair `AgentEngineEnvironment` with `EnvironmentToolset`, the agent
receives the following tools:

Tool | Description
---- | -----------
`Execute` | Run a shell command in the sandbox working directory (`/workspace`)
`ReadFile` | Read file contents from the sandbox filesystem
`WriteFile` | Create or overwrite a file in the sandbox, creating missing parent directories
`EditFile` | Apply targeted text edits to an existing file in the sandbox

When you pair `AgentEngineSandboxComputer` with `ComputerUseToolset`, the agent
receives browser automation tools for opening the browser, capturing
screenshots, navigating to URLs, searching, clicking, hovering, typing text,
scrolling, waiting, pressing key combinations, dragging and dropping, and moving
back or forward in browser history.

The `google.adk.integrations.vmaas` module exports the following classes:

Symbol | Description
------ | -----------
`AgentEngineEnvironment` | `BaseEnvironment` backend for persistent Agent Runtime shell sandboxes
`AgentEngineSandboxComputer` | `BaseComputer` backend for Agent Runtime Computer Use browser sandboxes
`SandboxClient` | Low-level CDP client for sending browser commands to a Computer Use sandbox

## How it works

Understanding how ADK provisions templates, pauses sandboxes, and scopes
sessions helps you avoid cold-start delays and unexpected state loss.

### Shell sandbox lifecycle (`AgentEngineEnvironment`)

1. **Template reuse**: Every shell sandbox is created from a shell sandbox
   template under an Agent Runtime resource. On first use, ADK searches the
   configured Agent Runtime for an active ADK shell template and creates one
   only if none exists. Creating a new template takes significantly longer
   (often several minutes) than creating a sandbox from an existing template.
2. **Lazy creation**: Calling `initialize()` creates one sandbox for the
   environment instance. The `EnvironmentToolset` calls `initialize()` on the
   first tool call, so an agent that never invokes an environment tool creates
   no sandbox. Repeated calls to `initialize()` are no-ops, and concurrent calls
   create a single sandbox.
3. **Pause and automatic resume**: Calling `close()` pauses the sandbox instead
   of deleting it, keeping its files while stopping compute usage. When
   `Runner.close()` shuts down the toolset, it closes the environment and pauses
   the sandbox. The next `initialize()` call resumes the paused sandbox. If a
   command arrives while the sandbox is paused (for example, paused by another
   process or the service), ADK waits until the sandbox resumes and retries the
   command automatically.
4. **Commands, timeouts, and paths**: The `execute()` method returns an
   `ExecutionResult` with `stdout`, `stderr`, `exit_code`, and `timed_out`. A
   non-zero exit code returns normally instead of raising an exception so the
   agent can inspect the error and recover. By default, `EnvironmentToolset`
   sets a 30-second command timeout. To stay below the sandbox service's upper
   timeout limit, `AgentEngineEnvironment` lowers any explicit timeout above
   570 seconds to 570 seconds and defers to the service default when no timeout
   is specified. Relative file paths resolve against `/workspace`, which
   `working_dir` returns even before initialization.

### Browser sandbox lifecycle (`AgentEngineSandboxComputer`)

The `ComputerUseToolset` calls `prepare(tool_context)` before each browser
action and serializes concurrent calls on the computer instance. Each session
(keyed by app name, user ID, and session ID) receives its own browser sandbox,
unless you pass an explicit `sandbox_name` to attach to a pre-existing sandbox.
Bearer access tokens are cached on the computer instance rather than in session
state and refreshed automatically 60 seconds before their 3,600-second expiry.
Calling `close()` is a no-op and leaves sandbox cleanup to the service's time to
live (TTL), so browser state can survive restarts within the TTL window without
pausing the sandbox.

## Advanced usage

### Continue shell work in a later process

After `initialize()` runs, `environment.sandbox_name` holds the resource name of
the sandbox. Save that name and pass it to a later process with `sandbox_name`
to resume the same sandbox and keep its files.

```python
from google.adk.integrations.vmaas import AgentEngineEnvironment


async def run_and_remember(store: dict[str, str]) -> None:
    environment = AgentEngineEnvironment(
        project_id="my-project",
        sandbox_name=store.get("sandbox_name"),
    )
    await environment.initialize()
    await environment.write_file("notes.txt", "step one done")
    if environment.sandbox_name is not None:
        store["sandbox_name"] = environment.sandbox_name
    await environment.close()
```

An environment never silently replaces a sandbox you explicitly named with
`sandbox_name`. If that sandbox has expired or been deleted, `initialize()`
raises `RuntimeError` so your application can detect the lost state and create a
fresh sandbox if appropriate.

### Direct CDP access with `SandboxClient`

For custom browser automation outside `ComputerUseToolset`, you can instantiate
`SandboxClient(vertexai_client, sandbox, access_token)` directly. The client
exposes high-level browser helpers (`navigate`, `click_at`, `hover_at`,
`type_text`, `type_text_at`, `scroll_at`, `go_back`, `go_forward`,
`key_combination`, `drag_and_drop`, `get_screenshot`, `get_current_url`,
`health_check`, and `update_access_token`) as well as raw CDP methods
(`make_cdp_request` and `make_cdp_batch_request`).

## Configuration

### `AgentEngineEnvironment` options

Configure `AgentEngineEnvironment` with the following keyword-only parameters:

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `project_id` | `str \| None` | `None` | Google Cloud project ID for the Agent Runtime and sandbox. Defaults to your Application Default Credentials project. |
| `location` | `str` | `"us-central1"` | Google Cloud region where Agent Runtime sandboxes are available. |
| `agent_engine_name` | `str \| None` | `None` | Full Agent Runtime resource name (`projects/{project}/locations/{location}/reasoningEngines/{id}`) to own the template and sandbox. If `None`, a new Agent Runtime is created on first use. |
| `sandbox_name` | `str \| None` | `None` | Existing shell sandbox resource name (`projects/{project}/locations/{location}/reasoningEngines/{id}/sandboxEnvironments/{id}`) to attach to instead of creating one. |
| `sandbox_template_name` | `str \| None` | `None` | Shell sandbox template resource name (`projects/{project}/locations/{location}/reasoningEngines/{id}/sandboxEnvironmentTemplates/{id}`) to create the sandbox from. The template's parent Agent Runtime takes precedence over `agent_engine_name`. |
| `sandbox_ttl_seconds` | `int \| None` | `None` | Time to live in seconds for a created sandbox, including paused time. Uses the service default when `None`. |
| `vertexai_client` | `agentplatform.Client \| None` | `None` | Preconfigured Agent Platform client to reuse across environments. Created lazily from `project_id` and `location` when `None`. |

Passing a custom `vertexai_client` prevents `AgentEngineEnvironment` from being
pickled (for example, when deploying an agent). Pass `project_id` and `location`
instead if you need a serializable environment.

### `AgentEngineSandboxComputer` options

Configure `AgentEngineSandboxComputer` with the following keyword-only
parameters:

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `project_id` | `str \| None` | `None` | Google Cloud project ID. Defaults to your Application Default Credentials project. |
| `location` | `str` | `"us-central1"` | Google Cloud region for the Agent Runtime and sandbox. |
| `service_account_email` | `str \| None` | `None` | Service account email with `roles/iam.serviceAccountTokenCreator` used to generate sandbox access tokens. Falls back to the Application Default Credentials service account when `None`. |
| `sandbox_name` | `str \| None` | `None` | Existing Computer Use sandbox resource name for bring-your-own-sandbox (BYOS) mode. Extracts the parent Agent Runtime automatically. |
| `sandbox_template_name` | `str \| None` | `None` | Sandbox template resource name for creating new browser sandboxes. |
| `sandbox_snapshot_name` | `str \| None` | `None` | Sandbox snapshot resource name (`.../sandboxEnvironmentSnapshots/{id}`) for restoring saved browser sandbox state. |
| `sandbox_ttl_seconds` | `int` | `3600` | Configured TTL value stored on the instance in seconds. As of ADK Python `v2.16.0`, this parameter is not forwarded during sandbox creation, so the service default TTL applies. |
| `search_engine_url` | `str` | `"https://www.google.com"` | URL opened when the agent invokes the `search` tool. |
| `vertexai_client` | `agentplatform.Client \| None` | `None` | Preconfigured Agent Platform client. Created lazily from `project_id` and `location` when `None`. |

## Limitations

- **Shared shell sandbox per environment instance**: Each
  `AgentEngineEnvironment` instance owns a single sandbox, so all sessions using
  that instance share the same filesystem. Create a separate environment
  instance per user or session when files must stay isolated.
- **File size and output limits**: The `write_file()` method base64-encodes
  content into shell commands, splits files larger than about 72 KB into chunks
  written to a temporary file and atomically renamed into place, and rejects
  files larger than 64 MiB with `ValueError`. The sandbox service rejects
  command responses larger than about 2 MB, so redirect large command output to
  a file. Reading files larger than 1 MiB happens in 1 MiB slices.
- **Cold-start latency**: The first command sent to a new or resumed shell
  sandbox incurs additional delay while routing initializes; subsequent
  commands avoid this initialization overhead.
- **TTL applies while paused**: A paused shell sandbox still counts toward its
  time to live. If an environment-owned sandbox expires while paused, the next
  `initialize()` call logs a warning and creates a new empty sandbox.
- **No outbound internet in default shell sandboxes**: The default shell sandbox
  has no internet access, so scripts cannot download external data or install
  packages from public registries at runtime.
- **Computer Use sandbox constraints**: The `AgentEngineSandboxComputer` screen
  size is fixed at `1280x720`, and its in-memory session-to-sandbox mapping
  remembers up to 1,024 sessions per server process. In a multi-instance
  deployment, another server instance creates a separate sandbox for the same
  session. Always drive `AgentEngineSandboxComputer` through
  `ComputerUseToolset` so `prepare()` binds the session before each tool call.

## Additional resources

- [Environment Toolsets for ADK](/integrations/environment-toolset/)
- [Gemini API Computer Use tool for ADK](/integrations/computer-use/)
- [Agent Runtime Code Execution tool for ADK](/integrations/code-exec-agent-runtime/)
- [Agent Runtime overview](https://cloud.google.com/vertex-ai/generative-ai/docs/agent-engine/overview)
- [Agent Runtime Code Execution overview](https://cloud.google.com/vertex-ai/generative-ai/docs/agent-engine/code-execution/overview)
- [ADK Python `google.adk.integrations.vmaas` API reference](/api-reference/python/google-adk.html#module-google.adk.integrations.vmaas)
- [AgentEngineEnvironment sample agent (Python)](https://github.com/google/adk-python/tree/main/contributing/samples/environment_and_skills/agent_engine_environment)
- [AgentEngineSandboxComputer sample agent (Python)](https://github.com/google/adk-python/tree/main/contributing/samples/integrations/sandbox_computer_use)
