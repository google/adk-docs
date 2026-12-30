# Agent activity traces

Supported in ADKPython v1.17.0Go v1.0.0Java v0.6.0Kotlin v0.1.0

Agent Development Kit (ADK) provides distributed tracing capabilities to help you visualize the end-to-end journey of a request as it travels through your agent's architecture. While metrics tell you *how long* a process took and logs tell you *what* happened, traces connect these events, showing you exactly *where* the time was spent and the hierarchical relationship between LLM reasoning, tool calls, and external APIs.

## Traces philosophy

ADK's approach to tracing is built on standard protocols to ensure seamless integration with your existing observability stack.

- **OpenTelemetry Semantic Conventions:** ADK implements the OpenTelemetry (OTel) [Semantic Conventions for GenAI](https://github.com/open-telemetry/semantic-conventions/blob/main/docs/gen-ai/gen-ai-agent-spans.md). This ensures that trace spans and attributes are recorded under standard, predictable names.
- **OTLP Wire Format:** ADK emits data using the standard OTLP format, ensuring that your traces will seamlessly integrate into any OTel-compatible backend (e.g., Google Cloud Trace, Jaeger, Grafana Tempo, Datadog).
- **Hierarchical Visualization:** Traces are organized into "Spans." An agent run is a root span, which contains child spans for LLM operations, which may in turn contain child spans for tool executions. This creates a clear "waterfall" view of the agent's reasoning loop.
- **Context Propagation:** ADK automatically passes trace context across process boundaries, ensuring that if your agent calls an external microservice via a tool, that service's spans are linked to the agent's root trace.

## Traces schema

When tracing is enabled, ADK automatically instruments key operations following the OpenTelemetry GenAI Semantic Conventions for Agents. A typical trace waterfall includes the following spans:

| Span Name                                                                                                                                                        | Type                   | Description                                                                                                                                                                | Key Attributes                                                                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **[`invoke_agent {agent.name}`](https://github.com/open-telemetry/semantic-conventions/blob/main/docs/gen-ai/gen-ai-agent-spans.md#invoke-agent-client-span)**   | Client / Internal Span | Describes GenAI agent invocation over a remote service or locally. Represents the lifecycle of an agent interaction.                                                       | `gen_ai.operation.name`, `gen_ai.agent.name`, `gen_ai.agent.description`, `gen_ai.conversation.id`                                                                                                           |
| **[`invoke_workflow {workflow.name}`](https://github.com/open-telemetry/semantic-conventions/blob/main/docs/gen-ai/gen-ai-agent-spans.md#invoke-workflow-span)** | Child Span             | Describes the invocation of a multi-step agentic workflow.                                                                                                                 | `gen_ai.operation.name`, `gen_ai.workflow.name`, `gen_ai.conversation.id`, `gen_ai.workflow.nested` (nested workflows only)                                                                                  |
| **[`execute_tool {tool.name}`](https://github.com/open-telemetry/semantic-conventions/blob/main/docs/gen-ai/gen-ai-agent-spans.md#execute-tool-span)**           | Child Span             | Represents the execution of a specific tool or function call requested by the GenAI system.                                                                                | `gen_ai.operation.name`, `gen_ai.tool.name`, `gen_ai.tool.description`, `gen_ai.tool.type`, `gen_ai.tool.call.id`, `error.type`                                                                              |
| **[`generate_content {model.name}`](https://github.com/open-telemetry/semantic-conventions/blob/main/docs/gen-ai/gen-ai-spans.md)**                              | Internal Span          | Represents the invocation of the underlying language model (via the GenAI SDK) to generate content. It tracks the request parameters, response details, and usage metrics. | `gen_ai.operation.name`, `gen_ai.system`, `gen_ai.request.model`, `gen_ai.agent.name`, `gen_ai.conversation.id`, `gen_ai.response.finish_reasons`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens` |

## Export traces with ADK Web

If you are running your agent using the `adk web` or `adk api_server` CLI commands, you can configure trace exports.

### OTLP export

To export traces to an OTLP-compatible backend, set the standard OTel environment variables:

```bash
export OTEL_EXPORTER_OTLP_TRACES_ENDPOINT="http://your-collector:4318/v1/traces"
adk web path/to/your/agents_dir
```

> **Note:** You can also set the general `OTEL_EXPORTER_OTLP_ENDPOINT` environment variable if you would like to send metrics and logs to the same endpoint in addition to traces.

### Google Cloud export

To enable trace export to Google Cloud Trace, use the `--otel_to_cloud` flag:

```bash
adk web --otel_to_cloud path/to/your/agents_dir
```

## Programmatic setup

You can also configure trace export programmatically in your application code.

### OTLP export setup

To enable tracing and export spans to an OpenTelemetry Collector programmatically:

```python
from google.adk.telemetry.setup import maybe_set_otel_providers
import os

os.environ["OTEL_EXPORTER_OTLP_TRACES_ENDPOINT"] = "http://your-collector:4318/v1/traces"
os.environ["OTEL_SERVICE_NAME"] = "your-adk-agent"
os.environ["OTEL_RESOURCE_ATTRIBUTES"] = "key1=value1,key2=value2"
maybe_set_otel_providers()
```

> **Note:** If you set `OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT` to `SPAN_ONLY` or `SPAN_AND_EVENT` in ADK Python v1.27.0 or later, exported spans for OTLP and Google Cloud Trace can include prompt and response content, which might contain sensitive data or personally identifiable information. Values of `true`, `1`, and `EVENT_ONLY` record content on log events only. Set `ADK_CAPTURE_MESSAGE_CONTENT_IN_SPANS=false` to disable default-on content capture on live `send_data` spans, legacy schema v1 only for OpenTelemetry semantic conventions; to also disable default-on content capture on live `send_data` spans, legacy schema v1 spans, and releases before v2.13.0, set `ADK_CAPTURE_MESSAGE_CONTENT_IN_SPANS=false`. For details, see [Capture prompt content](/observability/logging/#capture-prompt-content-in-adk-web).

If you run your agent with the ADK Go launcher, skip this setup. The launcher registers the providers from the same environment variables, and its `-otel_to_cloud` flag enables Google Cloud export.

Otherwise, set the standard OpenTelemetry environment variables before you call `telemetry.New` in ADK Go v2:

```go
package main

import (
    "context"
    "log"
    "os"
    "time"

    "google.golang.org/adk/v2/telemetry"
)

func main() {
    ctx := context.Background()

    os.Setenv("OTEL_EXPORTER_OTLP_TRACES_ENDPOINT", "http://your-collector:4318/v1/traces")
    os.Setenv("OTEL_SERVICE_NAME", "your-adk-agent")
    os.Setenv("OTEL_RESOURCE_ATTRIBUTES", "key1=value1,key2=value2")

    providers, err := telemetry.New(ctx)
    if err != nil {
        log.Fatal(err)
    }
    defer func() {
        shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
        defer cancel()
        if err := providers.Shutdown(shutdownCtx); err != nil {
            log.Printf("failed to shut down telemetry: %v", err)
        }
    }()
    providers.SetGlobalOtelProviders()

    // Create and run your agent here.
}
```

> **Note:** If you set `OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT` to `SPAN_ONLY` or `SPAN_AND_EVENT` in ADK Go v2.3.0 or later, exported spans for OTLP and Google Cloud Trace can include prompt and response content, which might contain sensitive data or personally identifiable information. Values of `true`, `1`, and `EVENT_ONLY` record content on log events only. For details, see [Capture prompt content](/observability/logging/#capture-prompt-content-in-adk-web).

ADK uses the `GlobalOpenTelemetry` instance to export traces. Configure and register the OpenTelemetry SDK globally before starting the agent:

```java
import com.google.adk.agents.LlmAgent;
import com.google.adk.agents.RunConfig;
import com.google.adk.apps.App;
import com.google.adk.plugins.LoggingPlugin;
import com.google.adk.runner.Runner;
import com.google.genai.types.Content;
import com.google.genai.types.Part;
import io.opentelemetry.api.common.AttributeKey;
import io.opentelemetry.api.common.Attributes;
import io.opentelemetry.exporter.otlp.trace.OtlpGrpcSpanExporter;
import io.opentelemetry.sdk.OpenTelemetrySdk;
import io.opentelemetry.sdk.resources.Resource;
import io.opentelemetry.sdk.trace.SdkTracerProvider;
import io.opentelemetry.sdk.trace.export.BatchSpanProcessor;

/** A basic example demonstrating how to set up observability in ADK Java. */
public class SetupExample {

  public static void main(String[] args) {
    // 1. Configure OpenTelemetry (Traces)
    // ADK Java uses GlobalOpenTelemetry to resolve its tracer.
    // Register the global OpenTelemetry SDK before starting the agent.
    OtlpGrpcSpanExporter spanExporter =
        OtlpGrpcSpanExporter.builder().setEndpoint("http://localhost:4317").build();

    Resource resource =
        Resource.getDefault()
            .merge(
                Resource.create(
                    Attributes.of(AttributeKey.stringKey("service.name"), "my-java-agent")));

    SdkTracerProvider tracerProvider =
        SdkTracerProvider.builder()
            .addSpanProcessor(BatchSpanProcessor.builder(spanExporter).build())
            .setResource(resource)
            .build();

    OpenTelemetrySdk openTelemetry =
        OpenTelemetrySdk.builder().setTracerProvider(tracerProvider).buildAndRegisterGlobal();

    // 2. Optional: Configure ADK Telemetry behavior
    // In ADK Java v0.6.0-v1.13.0, message capture defaults to true (set to false in production).
    // In v1.14.0+, to capture message content in traces (defaults to false; use with caution in
    // production), set the ADK_CAPTURE_MESSAGE_CONTENT_IN_SPANS=true environment variable
    // before running the application.

    // 3. Initialize Agent and Runner with LoggingPlugin for console output
    LlmAgent agent =
        LlmAgent.builder().name("my_agent").model("gemini-flash-latest").build();

    App app =
        App.builder()
            .name("my_agent")
            .rootAgent(agent)
            .plugins(new LoggingPlugin())
            .build();

    Runner runner = Runner.builder().app(app).build();

    // The runner will now automatically emit traces via GlobalOpenTelemetry
    // and log activity to the console via the LoggingPlugin.
    RunConfig runConfig = RunConfig.builder().autoCreateSession(true).build();
    runner
        .runAsync("user123", "session456", Content.fromParts(Part.fromText("Hello!")), runConfig)
        .blockingSubscribe();

    openTelemetry.close();
  }
}
```

> **Note:** Starting in ADK Java v1.14.0, capturing full message content in traces is disabled by default; set `ADK_CAPTURE_MESSAGE_CONTENT_IN_SPANS=true` before starting your application to enable it (use with caution in production). In ADK Java v0.6.0–v1.13.0, message content capture is enabled by default, so explicitly set `ADK_CAPTURE_MESSAGE_CONTENT_IN_SPANS=false` in production to avoid exporting sensitive data.

ADK uses the `GlobalOpenTelemetry` instance to export traces. Configure and register the OpenTelemetry SDK globally before starting the agent:

```kotlin
// 1. Configure OpenTelemetry (Traces)
// ADK Kotlin uses GlobalOpenTelemetry to resolve its tracer on the JVM.
val spanExporter = OtlpGrpcSpanExporter.builder().setEndpoint("http://localhost:4317").build()

val resource =
    Resource.getDefault()
        .merge(
            Resource.create(
                Attributes.of(AttributeKey.stringKey("service.name"), "my-kotlin-agent"),
            ),
        )

val tracerProvider =
    SdkTracerProvider.builder()
        .addSpanProcessor(BatchSpanProcessor.builder(spanExporter).build())
        .setResource(resource)
        .build()

OpenTelemetrySdk.builder().setTracerProvider(tracerProvider).buildAndRegisterGlobal()

// 2. Optional: Configure ADK Telemetry behavior
// Enable capturing full message content in traces (use with caution in production)
TelemetryConfig.captureMessageContent = true

// 3. Initialize Agent and Runner with LoggingPlugin for console output
val agent = LlmAgent(name = "my_agent", model = Gemini(name = "gemini-flash-latest"))

val runner =
    InMemoryRunner(
        App(appName = "my_agent", rootAgent = agent, plugins = listOf(LoggingPlugin())),
    )

// The runner will now automatically emit traces via GlobalOpenTelemetry
// and log activity to the console via the LoggingPlugin.
runner.run(
    userId = "user123",
    sessionId = "session456",
    newMessage = Content.fromText(Role.USER, "Hello!"),
)
```

### Google Cloud export setup

To export traces to Google Cloud Trace programmatically:

```python
from google.adk.telemetry.google_cloud import get_gcp_exporters
from google.adk.telemetry.setup import maybe_set_otel_providers
import os

gcp_exporters = get_gcp_exporters(
  enable_cloud_tracing = True,
)
os.environ["OTEL_SERVICE_NAME"] = "your-adk-agent"
os.environ["OTEL_RESOURCE_ATTRIBUTES"] = "key1=value1,key2=value2"
maybe_set_otel_providers([gcp_exporters])
```

Pass `telemetry.WithOtelToCloud(true)` to `telemetry.New`. This option also enables metric export to Google Cloud and requires Google Cloud credentials and a project ID. For a complete example, see [Cloud Trace](/integrations/cloud-trace/#use-telemetry-modules).
