# LM Studio model host for ADK agents

<div class="language-support-tag">
    <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v0.1.0</span>
</div>

[LM Studio](https://lmstudio.ai/) is a desktop app for downloading and running
open models locally on macOS, Windows, and Linux. It serves the loaded model
through an OpenAI-compatible local server. ADK integrates with LM Studio-hosted
models through the [LiteLLM](/agents/models/litellm/) model connector library.

## Get started

Start LM Studio's local server and load a model. You can do this in the
**Developer** tab of the app, or with the `lms` command line tool:

```bash
lms server start
lms load qwen/qwen3.5-4b
```

Then use the LiteLLM wrapper with the `lm_studio/` prefix followed by the model
key shown in LM Studio:

```py
from google.adk.agents import Agent
from google.adk.models.lite_llm import LiteLlm

root_agent = Agent(
    model=LiteLlm(model="lm_studio/qwen/qwen3.5-4b"),
    name="dice_agent",
    description=(
        "hello world agent that can roll a dice of 8 sides and check prime"
        " numbers."
    ),
    instruction="""
      You roll dice and answer questions about the outcome of the dice rolls.
    """,
    tools=[
        roll_die,
        check_prime,
    ],
)
```

!!! tip "Use `LM_STUDIO_API_BASE` environment variable"

    LiteLLM reads the LM Studio server URL from the `LM_STUDIO_API_BASE`
    environment variable. Set it to the server address, including the `/v1`
    path. LM Studio doesn't require an API key by default, so you can leave
    `LM_STUDIO_API_KEY` unset.

```bash
export LM_STUDIO_API_BASE="http://localhost:1234/v1"
adk web
```

## Model choice

If your agent relies on tools, select a model that supports tool calling. You
can check the capabilities of the models you have downloaded through LM Studio's
REST API:

```bash
curl http://localhost:1234/api/v0/models
```

Models that support tools list `tool_use` under `capabilities`:

```json
{
  "id": "qwen/qwen3-14b",
  "type": "llm",
  "capabilities": ["tool_use"]
}
```

### Reasoning models

Small reasoning models, such as Qwen, generate a reasoning trace before every
response, including before each tool call. This makes agent turns slow and can
leak the reasoning into the reply. If your model supports it, turn reasoning off
by passing `reasoning_effort` in the request body:

```py
root_agent = Agent(
    model=LiteLlm(
        model="lm_studio/qwen/qwen3.5-4b",
        temperature=0,
        extra_body={"reasoning_effort": "none"},
    ),
    name="dice_agent",
    instruction="You roll dice and answer questions about the outcome of the dice rolls.",
    tools=[roll_die, check_prime],
)
```

## Run in a container

When your agent runs in a container and LM Studio runs on the host machine,
point `LM_STUDIO_API_BASE` at the host instead of `localhost`:

```bash
docker run -p 8080:8080 \
  -e LM_STUDIO_API_BASE=http://host.docker.internal:1234/v1 \
  my-agent-image
```

LM Studio's server listens only on `localhost` by default. If the container
can't reach it, enable **Serve on Local Network** in the server settings.

### Debugging

You can see the requests sent to the LM Studio server by adding the following
in your agent code just after imports:

```py
import litellm
litellm._turn_on_debug()
```

You can also follow the requests as LM Studio receives them:

```bash
lms log stream
```
