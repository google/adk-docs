# Build a live streaming agent with Go

Supported in ADKGo v2.0.0Experimental

With this quickstart, you learn how to build a Go agent using Agent Development Kit (ADK) for real-time, bidirectional voice communication over the Gemini Live API. You install ADK Go, create a Google Search agent, and test live streaming in the ADK web interface.

Prerequisites

Make sure you have Go 1.26.10 or later installed.

## Supported models for voice streaming

Voice streaming requires a Gemini model that supports the Gemini Live API. Find the model IDs that support live streaming in the documentation:

- [Supported models for live agents](https://adk.dev/live/models/index.md)
- [Google AI Studio: Gemini Live API](https://ai.google.dev/gemini-api/docs/models#audio-models)
- [Google Cloud: Gemini Live API](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/live-api)

Model support versions

Gemini 3.8 Live on Google Cloud requires `google.golang.org/adk/v2` v2.8.0 or later. Running `go get google.golang.org/adk/v2` installs the latest release.

## Set up your environment and install ADK Go

Create a project directory and initialize a Go module:

```bash
mkdir -p adk-streaming/app
cd adk-streaming/app
go mod init adk-streaming
```

```powershell
New-Item -ItemType Directory -Force -Path adk-streaming/app
cd adk-streaming/app
go mod init adk-streaming
```

Add ADK Go 2.0 as a dependency:

```bash
go get google.golang.org/adk/v2
```

## Project structure

Create the following files in your `adk-streaming/` project directory:

```console
adk-streaming/          # Project folder
└── app/                # Application folder
    ├── .env            # Environment variables (API key or Google Cloud project)
    ├── go.mod          # Go module definition
    └── agent.go        # Agent definition and web launcher
```

### Create the `agent.go` file

Add the following code to `adk-streaming/app/agent.go`.

For the model name passed to `gemini.NewModel`, enter a model ID that supports the Gemini Live API from [Supported models for voice streaming](#supported-models).

app/agent.go

```go
package main

import (
    "context"
    "log"
    "os"

    "google.golang.org/adk/v2/agent"
    "google.golang.org/adk/v2/agent/llmagent"
    "google.golang.org/adk/v2/cmd/launcher"
    "google.golang.org/adk/v2/cmd/launcher/full"
    "google.golang.org/adk/v2/model/gemini"
    "google.golang.org/adk/v2/tool"
    "google.golang.org/adk/v2/tool/geminitool"
    "google.golang.org/genai"
)

func main() {
    ctx := context.Background()

    // Fill in the latest model ID that supports the Gemini Live API from:
    // https://adk.dev/live/get-started/streaming-go/#supported-models
    model, err := gemini.NewModel(ctx, "...", &genai.ClientConfig{})
    if err != nil {
        log.Fatalf("Failed to create model: %v", err)
    }

    rootAgent, err := llmagent.New(llmagent.Config{
        // A unique name for the agent.
        Name: "basic_search_agent",
        // The LLM that the agent uses.
        Model: model,
        // A short description of the agent's purpose.
        Description: "Agent to answer questions using Google Search.",
        // Instructions to set the agent's behavior.
        Instruction: "You are an expert researcher. You always stick to the facts.",
        // Add the GoogleSearch tool to ground responses with Google Search.
        Tools: []tool.Tool{
            geminitool.GoogleSearch{},
        },
    })
    if err != nil {
        log.Fatalf("Failed to create agent: %v", err)
    }

    config := &launcher.Config{
        AgentLoader: agent.NewSingleLoader(rootAgent),
    }

    l := full.NewLauncher()
    if err := l.Execute(ctx, config, os.Args[1:]); err != nil {
        log.Fatalf("Run failed: %v\n\n%s", err, l.CommandLineSyntax())
    }
}
```

The `agent.go` file defines the agent and wires it to the ADK launcher so you can run the ADK web interface directly from the command line. Leaving `&genai.ClientConfig{}` empty lets `google.golang.org/genai` read the backend and credentials from your environment variables, so the same code works with both Google AI Studio and Google Cloud.

The `llmagent.New` constructor and `geminitool.GoogleSearch{}` tool handle interactions with the LLM and [grounding with Google Search](https://ai.google.dev/gemini-api/docs/grounding?lang=go), so you can focus on the agent's purpose and behavior.

Resolve the module dependencies from `adk-streaming/app/`:

```bash
go mod tidy
```

## Set up the platform

To run the agent, choose a platform from either Google AI Studio or Google Cloud:

1. Get an API key from [Google AI Studio](https://aistudio.google.com/apikey).

1. On macOS or Linux, create an `.env` file in `adk-streaming/app/` and add the following variables. Do not commit `.env` to source control. On Windows, set these variables in PowerShell in the next section instead.

   app/.env

   ```bash
   export GOOGLE_GENAI_USE_ENTERPRISE=FALSE
   export GOOGLE_API_KEY="PASTE_YOUR_ACTUAL_API_KEY_HERE"
   ```

1. Replace `PASTE_YOUR_ACTUAL_API_KEY_HERE` with your actual API key.

1. Use an existing [Google Cloud](https://cloud.google.com/) account and project, or create a new one:

   - Set up a [Google Cloud project](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/start).
   - Install the [gcloud CLI](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/start).
   - Authenticate using Application Default Credentials by running `gcloud auth application-default login`.
   - [Enable the Gemini platform API](https://console.cloud.google.com/flows/enableapi?apiid=aiplatform.googleapis.com).

1. On macOS or Linux, create an `.env` file in `adk-streaming/app/`, add the following variables, and update the project ID and regional location. Do not commit `.env` to source control. On Windows, set these variables in PowerShell in the next section instead.

   app/.env

   ```bash
   export GOOGLE_GENAI_USE_ENTERPRISE=TRUE
   export GOOGLE_CLOUD_PROJECT="PASTE_YOUR_ACTUAL_PROJECT_ID"
   export GOOGLE_CLOUD_LOCATION="us-central1"
   ```

For more information on connecting to Google Cloud from ADK agents, see [Connect to Google Cloud](https://adk.dev/get-started/google-cloud/index.md).

## Try the agent with ADK Web

Load your environment variables and launch ADK Web from the `adk-streaming/app/` directory.

```bash
source .env
go run agent.go web api webui
```

```powershell
# Google AI Studio:
$env:GOOGLE_GENAI_USE_ENTERPRISE = "FALSE"
$env:GOOGLE_API_KEY = "PASTE_YOUR_ACTUAL_API_KEY_HERE"

# Or Google Cloud Agent Platform:
# $env:GOOGLE_GENAI_USE_ENTERPRISE = "TRUE"
# $env:GOOGLE_CLOUD_PROJECT = "PASTE_YOUR_ACTUAL_PROJECT_ID"
# $env:GOOGLE_CLOUD_LOCATION = "us-central1"

go run agent.go web api webui
```

Caution: ADK Web for development only

Do not use ADK Web in production deployments. Use ADK Web for development and debugging only.

Open the URL printed in your terminal, `http://localhost:8080`, directly in your browser. It redirects to `http://localhost:8080/ui/`. The ADK Web server runs locally on `localhost`. Select `basic_search_agent`.

### Try with voice

To try with voice, reload the browser tab, click the microphone button to enable voice input, and ask the following questions aloud. The agent calls the `geminitool.GoogleSearch` tool to retrieve current information and responds with streaming voice audio.

- What is the weather in New York?
- What is the time in New York?
- What is the weather in Paris?
- What is the time in Paris?

Text input not supported for Live models

Do not use the text input with native-audio, live-only models, including Gemini Live models. Typing a message in ADK Web sends a non-live request to `/run_sse`, which live-only models reject.

### Stop the server

Stop ADK Web by pressing `Ctrl-C` in the terminal.

You have built and run your first live streaming agent with ADK Go.

## Next steps: build a custom streaming app

To build a custom Go web server that connects WebSocket clients to your live agent with `controllers.RuntimeAPIController` and `RunLiveHandler` or `Runner.RunLive`, see the [ADK Go bidirectional streaming example](https://github.com/google/adk-go/tree/main/examples/bidi). To learn more about live agent concepts, see [Sessions](https://adk.dev/live/sessions/index.md), [Events](https://adk.dev/live/events/index.md), and [Build a custom server](https://adk.dev/live/custom-server/index.md).
