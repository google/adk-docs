# Use the Web Interface

Supported in ADKPython v0.1.0TypeScript v0.2.0Go v0.1.0Java v0.1.0Kotlin v0.1.0

The ADK web interface lets you test your agents directly in the browser. This tool provides a simple way to interactively develop and debug your agents.

Caution: ADK Web for development only

ADK Web is ***not meant for use in production deployments***. You should use ADK Web for development and debugging purposes only.

Key features of the ADK web interface include:

- **Chat interface**: Send messages to your agents and view responses in real-time
- **Session management**: Create and switch between sessions
- **State inspection**: View and modify session state during development
- **Event history**: Inspect all events generated during agent execution
- **Visual Builder**: Design agents visually with a drag-and-drop workflow editor and an AI-powered assistant (Python only, [learn more](/visual-builder/))

## Start the web interface

Use the following command to start the ADK web interface:

```shell
adk web
```

```shell
npx adk web
```

In ADK Go, the web interface is not a standalone CLI tool. Instead, you embed the launcher directly in your agent's `main.go` and pass arguments at runtime. The `full.NewLauncher()` helper bundles the web server, REST API, and Web UI into a single binary:

main.go

```go
import (
    "google.golang.org/adk/v2/cmd/launcher"
    "google.golang.org/adk/v2/cmd/launcher/full"
)

func main() {
    // ... build your agent and config ...
    l := full.NewLauncher()
    if err := l.Execute(ctx, config, os.Args[1:]); err != nil {
        log.Fatalf("Run failed: %v\n\n%s", err, l.CommandLineSyntax())
    }
}
```

Then start the web interface by passing the `web`, `api`, and `webui` subcommands on the command line:

```shell
go run agent.go web api webui
```

In ADK Java, the web interface and the API server are bundled together.

With Maven, compile and run the ADK web server:

```console
mvn compile exec:java \
 -Dexec.args="--adk.agents.source-dir=src/main/java/agents --server.port=8000"
```

With Gradle, the `build.gradle` or `build.gradle.kts` build file should have the following Java plugin in its plugins section:

```groovy
plugins {
    id('java')
    // other plugins
}
```

Then, elsewhere in the build file, at the top-level, create a new task:

```groovy
tasks.register('runADKWebServer', JavaExec) {
    dependsOn classes
    classpath = sourceSets.main.runtimeClasspath
    mainClass = 'com.google.adk.web.AdkWebServer'
    args '--adk.agents.source-dir=src/main/java/agents', '--server.port=8000'
}
```

On the command-line, run the following command:

```console
gradle runADKWebServer
```

