# Set model fallback options for agents

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v2.9.0</span><span class="lst-go">Go v2.9.0</span><span class="lst-preview">Experimental</span>
</div>

!!! example "Experimental"

    Model fallback support is an experimental release. It may have limitations
    and is not recommended for production use.

Model providers occasionally rate-limit requests or experience transient
outages. Without a recovery path, a single HTTP `429` or `503` response ends the
agent run. Model fallbacks let you configure an ordered sequence of models so
Agent Development Kit (ADK) automatically moves to the next model when the
current model returns a retriable error.

Use model fallbacks to keep your agents responsive across common reliability
scenarios:

*   **Absorb rate limits and outages:** Move from a primary model to a backup
    model when the primary returns an HTTP `429` (Too Many Requests) or `503`
    (Service Unavailable) error.
*   **Degrade gracefully by tier:** Pair a flagship reasoning model with a
    faster, higher-quota model as a backup during peak traffic.
*   **Fail over across providers:** Configure a backup model from a different
    provider, such as falling back from a Gemini model to a Claude model.

Because a fallback model implements the standard ADK model interface, you pass
it directly as your agent's model without changing your tools, sessions,
callbacks, or workflows.

## Get started

Configure a fallback model with your primary model first and one or more backup
models after it, then pass the fallback model to your agent:

=== "Python"

    ```python
    from google.adk.agents import LlmAgent
    from google.adk.models import FallbackModel

    agent = LlmAgent(
        name="reliable_agent",
        model=FallbackModel(
            models=["gemini-pro-latest", "gemini-flash-latest"],
        ),
        instruction="You are a helpful assistant.",
    )
    ```

=== "Go"

    ```go
    package main

    import (
    	"context"
    	"log"
    	"os"

    	"google.golang.org/adk/v2/agent/llmagent"
    	"google.golang.org/adk/v2/exp/fallbackmodel"
    	"google.golang.org/adk/v2/model"
    	"google.golang.org/adk/v2/model/gemini"
    	"google.golang.org/genai"
    )

    func main() {
    	ctx := context.Background()
    	cfg := &genai.ClientConfig{APIKey: os.Getenv("GOOGLE_API_KEY")}

    	primary, err := gemini.NewModel(ctx, "gemini-pro-latest", cfg)
    	if err != nil {
    		log.Fatalf("Failed to create primary model: %v", err)
    	}
    	backup, err := gemini.NewModel(ctx, "gemini-flash-latest", cfg)
    	if err != nil {
    		log.Fatalf("Failed to create backup model: %v", err)
    	}

    	llm, err := fallbackmodel.New(fallbackmodel.Config{
    		Models: []model.LLM{primary, backup},
    	})
    	if err != nil {
    		log.Fatalf("Failed to create fallback model: %v", err)
    	}

    	reliableAgent, err := llmagent.New(llmagent.Config{
    		Name:        "reliable_agent",
    		Model:       llm,
    		Instruction: "You are a helpful assistant.",
    	})
    	if err != nil {
    		log.Fatalf("Failed to create agent: %v", err)
    	}
    	_ = reliableAgent
    }
    ```

When the primary model returns a retriable HTTP status code, ADK rolls back any
in-place request edits made by the failed attempt, updates the request's model
name to the next entry, and sends the request to the backup model. The agent
receives a standard response, and traces record the model that served the turn.

## Configure model fallbacks

ADK tries each configured model in order, attempting each model once per turn.
Before calling a model that has backups after it, ADK snapshots the mutable
parts of the request (such as contents and generation config) and restores them
if that attempt fails with a retriable status. Restoring the snapshot prevents
provider-specific headers, appended turns, or preprocessed settings from leaking
into the backup model's call.

When you design your fallback chain, consider the following implementation
decisions to get reliable results.

### Customize retriable HTTP status codes

By default, ADK fails over only when a provider error carries one of these HTTP
status codes: `429` (Too Many Requests), `500` (Internal Server Error), `502`
(Bad Gateway), `503` (Service Unavailable), or `504` (Gateway Timeout).

ADK deliberately excludes HTTP `408` (Request Timeout) and errors without an
HTTP status code—such as connection resets, DNS failures, or canceled
contexts—from default failover. A timeout or dropped connection does not tell
ADK whether the first provider already processed and billed the request, so
failing over automatically could execute the same prompt twice.

You can narrow the status code set (for example, failing over only on `429`) or
extend the defaults for providers that use other overload statuses, such as HTTP
`529` from Anthropic:

=== "Python"

    Extend `FallbackModel.DEFAULT_STATUS_CODES` or pass a custom `frozenset` to
    `retriable_status_codes`:

    ```python
    from google.adk.models import FallbackModel

    model = FallbackModel(
        models=["gemini-pro-latest", "gemini-flash-latest"],
        retriable_status_codes=FallbackModel.DEFAULT_STATUS_CODES | {529},
    )
    ```

