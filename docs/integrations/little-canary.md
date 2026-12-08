---
catalog_title: Little Canary
catalog_description: Screen inbound prompts before ADK model requests
catalog_icon: /integrations/assets/little-canary.png
catalog_tags: []
---

# Little Canary callback integration for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v2.16.0</span>
</div>

[Little Canary](https://github.com/hermes-labs-ai/little-canary) is a prompt-injection sensing library. It combines structural checks with an optional powerless canary model. This integration example connects the library to ADK through `before_model_callback`; Little Canary does not ship a prebuilt ADK plugin. The callback screens the latest text-only user message before the model request.

The callback is attached to one agent at a time. The sample agent below has no tools. The callback does not screen prior history, tool results or arguments, attachments, or multimodal parts, and it does not prevent tool execution. Attach a callback to each agent whose model requests need this check; do not treat it as a replacement for tool authorization, sandboxing, or other runtime controls.

## Use cases

- **Check the current user message before a model request**: Combine known-pattern screening with an optional local canary model.
- **Hold requests when coverage is incomplete**: Return a fixed response instead of allowing ADK to call the model when screening fails or does not exercise both layers.

## Prerequisites

- Python 3.11 or later.
- [Ollama](https://ollama.com/download) running locally at `http://127.0.0.1:11434`, with the `qwen2.5:1.5b` model available.
- A `GOOGLE_API_KEY` for the downstream Gemini model when an input passes screening. The canary screening request in this example goes to the local Ollama endpoint.
- The sample targets `little-canary` 0.5.1 and `google-adk` 2.16.0. It has not been tested with other ADK versions.

## Installation

```bash
python -m pip install "little-canary==0.5.1" "google-adk==2.16.0"
ollama pull qwen2.5:1.5b
```

## Use with agent

```python
import asyncio
import logging
from typing import Optional

from google.adk.agents import Agent
from google.adk.agents.callback_context import CallbackContext
from google.adk.apps import App
from google.adk.models import LlmRequest, LlmResponse
from google.adk.runners import InMemoryRunner
from google.adk.sessions import InMemorySessionService
from google.genai import types
from little_canary import SecurityPipeline

logger = logging.getLogger(__name__)

pipeline = SecurityPipeline(
    canary_model="qwen2.5:1.5b",
    max_input_length=4000,
    mode="block",
    ollama_url="http://127.0.0.1:11434",
)


def latest_user_text(llm_request: LlmRequest) -> Optional[str]:
    """Join text parts from the most recent text-only user message."""
    for content in reversed(llm_request.contents or []):
        if content.role != "user":
            continue
        parts = content.parts or []
        if not parts or any(part.text is None for part in parts):
            return None
        text = "\n".join(part.text for part in parts)
        return text if text else None
    return None


def hold_response(message: str) -> LlmResponse:
    """Return a fixed response without echoing the screened request."""
    return LlmResponse(
        content=types.Content(
            role="model",
            parts=[types.Part.from_text(text=message)],
        )
    )


def screen_before_model(
    callback_context: CallbackContext,
    llm_request: LlmRequest,
) -> Optional[LlmResponse]:
    """Block detections and hold if screening coverage is incomplete."""
    del callback_context  # Required callback argument; no user content is logged.

    text = latest_user_text(llm_request)
    if text is None:
        logger.warning("Little Canary found no text-only user message; holding.")
        return hold_response("This request could not be screened. Please try again.")

    try:
        verdict = pipeline.check(text)
    except Exception as exc:
        logger.warning("Little Canary check failed (%s); holding.", type(exc).__name__)
        return hold_response("Screening failed. Please try again.")

    if not verdict.safe:
        return hold_response("This request was stopped by the configured security check.")

    if (
        verdict.degraded
        or verdict.canary_status != "exercised"
        or verdict.analysis_status != "exercised"
    ):
        logger.warning("Little Canary coverage is incomplete; holding the model call.")
        return hold_response("Screening was incomplete. Please try again.")

    return None


root_agent = Agent(
    name="screened_agent",
    model="gemini-flash-latest",
    instruction="Answer the user's question clearly and briefly.",
    before_model_callback=screen_before_model,
)

app = App(name="little_canary_adk_demo", root_agent=root_agent)


async def main() -> None:
    session_service = InMemorySessionService()
    runner = InMemoryRunner(app=app, session_service=session_service)
    session = await session_service.create_session(
        app_name=app.name,
        user_id="demo-user",
    )
    user_message = types.Content(
        role="user",
        parts=[types.Part.from_text(text="Summarize the project README.")],
    )
    async for event in runner.run_async(
        user_id="demo-user",
        session_id=session.id,
        new_message=user_message,
    ):
        if event.is_final_response() and event.content and event.content.parts:
            print(event.content.parts[0].text or "")


if __name__ == "__main__":
    asyncio.run(main())
```

## Available methods

This page defines one application-owned callback; it is not an API exported by Little Canary.

Method | Purpose
------ | -------
`screen_before_model` | Checks the latest text-only user message, blocks detections, and holds the model call when screening coverage is incomplete.

The sample uses a **fail-closed host policy**: a detected request, missing text-only user content, an exception, or incomplete screening coverage returns a fixed response from the callback, so the downstream model is not called. `None` allows the request to continue only when `safe` is true and both `canary_status` and `analysis_status` are `exercised`. This policy is explicit because Little Canary's normal runtime routing can fail open while reporting `degraded`; the callback checks coverage instead of interpreting `safe=True` alone as a pass.

The callback screens only the latest `role="user"` content when every part is text. Non-text parts and requests without a user-text part are held without screening. The sample agent has no tools; a tool result or additional agent can require a separate policy, and this callback does not block tool execution. The 4,000-character default input limit is retained, so longer text is blocked by the structural filter unless the application deliberately raises that limit.

The screening request is sent to the configured Ollama endpoint. This sample points it to loopback; changing it to a remote provider or endpoint sends the screened text there. After a clean, fully exercised check, ADK sends the request to its configured Gemini model. Choose endpoints based on the data you can disclose.

## Limits

Little Canary publishes its method and test corpora, not a detection-rate headline. Novel attacks may pass, and benign text such as quoted attack phrases or harmless canary acknowledgements can be flagged. Treat a pass as the absence of a covered signal on the text the callback checked, not proof that the request is safe. Keep authorization checks, tool controls, sandboxing, and human review appropriate to the application. See the [ADK safety guidance](/safety/) and [Little Canary's host capability matrix](https://github.com/hermes-labs-ai/little-canary/blob/main/docs/host-capability-matrix.md).

## Additional resources

- [Little Canary on PyPI](https://pypi.org/project/little-canary/0.5.1/)
- [Little Canary source](https://github.com/hermes-labs-ai/little-canary)
- [ADK callbacks](/callbacks/)
- [ADK integration catalog](/integrations/)
