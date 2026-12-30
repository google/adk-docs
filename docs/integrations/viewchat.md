---
catalog_title: ViewChat
catalog_description: Monitor agent conversations, tool calls, and traces via OpenTelemetry
catalog_icon: /integrations/assets/viewchat.png
catalog_tags: ["observability"]
---

# ViewChat observability for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

[ViewChat](https://view-chat.com) is an observability and conversation
monitoring platform for AI agents. It ingests standard OpenTelemetry
(OTLP/HTTP) traces directly from ADK without requiring a third-party SDK,
mapping agent runs, model calls, reasoning steps, and tool executions into
searchable conversations with automatic secret redaction.

## Overview

Once configured, ADK exports OpenTelemetry spans to ViewChat so you can:

- **Monitor conversations**: View multi-turn ADK sessions, user prompts, model
  replies, and tool inputs and outputs in a unified inbox.
- **Trace agent execution**: Inspect `invoke_agent`, `call_llm`, and
  `execute_tool` spans grouped automatically by ADK session ID.
- **Redact secrets automatically**: Strip API keys, bearer tokens, and
  credentials at ingestion before messages are stored.
- **Adopt with zero vendor SDK**: Stream traces using ADK's built-in
  OpenTelemetry support and standard `OTEL_EXPORTER_OTLP_*` environment
  variables.

## Installation

Install ADK with the OpenTelemetry extra, which includes the OTLP/HTTP protobuf
exporter:

```bash
pip install "google-adk[otel]"
```

## Setup

1. Create an account at [view-chat.com](https://view-chat.com) and generate an
   API token from the admin dashboard.
2. Export your OpenTelemetry and Gemini API environment variables:

   ```bash
   export OTEL_EXPORTER_OTLP_TRACES_ENDPOINT="https://api.view-chat.com/v1/traces"
   export OTEL_EXPORTER_OTLP_HEADERS="Authorization=Bearer your_viewchat_token,x-view-chat-group=my-adk-agent"
   export OTEL_EXPORTER_OTLP_PROTOCOL="http/protobuf"
   export GOOGLE_API_KEY="your_google_api_key"
   ```

The `x-view-chat-group` header organizes incoming conversations under a named
group in ViewChat. If you run agents with `adk web` or `adk api_server`, ADK
picks up these environment variables automatically with no code changes:

```bash
adk web path/to/your/agents_dir
```

## Observe

For standalone Python scripts, call `maybe_set_otel_providers()` once at
startup before running your agent so ADK configures the OTLP exporter from your
environment variables:

```python
import asyncio

from google.adk.agents import Agent
from google.adk.runners import InMemoryRunner
from google.adk.telemetry.setup import maybe_set_otel_providers
from google.genai import types

# Configure OpenTelemetry export from OTEL_EXPORTER_OTLP_* environment variables.
maybe_set_otel_providers()


def get_weather(city: str) -> dict:
    """Retrieves the current weather report for a specified city."""
    if city.lower() == "new york":
        return {
            "status": "success",
            "report": "The weather in New York is sunny and 25 degrees Celsius.",
        }
    return {
        "status": "error",
        "error_message": f"Weather information for '{city}' is not available.",
    }


root_agent = Agent(
    name="weather_agent",
    model="gemini-flash-latest",
    description="Agent to answer weather questions.",
    instruction="Use the available tools to answer weather questions.",
    tools=[get_weather],
)


async def main():
    runner = InMemoryRunner(agent=root_agent, app_name="weather_app")
    await runner.session_service.create_session(
        app_name="weather_app",
        user_id="user_1",
        session_id="session_1",
    )
    async for event in runner.run_async(
        user_id="user_1",
        session_id="session_1",
        new_message=types.Content(
            role="user",
            parts=[types.Part(text="What is the weather in New York?")],
        ),
    ):
        if event.is_final_response() and event.content and event.content.parts:
            print(event.content.parts[0].text.strip())


if __name__ == "__main__":
    asyncio.run(main())
```

Run the script and open [view-chat.com](https://view-chat.com) to inspect the
captured conversation, tool call inputs and outputs, and model responses under
the `my-adk-agent` group. Sensitive credentials detected in prompts or tool
payloads are automatically redacted at ingestion.

## Support and Resources

- [ViewChat](https://view-chat.com)
- [ViewChat OpenTelemetry Documentation](https://view-chat.com/docs/#opentelemetry)
- [ADK Agent Activity Traces](/observability/traces/)

As a next step, you can also connect compatible clients to ViewChat's optional
hosted remote MCP endpoint at `https://api.view-chat.com/mcp` to query logged
conversations and analytics directly. See the
[ViewChat OpenTelemetry documentation](https://view-chat.com/docs/#opentelemetry)
for setup details.