=== "Go"

    Append to `fallbackmodel.DefaultStatusCodes()` (which returns a fresh slice
    on each call) and pass it in `RetriableStatusCodes`. You can also pass an
    optional `Logger` to record each failover at `DEBUG` level:

    ```go
    import (
    	"log/slog"

    	"google.golang.org/adk/v2/exp/fallbackmodel"
    	"google.golang.org/adk/v2/model"
    	"google.golang.org/adk/v2/model/anthropicmodel"
    )

    codes := append(fallbackmodel.DefaultStatusCodes(), anthropicmodel.StatusOverloaded)

    llm, err := fallbackmodel.New(fallbackmodel.Config{
    	Models:               []model.LLM{primary, backup},
    	RetriableStatusCodes: codes,
    	Logger:               slog.Default(),
    })
    ```

### Combine per-model settings and cross-provider backups

Model fallback tries each entry once and leaves single-model retries to the
individual model's configuration. Keeping retries at the model layer avoids
multiplying retry attempts across two independent layers.

Pass configured model instances instead of plain model names whenever a primary
or backup model needs its own retry policy, client settings, or provider class:

=== "Python"

    ```python
    from google.adk.agents import LlmAgent
    from google.adk.models import FallbackModel
    from google.adk.models.google_llm import Gemini
    from google.genai import types

    agent = LlmAgent(
        name="reliable_agent",
        model=FallbackModel(
            models=[
                Gemini(
                    model="gemini-pro-latest",
                    retry_options=types.HttpRetryOptions(attempts=3),
                ),
                "gemini-flash-latest",
            ],
        ),
        instruction="You are a helpful assistant.",
    )
    ```

    If every model you use goes through LiteLLM, you can also configure
    provider-level fallbacks with `LiteLlm(model=..., fallbacks=[...])`, or
    include a `LiteLlm` instance as an entry inside `FallbackModel`.

=== "Go"

    ```go
    import (
    	"context"
    	"os"

    	"google.golang.org/adk/v2/agent/llmagent"
    	"google.golang.org/adk/v2/exp/fallbackmodel"
    	"google.golang.org/adk/v2/model"
    	"google.golang.org/adk/v2/model/anthropicmodel"
    	"google.golang.org/adk/v2/model/gemini"
    	"google.golang.org/genai"
    )

    primary, err := gemini.NewModel(ctx, "gemini-pro-latest", &genai.ClientConfig{
    	APIKey: os.Getenv("GOOGLE_API_KEY"),
    })
    if err != nil {
    	return err
    }

    maxRetries := 2
    backup, err := anthropicmodel.NewModel(ctx, "claude-sonnet-4-6", anthropicmodel.ClientConfig{
    	APIKey:     os.Getenv("ANTHROPIC_API_KEY"),
    	MaxRetries: &maxRetries,
    })
    if err != nil {
    	return err
    }

    llm, err := fallbackmodel.New(fallbackmodel.Config{
    	Models: []model.LLM{primary, backup},
    })
    if err != nil {
    	return err
    }

    reliableAgent, err := llmagent.New(llmagent.Config{
    	Name:        "reliable_agent",
    	Model:       llm,
    	Instruction: "You are a helpful assistant.",
    })
    ```

    In Go, construct each model explicitly (or use `model.NewLLM` if you have
    registered name patterns) and pass the resulting `model.LLM` values in
    `Config.Models`.

If you need to choose between models dynamically per request based on input
content or complexity—rather than failing over in a fixed order—use
[Model routing](routing.md) where supported.

### Handle failures when all models fail

If every model in the fallback sequence fails, ADK propagates the last model's
error to the agent flow. ADK also propagates errors that are not retriable, as
well as any streaming error that occurs after a model has already yielded its
first response chunk—because splicing output from two different models into a
single turn would corrupt the response.

To return a user-friendly fallback message instead of ending the run with an
error, handle model errors in an error callback (or the equivalent
[plugin](/plugins/) hook):

=== "Python"

    ```python
    from google.adk.agents import LlmAgent
    from google.adk.agents.callback_context import CallbackContext
    from google.adk.models import FallbackModel
    from google.adk.models.llm_request import LlmRequest
    from google.adk.models.llm_response import LlmResponse
    from google.genai import types


    def on_model_error(
        callback_context: CallbackContext,
        llm_request: LlmRequest,
        error: Exception,
    ) -> LlmResponse:
        return LlmResponse(
            content=types.Content(
                role="model",
                parts=[
                    types.Part.from_text(
                        text="All models are unavailable. Please try again."
                    )
                ],
            )
        )


    agent = LlmAgent(
        name="reliable_agent",
        model=FallbackModel(models=["gemini-pro-latest", "gemini-flash-latest"]),
        instruction="You are a helpful assistant.",
        on_model_error_callback=on_model_error,
    )
    ```

