# OpenAI models for ADK agents

<div class="language-support-tag">
   <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v2.10.0</span><span class="lst-go">Go v2.1.0</span><span class="lst-kotlin">Kotlin v1.4.0</span>
</div>

You can use OpenAI models with ADK. How you connect depends on the language:

- **Go — native support:** ADK Go provides a direct `openaimodel` package that implements the `model.LLM` interface, targeting the OpenAI Responses API or the [Chat Completions API](#chat-completions-api). [Get started](#get-started).
- **Python — native support:** ADK Python provides `OpenAIResponsesLlm` and `OpenAILlm` in `google.adk.integrations.openai`, which target the OpenAI Responses API and the [Chat Completions API](#chat-completions-api). [Get started](#get-started). You can also reach OpenAI models through the LiteLLM connector; see [LiteLLM](/agents/models/litellm/).
- **Kotlin — native support:** ADK Kotlin provides a `ChatCompletions` model in `com.google.adk.kt.models.openai` that targets the OpenAI Chat Completions API. [Get started](#get-started).

!!! example "Experimental in Go"

    The OpenAI model support feature is experimental in ADK Go. It may have limitations and its behavior may change.

## Get started

ADK Python provides `OpenAIResponsesLlm` (Responses API) and `OpenAILlm` ([Chat Completions API](#chat-completions-api)). In Go, the `openaimodel` package implements the `model.LLM` interface and uses the OpenAI Responses API by default, or the [Chat Completions API](#chat-completions-api) when `ClientConfig.API` selects it.
The following code example shows a basic implementation for using OpenAI models in your agents:

=== "Python"

    Requires the `openai` extra: `pip install "google-adk[openai]"`.

    === "Responses API"

        ```python
        from google.adk.agents import LlmAgent
        from google.adk.integrations.openai import OpenAIResponsesLlm

        # Instantiate the model
        llm = OpenAIResponsesLlm(model="gpt-4o-mini")

        # Create the agent
        agent = LlmAgent(
            name="openai_agent",
            model=llm,
            instruction="You are a helpful AI assistant.",
        )
        ```

    === "Chat Completions API"

        ```python
        import os

        from google.adk.agents import LlmAgent
        from google.adk.integrations.openai import OpenAILlm

        # Instantiate the model on the Chat Completions API
        llm = OpenAILlm(model="gpt-4o-mini", api_key=os.getenv("OPENAI_API_KEY"))

        # Create the agent
        agent = LlmAgent(
            name="openai_agent",
            model=llm,
            instruction="You are a helpful AI assistant.",
        )
        ```

        For a complete, runnable sample, see [contributing/samples/models/hello_world_openai/](https://github.com/google/adk-python/tree/v2.14.0/contributing/samples/models/hello_world_openai) in the ADK Python repository.

=== "Go"

    === "Responses API"

        ```go
        import (
        	"context"
        	"log"

        	"github.com/openai/openai-go/v3"
        	"google.golang.org/adk/v2/agent/llmagent"
        	"google.golang.org/adk/v2/model/openaimodel"
        )

        // Instantiate the model
        llm, err := openaimodel.NewModel(context.Background(), openai.ChatModelGPT4oMini, &openaimodel.ClientConfig{})
        if err != nil {
          log.Fatal(err)
        }

        // Create the agent
        agent, err := llmagent.New(llmagent.Config{
          Name:        "openai_agent",
          Model:       llm,
          Instruction: "You are a helpful AI assistant.",
        })
        if err != nil {
          log.Fatal(err)
        }
        ```

        For a complete, runnable sample, see [examples/openai/responses/](https://github.com/google/adk-go/tree/main/examples/openai/responses) in the ADK Go repository.

    === "Chat Completions API"

        Requires ADK Go v2.5.0 or later.

        ```go
        import (
        	"context"
        	"log"
        	"os"

        	"github.com/openai/openai-go/v3"
        	"google.golang.org/adk/v2/agent/llmagent"
        	"google.golang.org/adk/v2/model/openaimodel"
        )

        // Instantiate the model on the Chat Completions API
        llm, err := openaimodel.NewModel(context.Background(), openai.ChatModelGPT4oMini, &openaimodel.ClientConfig{
          APIKey: os.Getenv("OPENAI_API_KEY"),
          API:    openaimodel.APIChatCompletions,
        })
        if err != nil {
          log.Fatal(err)
        }

        // Create the agent
        agent, err := llmagent.New(llmagent.Config{
          Name:        "openai_agent",
          Model:       llm,
          Instruction: "You are a helpful AI assistant.",
        })
        if err != nil {
          log.Fatal(err)
        }
        ```

        For a complete, runnable sample, see [examples/openai/completions/](https://github.com/google/adk-go/tree/main/examples/openai/completions) in the ADK Go repository.

=== "Kotlin"

	```kotlin
	import com.google.adk.kt.agents.Instruction
	import com.google.adk.kt.agents.LlmAgent
	import com.google.adk.kt.models.openai.ChatCompletions

	// Instantiate the model on the Chat Completions API
	val llm = ChatCompletions(name = "gpt-4o-mini", apiKey = System.getenv("OPENAI_API_KEY"))

	// Create the agent
	val agent =
	  LlmAgent(
		name = "openai_agent",
		model = llm,
		instruction = Instruction("You are a helpful AI assistant."),
	  )
	```

	For a complete, runnable sample, see [examples/.../chatcompletions/](https://github.com/google/adk-kotlin/tree/v1.5.0/examples/src/main/kotlin/com/google/adk/kt/examples/chatcompletions) in the ADK Kotlin repository.

## Chat Completions API {#chat-completions-api}

<div class="language-support-tag">
   <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v2.10.0</span><span class="lst-go">Go v2.5.0</span><span class="lst-kotlin">Kotlin v1.4.0</span><span class="lst-preview">Experimental</span>
</div>

By default, `openaimodel` sends requests to the OpenAI
[Responses API](https://platform.openai.com/docs/api-reference/responses)
(`POST /v1/responses`). Nearly every OpenAI-compatible provider implements the
[Chat Completions API](https://platform.openai.com/docs/api-reference/chat)
(`POST /v1/chat/completions`), and some implement only that one. To use it, set
the `API` field of `ClientConfig` to `openaimodel.APIChatCompletions`, as the
Chat Completions API tab under [Get started](#get-started) shows. Agents, tools,
and the runner work the same way with either API.

!!! warning "Set the API key for other providers"

    To reach another OpenAI-compatible provider, set `BaseURL` to its endpoint
    and `APIKey` to its key. When `APIKey` is empty, the `openai-go` SDK falls
    back to the `OPENAI_API_KEY` environment variable and sends that key to
    `BaseURL`.

The two APIs support the same features, with these differences:

- **Generation settings:** `StopSequences`, `FrequencyPenalty`, `PresencePenalty`, and `Seed` are sent to the Chat Completions API. The Responses API has no equivalent fields and returns an error for them.
- **Reasoning output:** The Chat Completions API does not return reasoning text, so responses contain no thought parts, and `ThinkingConfig.IncludeThoughts` is ignored. Reasoning effort and reasoning-token counts work with both APIs.
- **Output token limit:** `MaxOutputTokens` is sent as `max_completion_tokens`. Some compatible servers honor only the older `max_tokens` field, so the limit has no effect there.

## Supported features

- Text generation (streaming and non-streaming)
- Function (tool) calling
- Structured output via `OutputSchema` (JSON schema)
- Reasoning models (e.g. o-series), including reasoning-token accounting
- Token logprobs

## Limitations

- **Limited multimodal input** — audio and video input is not supported. Other media support depends on the language and API:
    - **Python:** `OpenAIResponsesLlm` accepts images and files. `OpenAILlm` (Chat Completions) accepts images only, as inline data or an `http(s)` URL.
    - **Go:** v2.7.0 and later accept images and files on both APIs. On the Chat Completions API, an image cannot be an uploaded file ID and a file cannot be a URL. Earlier versions accept text only.
    - **Kotlin:** `ChatCompletions` accepts images only, as inline data or a URL. Audio or a non-image file in a user turn fails with `IllegalArgumentException`.
- **Function tools only** — built-in tools (Google Search, code execution, etc.) are not supported.
- **Structured output uses OpenAI strict mode** — every field declared in an `OutputSchema` is treated as required.
- Some `GenerateContentConfig` options return an error rather than being silently ignored: `TopK`, multiple candidates, request labels, and safety settings. The Responses API also rejects stop sequences, frequency/presence penalties, and seed, which the [Chat Completions API](#chat-completions-api) supports.

## Configuration options

The `ClientConfig` provides several options for configuring the client:

- `APIKey`: Your OpenAI API key.
- `BaseURL`: Custom endpoint URL, which can be useful for OpenAI-compatible endpoints.
- `HTTPClient`: A custom `*http.Client`.
- `Options`: Advanced `openai-go` request options (`[]option.RequestOption`).
- `API`: The OpenAI API to call: `openaimodel.APIResponses` (the default) or `openaimodel.APIChatCompletions`. See [Chat Completions API](#chat-completions-api).

If `APIKey` or `BaseURL` are left empty, they will automatically fall back to the `OPENAI_API_KEY` and `OPENAI_BASE_URL` environment variables, handled by the default behavior of the underlying `openai-go` SDK.

## OpenAI model authentication

When using OpenAI models, you must provide an API key to authenticate with the OpenAI API. The most direct way to provide this information is to use environment variables or an `.env` file.

The `openaimodel` package also supports OpenAI-compatible endpoints (such as local models served via Ollama, LM Studio, or vLLM) by configuring the base URL. If the endpoint does not serve the Responses API, also set `API` to `openaimodel.APIChatCompletions`, as described in [Chat Completions API](#chat-completions-api).

=== "OpenAI API"

    ```bash
    # .env configuration file
    OPENAI_API_KEY="PASTE_YOUR_OPENAI_API_KEY_HERE"
    ```

=== "OpenAI-compatible Endpoint"

    ```bash
    # .env configuration file
    OPENAI_API_KEY="api-key-if-required"
    OPENAI_BASE_URL="http://localhost:11434/v1" # example: local Ollama endpoint
    ```
