# Agent Runtime Environment for ADK

Supported in ADKPython v2.13.0Experimental

The Agent Runtime Environment integration (`google.adk.integrations.vmaas`) connects your Agent Development Kit (ADK) agent to managed sandboxes hosted in [Agent Runtime](https://cloud.google.com/vertex-ai/generative-ai/docs/agent-engine/overview) on Google Cloud Agent Platform. You can use this integration to give an agent either a persistent remote Linux shell workspace or a remote Chromium browser without running untrusted code or browser automation on your local machine. See [Limitations](#limitations) for per-user isolation guidance.

The module provides two sandbox backends and a low-level client. Choose the option that matches your agent task:

| Task                                                                    | Class                        | Pair with                                                                        |
| ----------------------------------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------- |
| Run shell commands and manage files in a persistent Linux container     | `AgentEngineEnvironment`     | [Environment Toolset](/integrations/environment-toolset/) (`EnvironmentToolset`) |
| Automate a hosted Chromium browser with clicks, typing, and screenshots | `AgentEngineSandboxComputer` | [Computer Use](/integrations/computer-use/) (`ComputerUseToolset`)               |
| Send raw Chrome DevTools Protocol (CDP) commands to a browser sandbox   | `SandboxClient`              | Custom client code using the Agent Platform SDK                                  |

If you only need inline execution of model-generated code blocks rather than shell tools or remote browser automation, use the [Agent Runtime Code Execution tool](/integrations/code-exec-agent-runtime/) (`AgentEngineSandboxCodeExecutor`) instead.

Experimental and Preview

The `AgentEngineEnvironment` class is an experimental release gated by the `AGENT_ENGINE_SANDBOX_ENVIRONMENT` feature flag, which is enabled by default. The `ComputerUseToolset` and Gemini Computer Use models are also in Preview. These features have limitations. Do not use them in production. See the Google Cloud [launch stage descriptions](https://cloud.google.com/products#product-launch-stages).

## Use cases

- **Isolated shell and script execution**: Run agent-generated scripts, builds, and file operations inside a managed Linux sandbox container in your Google Cloud project instead of on your local host.
- **Persistent workspaces across pauses**: Keep files between turns and pause the sandbox when idle to stop active compute usage while preserving the filesystem for the next run.
- **Hosted browser automation**: Automate multi-step web workflows inside a managed remote browser with per-session auto-created sandboxes and automatic access token refresh.

## Prerequisites

- Python 3.11 or later with ADK Python `v2.13.0` or later installed for `AgentEngineEnvironment`, or `v2.15.0` or later to pickle an environment after use.
- A Google Cloud project with the Agent Platform API (`aiplatform.googleapis.com`) enabled.
- Authentication configured with [Application Default Credentials](https://cloud.google.com/docs/authentication/provide-credentials-adc) (`gcloud auth application-default login`) or a service account that has permissions to create and manage Agent Runtime resources and sandboxes, such as `roles/aiplatform.user`. See [Connect to Google Cloud and Agent Platform](/get-started/google-cloud/).
- For `AgentEngineSandboxComputer`: a service account with the `roles/iam.serviceAccountTokenCreator` role (scoped to that service account rather than the entire project) to generate sandbox access tokens, and a Gemini model that supports [Computer Use](/integrations/computer-use/).

## Installation

Install ADK with the `gcp` extra, which installs the Agent Platform SDK (`google-cloud-agentplatform[agent_engines]`):

```bash
pip install "google-adk[gcp]"
```

## Use with agent

Choose `AgentEngineEnvironment` with `EnvironmentToolset` for shell and file workflows, or `AgentEngineSandboxComputer` with `ComputerUseToolset` for remote browser automation.

### Shell workspace with `AgentEngineEnvironment`

Create an `AgentEngineEnvironment` and pass it to `EnvironmentToolset`. The toolset initializes the sandbox lazily on the first tool call.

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

Passing `agent_engine_name` is optional, but pass it for any agent that starts more than once. Sandbox templates belong to an Agent Runtime resource, so reusing one `agent_engine_name` lets subsequent runs reuse the existing shell template instead of waiting to create a new template.

For a complete runnable agent, see the [AgentEngineEnvironment sample](https://github.com/google/adk-python/tree/main/contributing/samples/environment_and_skills/agent_engine_environment).

### Remote browser with `AgentEngineSandboxComputer`

Create an `AgentEngineSandboxComputer` and pass it to `ComputerUseToolset`. Each agent session gets its own remote browser sandbox, or you can attach to an existing sandbox with `sandbox_name`.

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

For supported Computer Use models and browser tool details, see [Computer Use](/integrations/computer-use/) and the [AgentEngineSandboxComputer sample](https://github.com/google/adk-python/tree/main/contributing/samples/integrations/sandbox_computer_use).

## Available tools

This integration provides sandbox backends rather than standalone tools:

- Pair `AgentEngineEnvironment` with [Environment Toolset](/integrations/environment-toolset/#file-operations) to expose `Execute`, `ReadFile`, `WriteFile`, and `EditFile` in the remote sandbox.
- Pair `AgentEngineSandboxComputer` with [Computer Use](/integrations/computer-use/) (`ComputerUseToolset`) to expose hosted Chromium browser automation tools, including navigation, clicking, typing, scrolling, waiting, searching, and screenshots.

## How it works

Understanding how ADK provisions templates, pauses sandboxes, and scopes sessions helps you avoid cold-start delays and unexpected state loss.

### Shell sandbox lifecycle (`AgentEngineEnvironment`)

1. **Template reuse**: Agent Runtime creates each shell sandbox from a shell sandbox template under an Agent Runtime resource. On first use, ADK searches the configured Agent Runtime for an active ADK shell template and creates one only if none exists. Creating a new template takes significantly longer, often several minutes, than creating a sandbox from an existing template.
1. **Lazy creation**: Calling `initialize()` creates one sandbox for the environment instance. The `EnvironmentToolset` calls `initialize()` on the first tool call, so an agent that never invokes an environment tool creates no sandbox.
1. **Pause and automatic resume**: Calling `close()` pauses the sandbox instead of deleting it, keeping its files while stopping active compute usage. When `Runner.close()` shuts down the toolset, it closes the environment and pauses the sandbox. The next `initialize()` call resumes the paused sandbox. If a command arrives while another process or the service has paused the sandbox, ADK waits until the sandbox resumes and retries the command automatically.
1. **Timeouts and working directory**: The `EnvironmentToolset` sets a 30-second timeout on `Execute` commands. When you call `AgentEngineEnvironment.execute()` directly, ADK caps explicit timeouts at 570 seconds to stay below the sandbox service's upper limit and defers to the service default when you do not specify a timeout. Relative file paths resolve against `/workspace`, which `working_dir` returns, and in ADK Python `v2.16.0` or later, relative or `/workspace`-prefixed paths that escape `/workspace` with `..` raise `ValueError` (explicit absolute paths outside `/workspace` and shell commands run via `Execute` can still access other paths inside the sandbox container).

### Browser sandbox lifecycle (`AgentEngineSandboxComputer`)

The `ComputerUseToolset` calls `prepare(tool_context)` before each browser action and serializes concurrent calls on the computer instance. Each session, keyed by app name, user ID, and session ID, receives its own browser sandbox, unless you pass an explicit `sandbox_name` to attach to a pre-existing sandbox. Calling `close()` is a no-op and leaves sandbox cleanup to the service's time to live (TTL), so browser state can survive restarts within the TTL window without pausing the sandbox.

## Advanced usage

### Continue shell work in a later process

After `initialize()` runs, `environment.sandbox_name` holds the resource name of the sandbox. Save that name and pass it to a later process with `sandbox_name` to resume the same sandbox and keep its files.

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

An environment never silently replaces a sandbox you explicitly named with `sandbox_name`. If that sandbox has expired or been deleted, `initialize()` raises `RuntimeError` so your application can detect the lost state and create a fresh sandbox if appropriate.

### Direct CDP access with `SandboxClient`

For custom browser automation outside `ComputerUseToolset`, import `SandboxClient` from `google.adk.integrations.vmaas` and instantiate `SandboxClient(vertexai_client, sandbox, access_token)` directly to send browser helper calls or raw Chrome DevTools Protocol (CDP) requests. Pass an Agent Platform SDK `SandboxEnvironment` object for `sandbox` rather than a string resource name. See the [`google.adk.integrations.vmaas` API reference](/api-reference/python/google-adk.html#module-google.adk.integrations.vmaas) for available methods.

## Configuration

### `AgentEngineEnvironment` options

Configure `AgentEngineEnvironment` with the following keyword-only parameters:

| Option                  | Type                           | Default         | Description                                                                                                                                                                                                                                        |
| ----------------------- | ------------------------------ | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `project_id`            | `str \| None`                  | `None`          | Google Cloud project ID for the Agent Runtime and sandbox. Defaults to your Application Default Credentials project.                                                                                                                               |
| `location`              | `str`                          | `"us-central1"` | Google Cloud region where Agent Runtime sandboxes are available.                                                                                                                                                                                   |
| `agent_engine_name`     | `str \| None`                  | `None`          | Full Agent Runtime resource name (`projects/{project}/locations/{location}/reasoningEngines/{id}`) to own the template and sandbox. If `None`, ADK creates a new Agent Runtime on first use.                                                       |
| `sandbox_name`          | `str \| None`                  | `None`          | Existing shell sandbox resource name (`projects/{project}/locations/{location}/reasoningEngines/{id}/sandboxEnvironments/{id}`) to attach to instead of creating one.                                                                              |
| `sandbox_template_name` | `str \| None`                  | `None`          | Shell sandbox template resource name (`projects/{project}/locations/{location}/reasoningEngines/{id}/sandboxEnvironmentTemplates/{id}`) to create the sandbox from. The template's parent Agent Runtime takes precedence over `agent_engine_name`. |
| `sandbox_ttl_seconds`   | `int \| None`                  | `None`          | Time to live in seconds for a created sandbox, including paused time. Uses the service default when `None`.                                                                                                                                        |
| `vertexai_client`       | `agentplatform.Client \| None` | `None`          | Preconfigured Agent Platform client to reuse across environments. ADK creates a client lazily from `project_id` and `location` when `None`.                                                                                                        |

Passing a custom `vertexai_client` prevents `AgentEngineEnvironment` from being pickled, such as when deploying an agent. Pass `project_id` and `location` instead if you need a serializable environment.

### `AgentEngineSandboxComputer` options

Configure `AgentEngineSandboxComputer` with the following keyword-only parameters:

| Option                  | Type                           | Default                    | Description                                                                                                                                                                                                                                                              |
| ----------------------- | ------------------------------ | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `project_id`            | `str \| None`                  | `None`                     | Google Cloud project ID. Defaults to your Application Default Credentials project.                                                                                                                                                                                       |
| `location`              | `str`                          | `"us-central1"`            | Google Cloud region for the Agent Runtime and sandbox.                                                                                                                                                                                                                   |
| `service_account_email` | `str \| None`                  | `None`                     | Service account email with `roles/iam.serviceAccountTokenCreator` (scoped to that service account rather than the entire project) used to generate sandbox access tokens. Falls back to the Application Default Credentials service account when `None`.                 |
| `sandbox_name`          | `str \| None`                  | `None`                     | Existing Computer Use sandbox resource name for bring-your-own-sandbox (BYOS) mode. When set, attaches directly and ignores `sandbox_template_name` and `sandbox_snapshot_name`.                                                                                         |
| `sandbox_template_name` | `str \| None`                  | `None`                     | Sandbox template resource name (`projects/{project}/locations/{location}/reasoningEngines/{id}/sandboxEnvironmentTemplates/{id}`) for creating new browser sandboxes. Extracts the parent Agent Runtime automatically and takes precedence over `sandbox_snapshot_name`. |
| `sandbox_snapshot_name` | `str \| None`                  | `None`                     | Sandbox snapshot resource name (`projects/{project}/locations/{location}/reasoningEngines/{id}/sandboxEnvironmentSnapshots/{id}`) for restoring saved browser sandbox state. Extracts the parent Agent Runtime automatically.                                            |
| `sandbox_ttl_seconds`   | `int`                          | `3600`                     | Configured TTL value stored on the instance in seconds. As of ADK Python `v2.16.0`, `AgentEngineSandboxComputer` does not forward this parameter during sandbox creation, so the service default TTL applies.                                                            |
| `search_engine_url`     | `str`                          | `"https://www.google.com"` | URL opened when the agent invokes the `search` tool.                                                                                                                                                                                                                     |
| `vertexai_client`       | `agentplatform.Client \| None` | `None`                     | Preconfigured Agent Platform client. ADK creates a client lazily from `project_id` and `location` when `None`.                                                                                                                                                           |

## Limitations

- **Shared shell sandbox per environment instance**: Each `AgentEngineEnvironment` instance owns a single sandbox, so all sessions using that instance share the same filesystem. Create a separate environment instance per user or session when files must stay isolated.
- **File size and output limits**: The `write_file()` method rejects files larger than 64 MiB with `ValueError`. The sandbox service rejects command responses larger than about 2 MB, so redirect large command output to a file.
- **Cold-start latency**: The first command sent to a new or resumed shell sandbox incurs additional delay while routing initializes; subsequent commands avoid this initialization overhead.
- **TTL applies while paused**: A paused shell sandbox still counts toward its time to live. If an environment-owned sandbox expires while paused, the next `initialize()` call logs a warning and creates a new empty sandbox.
- **No outbound internet in default shell sandboxes**: The default shell sandbox has no internet access, so scripts cannot download external data or install packages from public registries at runtime.
- **Computer Use sandbox constraints**: The `AgentEngineSandboxComputer` screen size is fixed at `1280x720`, and its in-memory session-to-sandbox mapping remembers up to 1,024 sessions per server process. In a multi-instance deployment, another server instance creates a separate sandbox for the same session. Always drive `AgentEngineSandboxComputer` through `ComputerUseToolset` so `prepare()` binds the session before each tool call. If you set `sandbox_name` (BYOS mode), all sessions using that instance share the same browser state (such as cookies and logged-in sessions), so avoid sharing a fixed `sandbox_name` across untrusted or separate users.

## Additional resources

- [Environment Toolsets for ADK](/integrations/environment-toolset/)
- [Gemini API Computer Use tool for ADK](/integrations/computer-use/)
- [Agent Runtime Code Execution tool for ADK](/integrations/code-exec-agent-runtime/)
- [Agent Runtime overview](https://cloud.google.com/vertex-ai/generative-ai/docs/agent-engine/overview)
- [Agent Runtime Code Execution overview](https://cloud.google.com/vertex-ai/generative-ai/docs/agent-engine/code-execution/overview)
- [ADK Python `google.adk.integrations.vmaas` API reference](/api-reference/python/google-adk.html#module-google.adk.integrations.vmaas)
- [AgentEngineEnvironment sample agent (Python)](https://github.com/google/adk-python/tree/main/contributing/samples/environment_and_skills/agent_engine_environment)
- [AgentEngineSandboxComputer sample agent (Python)](https://github.com/google/adk-python/tree/main/contributing/samples/integrations/sandbox_computer_use)