=== "Go"

    ```go
    import (
    	"google.golang.org/adk/v2/agent"
    	"google.golang.org/adk/v2/agent/llmagent"
    	"google.golang.org/adk/v2/model"
    	"google.golang.org/genai"
    )

    onModelError := func(
    	ctx agent.Context,
    	req *model.LLMRequest,
    	err error,
    ) (*model.LLMResponse, error) {
    	return &model.LLMResponse{
    		Content: genai.NewContentFromText(
    			"All models are unavailable. Please try again.",
    			genai.RoleModel,
    		),
    	}, nil
    }

    reliableAgent, err := llmagent.New(llmagent.Config{
    	Name:                  "reliable_agent",
    	Model:                 llm,
    	Instruction:           "You are a helpful assistant.",
    	OnModelErrorCallbacks: []llmagent.OnModelErrorCallback{onModelError},
    })
    ```

## Configuration options

The following options control the ordered model list, failover status codes, and
optional diagnostics for each supported language.

=== "Python"

    Configure `google.adk.models.FallbackModel` with these fields:

    | Option | Type | Default | Description |
    | :--- | :--- | :--- | :--- |
    | `models` | `list[str \| BaseLlm]` | Required | Ordered list of model names or `BaseLlm` instances to try. Must contain at least one entry; the first entry is the primary model. |
    | `retriable_status_codes` | `frozenset[int]` | `FallbackModel.DEFAULT_STATUS_CODES` (`{429, 500, 502, 503, 504}`) | HTTP status codes that trigger failover to the next model. Pass an empty `frozenset()` to disable failover. |

    The inherited `model` attribute is derived automatically from the first
    entry of `models`; do not pass `model` to the `FallbackModel` constructor.
    Each failover is logged at `WARNING` level on the `google_adk` logger.

=== "Go"

    Configure `google.golang.org/adk/v2/exp/fallbackmodel.Config` and pass it to
    `fallbackmodel.New`:

    | Option | Type | Default | Description |
    | :--- | :--- | :--- | :--- |
    | `Models` | `[]model.LLM` | Required | Ordered slice of `model.LLM` instances to try. Must contain at least one non-nil entry; the first entry is the primary model. |
    | `RetriableStatusCodes` | `[]int` | `fallbackmodel.DefaultStatusCodes()` (`429`, `500`, `502`, `503`, `504`) | HTTP status codes that trigger failover to the next model. When empty, ADK uses `DefaultStatusCodes()`. |
    | `Logger` | `*slog.Logger` | `nil` | Optional structured logger that receives a `DEBUG` record on each failover (`model`, `status_code`, and `next_model`). When `nil`, no fallback records are logged. |

    The returned `model.LLM` holds no per-call state and is safe for concurrent
    use when the wrapped models are safe for concurrent use.

## Limitations

Consider these limitations when using model fallbacks:

*   **Experimental status and feature flag:** The API may change in future
    releases. In Python, `FallbackModel` is enabled by default, emits an
    experimental warning on first construction, and raises an error if you set
    the `ADK_DISABLE_FALLBACK_MODEL` environment variable.
*   **Status-based failover only:** Errors without a recognized HTTP status
    code—such as unreachable hosts, dropped sockets, DNS failures, and canceled
    contexts—propagate without falling back. In Python, ADK also treats
    LiteLLM's `APIConnectionError` and `APIResponseValidationError` as carrying
    no status even though LiteLLM assigns them status `500`. In Go, ADK reads
    status codes from `genai.APIError.Code` or an exported `int` `StatusCode`
    field along the error's unwrap chain.
*   **No mid-stream failover:** Once a model yields its first response in a turn
    (or, in Go, a non-retriable error), the turn stays with that model and later
    errors propagate.
*   **Capabilities come from the primary model:** ADK builds each request using
    the primary model's reported capabilities (and in Go, its Google backend
    variant) before calling any model. Keep backup models compatible with the
    features your primary model requires, such as combining tools with an output
    schema.
*   **Live session constraints:**
    *   In Python, `FallbackModel.connect()` fails over only while establishing
        a new live connection; errors after the connection opens propagate. A
        reconnect carrying a session-resumption handle stays pinned to the model
        that issued it during the same run, and a handle carried into a new run
        pins to the primary model by name (raising `ValueError` if multiple
        entries share that name). Wrapping a `Gemini` model also prevents the
        live flow from applying Vertex AI's automatic
        `session_resumption.transparent` default.
    *   In Go, `fallbackmodel` does not support live sessions (`RunLive`),
        because Go's live flow requires a direct `*genai.Client`.
*   **Deferred model resolution in Python:** String entries in `models` are
    resolved through `LLMRegistry` on first use so unused provider packages are
    not imported at startup. As a result, a misspelled backup model name fails
    only when failover reaches that entry. In Go, all entries are constructed
    before calling `fallbackmodel.New`.

## Next steps

*   [Route between models](routing.md) to dynamically choose models per request
    using a routing function.
*   [Google Gemini models](google-gemini/index.md) to configure Gemini models,
    authentication, and client options.
*   [Types of callbacks](/callbacks/types-of-callbacks/) to intercept model
    errors with `on_model_error_callback` or `OnModelErrorCallbacks`.