In ADK Kotlin, the web interface is not a standalone CLI tool. Add the `google-adk-kotlin-webserver` dependency to your `build.gradle.kts` as shown in the [Kotlin Quickstart](/get-started/kotlin/#run-with-web-interface) and configure the `application` plugin so you can launch a web entry point:

WebMain.kt

```kotlin
package com.example.agent

import com.google.adk.kt.webserver.AdkServerConfig
import com.google.adk.kt.webserver.dev.AdkDevServer

fun main() {
    // inMemory() supplies the agent loader and the session and artifact
    // services, keeping their state in the process.
    val server = AdkDevServer(AdkServerConfig.inMemory(HelloTimeAgent.rootAgent))

    println("Starting ADK dev server on http://localhost:8080")
    server.start(wait = true)
}
```

Run the web server from the command line using Gradle's `-PmainClass` property to select the web entry point:

```console
gradle run -PmainClass=com.example.agent.WebMainKt
```

## Common options

The following tables show frequently used options for configuring the web interface.

| Option                   | Description                        | Default                                                      |
| ------------------------ | ---------------------------------- | ------------------------------------------------------------ |
| `--port`                 | Port to run the server on          | `8000`                                                       |
| `--host`                 | Host binding address               | `127.0.0.1`                                                  |
| `--session_service_uri`  | Custom session storage URI         | Per-agent SQLite at `<agents_dir>/<agent>/.adk/session.db`   |
| `--artifact_service_uri` | Custom artifact storage URI        | Per-agent directory at `<agents_dir>/<agent>/.adk/artifacts` |
| `--reload/--no-reload`   | Enable auto-reload on code changes | `true`                                                       |

| Option                   | Description                        | Default                |
| ------------------------ | ---------------------------------- | ---------------------- |
| `--port`                 | Port to run the server on          | `8000`                 |
| `--host`                 | Host binding address               | `127.0.0.1`            |
| `--session_service_uri`  | Custom session storage URI         | In-memory              |
| `--artifact_service_uri` | Custom artifact storage URI        | Local `.adk/artifacts` |
| `--reload/--no-reload`   | Enable auto-reload on code changes | `true`                 |

Options are split across the `web`, `api`, and `webui` subcommands. Pass settings after the relevant subcommand keyword.

**`web` subcommand flags** (passed directly after `web`):

| Option                   | Description                                                                                                                                                        | Default     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| `-host`                  | Host binding address. Use `0.0.0.0` to listen on all interfaces, such as inside a container (ADK Go v2.5.0 and higher; earlier releases listen on all interfaces). | `127.0.0.1` |
| `-port`                  | Port for the HTTP server                                                                                                                                           | `8080`      |
| `-write-timeout`         | Timeout for writing HTTP responses                                                                                                                                 | `15s`       |
| `-read-timeout`          | Timeout for reading HTTP requests                                                                                                                                  | `15s`       |
| `-idle-timeout`          | Keep-alive idle connection timeout                                                                                                                                 | `60s`       |
| `-shutdown-timeout`      | Graceful shutdown wait time                                                                                                                                        | `15s`       |
| `-otel_to_cloud`         | Export OpenTelemetry data to GCP                                                                                                                                   | `false`     |
| `-h2c`                   | Serve cleartext HTTP/2 with prior knowledge. Don't expose it to untrusted networks (ADK Go v2.2.0 and higher).                                                     | `false`     |
| `-max_request_body_size` | Maximum request body size in bytes (ADK Go v2.5.0 and higher).                                                                                                     | 10 MiB      |

**`api` subcommand flags** (passed after `api`):

| Option               | Description                                                                                                                                                                                                                                                                                                                   | Default          |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| `-webui_address`     | Origin of the ADK web interface as seen from the browser, allowed for CORS. In ADK Go v2.5.0 and higher, the REST API also refuses other cross-origin browser requests with HTTP 403. The value `*` allows any origin and turns off this check and the DNS rebinding check, so don't use it on a publicly accessible service. | `localhost:8080` |
| `-path_prefix`       | URL path prefix for the REST API                                                                                                                                                                                                                                                                                              | `/api`           |
| `-sse-write-timeout` | Timeout for SSE (streaming) responses                                                                                                                                                                                                                                                                                         | `120s`           |
| `-trace_capacity`    | Max in-memory traces to retain                                                                                                                                                                                                                                                                                                | `10000`          |
| `-include_debug_api` | Serve the debug trace and agent graph endpoints that the Traces and agent structure panels in the web interface need. Don't enable it in production (ADK Go v2.3.0 and higher).                                                                                                                                               | `false`          |

In ADK Go v2.5.0 and higher, the `-host` and `-webui_address` values also help mitigate DNS rebinding for the REST API. When `-host` is a loopback address, the REST API refuses requests whose `Host` header is neither loopback nor the host in `-webui_address` with HTTP 403.

**`webui` subcommand flags** (passed after `webui`):

| Option                | Description                           | Default                     |
| --------------------- | ------------------------------------- | --------------------------- |
| `-api_server_address` | REST API URL as seen from the browser | `http://localhost:8080/api` |

Kotlin options are configured in `AdkServerConfig` settings.

**`AdkServerConfig` properties:**

| Property                | Description                                                                                                                                                              | Default                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| `port`                  | Port to run the server on (`AdkServerConfig.DEFAULT_PORT`)                                                                                                               | `8080`                                                |
| `host`                  | Host binding address (`AdkServerConfig.DEFAULT_HOST`)                                                                                                                    | `127.0.0.1`                                           |
| `sessionService`        | Session storage implementation (for example, `InMemorySessionService`)                                                                                                   | Required (`InMemorySessionService` via `inMemory()`)  |
| `artifactService`       | Artifact storage implementation (for example, `InMemoryArtifactService`)                                                                                                 | Required (`InMemoryArtifactService` via `inMemory()`) |
| `appLoader`             | Loader supplying the `App` instances to serve (for example, `InMemoryAppLoader`)                                                                                         | Required (`InMemoryAppLoader` via `inMemory()`)       |
| `captureMessageContent` | Record prompt and response content in telemetry spans so the Dev UI trace view can display them (for local development only)                                             | `false`                                               |
| `webUiEnabled`          | Whether to mount the Development UI. Overridden by the `adk.web.ui.enabled` JVM system property (`true`/`false`)                                                         | `true` for `AdkDevServer`                             |
| `allowOrigins`          | Cross-origin browser origins allowed in addition to same-origin requests (literal origins, `"*"`, or `"regex:<pattern>"`). Avoid `"*"` outside trusted local development | `emptyList()`                                         |
| `allowRemoteRequests`   | Allow non-loopback peers and proxied or tunneled requests. `AdkDevServer` rejects remote callers by default even if `host` is widened                                    | `false` for `AdkDevServer`                            |

## Usage telemetry

The ADK Web UI collects anonymous usage telemetry to understand feature adoption, discover usability issues, and improve your overall developer experience. Data collection is OFF by default until you explicitly choose to enable it.

You can enable or disable usage telemetry at any time by navigating to User Settings, the user icon on the top right of the screen, in the Web UI. This setting updates a single unified preference stored locally on your machine at `~/.adk/config.json`. If you prefer, you can manually deactivate data collection by editing this file directly and setting the `telemetry` attribute to `false`:

```json
{
  "telemetry": false
}
```

**What data is collected**

When enabled, Web UI telemetry captures standard page events and feature interaction, including:

- **Standard Navigation**: Page views, session starts, and active session duration.
- **Environment**: ADK version and runtime language.
- **Feature Usage**: Using the builder mode feature, using the agent chat, toggling execution trace or event log viewers, creating evaluation sets, and clicking the agent structure graph view.

**What data is not collected**

The Web UI does not collect sensitive, private, or personal data, specifically:

- Contents of agent prompts, system instructions, or LLM responses.
- User credentials, usernames, API keys, OAuth tokens, or secrets.
- Google Cloud Project IDs or Cloud Account details.
- Personally Identifiable Information (PII).
