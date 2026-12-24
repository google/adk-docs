---
catalog_title: cetra
catalog_description: Open-source, single-binary Rust LLM and agent observability platform with native OTLP tracing
catalog_icon: /integrations/assets/cetra.png
catalog_tags: ["observability", "evaluation"]
---

# cetra observability for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

[cetra](https://cetra.sh) is an open-source (MIT core), OpenTelemetry-native observability and evaluation platform for LLM and AI agent applications. It runs as a single Rust binary for local or self-hosted deployments (local disk or S3) and is also available on cetra Cloud.

cetra reads both ADK's built-in OpenTelemetry spans and OpenInference's ADK instrumentation, capturing invocations, agent runs, model calls (including streaming, thinking/reasoning tokens, and automatic cost calculation), tool calls, and session IDs.

## Prerequisites

1. Start cetra locally (`curl -fsSL https://cetra.sh/install.sh | sh && cetra serve`) or create a project on [cetra Cloud](https://app.cetra.sh/signup).
2. Create an API key (`sk-cetra-...`) from your project settings.

## Installation

Install `google-adk` and the OpenTelemetry OTLP HTTP exporter:

```bash
pip install google-adk opentelemetry-sdk opentelemetry-exporter-otlp-proto-http
```

## Setup

ADK emits OpenTelemetry spans through the global tracer provider. Configure an `OTLPSpanExporter` pointing at your cetra server before running your agent:

```python
import os

from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor

base_url = os.environ.get("CETRA_BASE_URL", "https://eu1.cetra.sh")
api_key = os.environ["CETRA_API_KEY"]

provider = TracerProvider()
provider.add_span_processor(
    BatchSpanProcessor(
        OTLPSpanExporter(
            endpoint=f"{base_url}/v1/traces",
            headers={"Authorization": f"Bearer {api_key}"},
        )
    )
)
trace.set_tracer_provider(provider)

# Build and run your ADK agent as usual, then flush spans before exit:
provider.shutdown()
```

Set your environment variables:

```bash
export CETRA_API_KEY="sk-cetra-..."
export GOOGLE_API_KEY="your-gemini-api-key"
# Optional: set when self-hosting (defaults to https://eu1.cetra.sh)
# export CETRA_BASE_URL="http://localhost:8080"
```

## What is captured

With ADK's built-in spans, an agent run with a tool call produces:

- an `invocation` span and an `agent` span;
- a `chain` span for each `call_llm`, with the model, instructions, and tool declarations;
- an `llm` span for each model call, with provider, token counts (including reasoning tokens), and computed cost;
- a `tool` span for each `execute_tool`;
- session grouping from the ADK session ID.

You can also use `openinference-instrumentation-google-adk` instead if you want OpenInference span attributes including user IDs.

## Resources

- [cetra Google ADK integration guide](https://cetra.sh/docs/integrations/google-adk/)
- [cetra documentation](https://cetra.sh/docs/)
- [cetra GitHub repository](https://github.com/cetra-ai/cetra)
