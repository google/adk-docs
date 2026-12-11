---
catalog_title: Amber
catalog_description: Run agent-written Python code in Firecracker microVM sandboxes
catalog_icon: /integrations/assets/amber.svg
catalog_tags: ["code"]
---

# Amber code executor for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

The [google-adk-amber](https://pypi.org/project/google-adk-amber/) package runs
the Python code that your ADK agent writes inside an
[Amber](https://sandbox.agent.cloud) sandbox. Each sandbox is a Firecracker
microVM with its own kernel, so the code does not run on your machine.
The `AmberCodeExecutor` class implements ADK's `BaseCodeExecutor`. You pass it to an
agent as `code_executor`, in place of `UnsafeLocalCodeExecutor` or
`ContainerCodeExecutor`. You do not need Docker or a Google Cloud project.

## Use cases

- **Isolated code execution**: Run model-written Python in a microVM with no
  outbound network by default, instead of on the host.
- **Multi-step analysis**: Keep files, and optionally Python variables, between
  executions in the same ADK session.
- **File outputs**: Return the files that the code writes, such as charts or
  CSV files, to ADK as artifacts.

## Prerequisites

- Python 3.11 or later
- An [Amber](https://sandbox.agent.cloud) account
- An Amber API key from the [Amber console](https://sandbox.agent.cloud/console),
  set as the `AMBER_API_KEY` environment variable

## Installation

```bash
pip install google-adk-amber
```

The package needs `google-adk` 1.2.0 or later.

## Use with agent

```python
from google.adk.agents import Agent
from google_adk_amber import AmberCodeExecutor

# Reads AMBER_API_KEY from the environment on its first execution.
executor = AmberCodeExecutor()

root_agent = Agent(
    model="gemini-flash-latest",
    name="amber_code_agent",
    instruction=(
        "Answer with Python code that prints the result. "
        "Save any files you make in /tmp/outputs."
    ),
    code_executor=executor,
)
```

In a script, use the executor as a context manager. When the `with` block
ends, the executor deletes the sandboxes that it used:

```python
import asyncio

from google.adk.agents import Agent
from google.adk.runners import InMemoryRunner
from google.genai import types
from google_adk_amber import AmberCodeExecutor


async def main() -> None:
    with AmberCodeExecutor() as executor:
        root_agent = Agent(
            model="gemini-flash-latest",
            name="amber_code_agent",
            instruction="Answer with Python code that prints the result.",
            code_executor=executor,
        )
        runner = InMemoryRunner(agent=root_agent, app_name="amber_demo")
        session = await runner.session_service.create_session(
            app_name="amber_demo", user_id="user"
        )
        message = types.Content(role="user", parts=[types.Part(text="What is 2**100?")])
        async for event in runner.run_async(
            user_id="user", session_id=session.id, new_message=message
        ):
            if event.is_final_response() and event.content and event.content.parts:
                print(event.content.parts[0].text)


asyncio.run(main())
```

## How it works

- **One sandbox per session**: The first execution in an ADK session creates a
  sandbox. Later executions in that session use the same sandbox. The executor
  keeps the sandbox ID in the session state, so a restarted app finds the same
  sandbox.
- **Stateless by default**: Each execution runs in a new `python3` process.
  Files on the sandbox disk stay for the next executions in the session.
- **Stateful on request**: With `stateful=True`, a Python kernel in the sandbox
  keeps variables, functions, and imports between executions. If the kernel or
  the sandbox is lost, the executor starts a new one and tells the model that
  earlier variables are gone.
- **Files**: Input files go to `/tmp/inputs`. Each file that the code leaves in
  `/tmp/outputs` comes back as an output file, which ADK saves as an artifact.
  The executor empties both directories before each execution.
- **Errors**: A traceback, a non-zero exit code, or a timeout comes back to the
  model in `stderr`, so ADK can let the model fix its code. If Amber cannot run
  the code, for example because the API key is wrong, the executor raises
  `AmberCodeExecutorError`.
- **Cleanup**: Calling `close()`, or leaving a `with` block, deletes the sandboxes.
  If you do not call `close()`, Amber deletes each sandbox at the end of its
  lease (`ttl_seconds`). Each execution in the session renews the lease.

## Configuration

Option | Default | Description
------ | ------- | -----------
`stateful` | `False` | Keep Python variables between executions in a session.
`size` | `"mu"` | Sandbox size: `mu` (1 vCPU), `s` (2 vCPUs), `m` (4 vCPUs), or `l` (8 vCPUs).
`network` | `"none"` | Outbound network: `"none"` (no access), `"trusted"` (only `allow_hosts`), or `"public"`.
`allow_hosts` | `None` | With `network="trusted"`, the hosts that the code can reach.
`template` | `None` | Sandbox template. The default is the standard sandbox, which has `python3`.
`ttl_seconds` | `3600` | Lease of each sandbox, renewed while the session runs code. Set to `None` to keep sandboxes until `close()`.
`labels` | `{"created-by": "google-adk-amber"}` | Labels on each sandbox that the executor creates.
`working_dir` | `None` | Directory that the code runs in. The default is the home directory of the sandbox user.
`input_dir` | `"/tmp/inputs"` | Directory for input files.
`output_dir` | `"/tmp/outputs"` | Files left here come back as output files.
`timeout_seconds` | `300` | Time limit for one execution.
`max_output_bytes` | `1048576` | Maximum bytes of `stdout`, and of `stderr`, from one execution.
`max_output_file_bytes` | `104857600` | Maximum total bytes of output files from one execution.
`max_output_files` | `256` | Maximum number of output files from one execution.
`delete_on_close` | `True` | If `True`, `close()` deletes the sandboxes.
`client` | `None` | An `AmberClient` to use. By default, the executor makes one from `AMBER_API_KEY`, or from the key that `amber login` saved.

The executor does not support `optimize_data_file=True`, the same as
`ContainerCodeExecutor`.

## Additional resources

- [google-adk-amber on PyPI](https://pypi.org/project/google-adk-amber/)
- [Amber documentation](https://sandbox.agent.cloud/docs)
- [Amber console](https://sandbox.agent.cloud/console)
