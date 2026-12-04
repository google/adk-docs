---
catalog_title: Cloud Run Sandbox
catalog_description: Execute generated Python code in isolated container sandboxes
catalog_icon: /integrations/assets/developer-tools-color.svg
catalog_tags: ["code", "google"]
---

# Cloud Run Sandbox tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v2.5.0</span><span class="lst-preview">Preview</span>
</div>

The `CloudRunSandboxCodeExecutor` class runs model-generated Python code inside
a [Cloud Run sandbox](https://docs.cloud.google.com/run/docs/code-execution)
within your deployed Cloud Run container. Because each sandbox runs inside the
same second-generation Cloud Run instance as your agent container, you do not
need to provision a separate virtual machine or cluster for each execution.

!!! example "Preview"

    The Cloud Run sandbox integration is a preview release, and Cloud Run
    sandboxes are in Preview. This feature may have limitations and is not
    recommended for production use.

## Use cases

- **Isolated computation and data processing**: Run generated Python calculations,
  transformations, and scripts inside a sandbox that separates execution from
  your host container's writable filesystem, environment variables, and Google
  Cloud metadata server by default.
- **In-instance agent code execution on Cloud Run**: Execute generated code
  directly alongside an agent deployed to Cloud Run without managing a separate
  Google Kubernetes Engine (GKE) cluster or remote sandbox infrastructure.
- **Configurable network egress**: Block outbound network traffic by default
  during code execution, or opt in to egress when a workflow needs to reach
  external endpoints.

## Prerequisites

- Python 3.11 or later with ADK Python v2.5.0 or higher (`google-adk`).
- A Google Cloud project with Cloud Run enabled and the
  [gcloud CLI](https://docs.cloud.google.com/sdk/docs) installed and configured.
- Deployment to a Cloud Run service with the sandbox launcher enabled
  (`--with_cloud_run_sandbox` with the ADK CLI, or `--sandbox-launcher` with
  `gcloud beta run deploy`).

## Installation

Install the core ADK package. No extra packages are required for
`CloudRunSandboxCodeExecutor`:

```bash
pip install google-adk
```

## Use with agent

Attach `CloudRunSandboxCodeExecutor` to the `code_executor` field of your agent,
then deploy the agent to Cloud Run with the sandbox launcher enabled.

### Configure the agent

Create an agent module (for example, `my_agent/agent.py`) that configures
`CloudRunSandboxCodeExecutor`:

```python
from google.adk.agents import Agent
from google.adk.integrations.cloud_run import CloudRunSandboxCodeExecutor

root_agent = Agent(
    model="gemini-flash-latest",
    name="cloud_run_sandbox_agent",
    instruction=(
        "You are a helpful assistant that writes and executes Python code to "
        "solve problems and answer questions. Print the output of your code so "
        "you can verify the result before replying."
    ),
    code_executor=CloudRunSandboxCodeExecutor(
        timeout_seconds=120,
        allow_egress=False,
    ),
)
```

### Deploy to Cloud Run with sandboxes enabled

Deploy your agent using the ADK CLI with `--with_cloud_run_sandbox`. When this
flag is set, ADK runs `gcloud beta run deploy` with `--sandbox-launcher`, which
deploys to the Cloud Run second-generation execution environment and mounts the
`sandbox` binary at `/usr/local/gcp/bin/sandbox` inside the container:

```bash
adk deploy cloud_run \
  --project=$GOOGLE_CLOUD_PROJECT \
  --region=$GOOGLE_CLOUD_LOCATION \
  --service_name=my-sandbox-agent \
  --with_cloud_run_sandbox \
  ./my_agent
```

If you deploy your own container image with `gcloud` directly instead of the ADK
CLI, include `--sandbox-launcher` on the `gcloud beta run deploy` command. See
[Deploy to Cloud Run](/deploy/cloud-run/) and
[Configure sandboxes for Cloud Run services](https://docs.cloud.google.com/run/docs/configuring/services/sandboxes)
for full deployment options.

## How it works

When the model emits a Python code block, ADK extracts the code and calls
`CloudRunSandboxCodeExecutor.execute_code`:

1. **One-shot sandbox launch**: ADK invokes `<sandbox_bin> do` (adding
   `--allow-egress` when `allow_egress=True`) with the current process's Python
   executable path (`sys.executable`) and pipes the generated Python code over
   standard input (`stdin`).
2. **Isolated execution**: Cloud Run runs the Python interpreter in an ephemeral
   sandbox with a read-only view of the host container's root filesystem, so the
   same Python runtime and packages installed in your container image are
   available to the executed code.
3. **Output capture and cleanup**: ADK captures `stdout`, filtered `stderr`, and
   the process `exit_code` into a `CodeExecutionResult`, and Cloud Run tears down
   the sandbox after execution completes. If execution exceeds `timeout_seconds`,
   ADK terminates the sandbox process and returns any partial output along with a
   timeout error.

## Configuration

Configure `CloudRunSandboxCodeExecutor` with the following parameters:

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `sandbox_bin` | `str` | `"/usr/local/gcp/bin/sandbox"` | Absolute path to the Cloud Run `sandbox` CLI binary inside the container. |
| `allow_egress` | `bool` | `False` | When `True`, passes `--allow-egress` to `sandbox do` so executed code can make outbound network requests. Leave `False` unless your workflow requires network access. |
| `timeout_seconds` | `int \| None` | `300` | Wall-clock timeout in seconds for a single code execution. Set to `None` to wait indefinitely (not recommended for untrusted or generated code). |
| `error_retry_attempts` | `int` | `2` | Inherited from `BaseCodeExecutor`. Number of consecutive execution errors the agent retries before stopping. |
| `code_block_delimiters` | `list[tuple[str, str]]` | `[('```tool_code\n', '\n```'), ('```python\n', '\n```')]` | Inherited from `BaseCodeExecutor`. Opening and closing delimiters ADK uses to extract code blocks from model responses. |
| `execution_result_delimiters` | `tuple[str, str]` | `('```tool_output\n', '\n```')` | Inherited from `BaseCodeExecutor`. Delimiters ADK uses to format code execution output sent back to the model. |

!!! warning "Security considerations for untrusted code"

    Enabling `allow_egress=True` allows generated code to reach external hosts
    and any internal VPC endpoints accessible from your Cloud Run service. Also,
    because the sandbox mounts the host container's root filesystem as read-only,
    do not store secrets or credentials in files on the container filesystem.

## Limitations

- **Cloud Run runtime required**: The `CloudRunSandboxCodeExecutor` class invokes
  the local guest `sandbox` binary provided by Cloud Run and cannot execute code
  remotely from a local workstation. Calling it in an environment without the
  `sandbox` binary returns a `CodeExecutionResult` with an error in `stderr`
  noting that the sandbox binary was not found.
- **Stateless execution only**: Each code block runs in a fresh, ephemeral
  sandbox. Variables, imports, and temporary files do not persist across
  executions. Setting `stateful=True` raises a `ValueError`.
- **No automatic data-file optimization**: Setting `optimize_data_file=True`
  raises a `ValueError`.
- **No captured output files**: The `CloudRunSandboxCodeExecutor` class always
  returns an empty `output_files` list (`[]`). Print results to `stdout` so the
  agent can read them.
- **Shared container resources**: Sandboxes share the CPU and memory allocated
  to your Cloud Run container instance. Size your service's CPU and memory limits
  to cover both your agent and concurrent sandbox executions.

## Additional resources

- [Deploy to Cloud Run](/deploy/cloud-run/)
- [Code execution in Cloud Run](https://docs.cloud.google.com/run/docs/code-execution)
- [Configure sandboxes for Cloud Run services](https://docs.cloud.google.com/run/docs/configuring/services/sandboxes)
- [Agent Runtime Code Execution tool for ADK](/integrations/code-exec-agent-runtime/)
- [GKE Code Executor tool for ADK](/integrations/gke-code-executor/)
- [ADK Python `CloudRunSandboxCodeExecutor` API reference](/api-reference/python/google-adk.html#google.adk.integrations.cloud_run.CloudRunSandboxCodeExecutor)
