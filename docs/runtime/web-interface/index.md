# Use the Web Interface

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v0.1.0</span><span class="lst-typescript">TypeScript v0.2.0</span><span class="lst-go">Go v0.1.0</span><span class="lst-java">Java v0.1.0</span><span class="lst-kotlin">Kotlin v0.1.0</span>
</div>

The ADK web interface lets you test your agents directly in the browser. This
tool provides a simple way to interactively develop and debug your agents.

![ADK Web Interface](../../assets/adk-web-dev-ui-chat.png)

!!! warning "Caution: ADK Web for development only"

    ADK Web is ***not meant for use in production deployments***. You should use
    ADK Web for development and debugging purposes only.

Key features of the ADK web interface include:

- **Chat interface**: Send messages to your agents and view responses in
  real-time
- **Session management**: Create and switch between sessions
- **State inspection**: View and modify session state during development
- **Event history**: Inspect all events generated during agent execution
- **Visual Builder**: Design agents visually with a drag-and-drop workflow
  editor and an AI-powered assistant (Python only, [learn
  more](/visual-builder/))

## Start the web interface

Use the following command to start the ADK web interface:

=== "Python"

    ```shell
    adk web
    ```

=== "TypeScript"

    ```shell
    npx adk web
    ```

=== "Go"

    In Go, the web interface is not a standalone CLI tool. Instead, you embed
    the launcher directly in your agent's `main.go` and pass arguments at
    runtime. The `full.NewLauncher()` helper bundles the web server, REST API,
    and Web UI into a single binary:

    ```go title="main.go"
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

    Then start the web interface by passing the `web`, `api`, and `webui`
    subcommands on the command line:

    ```shell
    go run agent.go web api webui
    ```

    The `web` keyword activates the HTTP server. `api` adds the ADK REST API
    backend, and `webui` serves the browser-based chat interface. Both `api`
    and `webui` are required to use the web interface together; either can be
    omitted if you only need the API or UI independently.

    The `AgentLoader` field of `launcher.Config` sets which agents the
    launcher serves. To serve several agents from one launcher, create it with
    `agent.NewMultiLoader`. Each agent is listed as a separate app that you can
    select in the web interface. Agent names must be unique:

    ```go
    loader, err := agent.NewMultiLoader(rootAgent, otherAgent)
    if err != nil {
        log.Fatalf("Failed to create agent loader: %v", err)
    }
    config := &launcher.Config{AgentLoader: loader}
    ```

=== "Java"

    Make sure to update the port number.
    === "Maven"
        With Maven, compile and run the ADK web server:
        ```console
        mvn compile exec:java \
         -Dexec.args="--adk.agents.source-dir=src/main/java/agents --server.port=8000"
        ```
    === "Gradle"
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

        Finally, on the command-line, run the following command:
        ```console
        gradle runADKWebServer
        ```


    In Java, the web interface and the API server are bundled together.

=== "Kotlin"

    In Kotlin, the web interface is not a standalone CLI tool. Add the
    `google-adk-kotlin-webserver` dependency to your `build.gradle.kts` as shown
     in the [Kotlin Quickstart](/get-started/kotlin/#run-with-web-interface) and
    configure the `application` plugin so you can launch a web entry point:

    ```kotlin title="build.gradle.kts (partial)"
    plugins {
        kotlin("jvm") version "2.3.21"
        id("com.google.devtools.ksp") version "2.3.9"
        application
    }

    dependencies {
        implementation("com.google.adk:google-adk-kotlin-core:1.7.0")
        implementation("com.google.adk:google-adk-kotlin-webserver:1.7.0")
        ksp("com.google.adk:google-adk-kotlin-processor:1.7.0")
    }

    application {
        mainClass.set(
            project.findProperty("mainClass") as? String
                ?: "com.example.agent.MainKt"
        )
    }
    ```

    Then create a `WebMain.kt` entry point that starts `AdkDevServer`, which
    bundles the ADK REST API, development debug and graph endpoints, and the
    browser-based web interface:

    ```kotlin title="WebMain.kt"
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

    Run the web server from the command line using Gradle's `-PmainClass`
    property to select the web entry point:

    ```console
    gradle run -PmainClass=com.example.agent.WebMainKt
    ```

    To serve several agents from one server, construct `AdkServerConfig` with
    `InMemoryAppLoader` instead of `AdkServerConfig.inMemory(...)`. Each `App`
    appears in the agent selector in the web interface. App names must be
    unique:

    ```kotlin
    import com.google.adk.kt.apps.App
    import com.google.adk.kt.artifacts.InMemoryArtifactService
    import com.google.adk.kt.sessions.InMemorySessionService
    import com.google.adk.kt.webserver.AdkServerConfig
    import com.google.adk.kt.webserver.dev.AdkDevServer
    import com.google.adk.kt.webserver.loaders.InMemoryAppLoader

    val config = AdkServerConfig(
        appLoader = InMemoryAppLoader(
            App(appName = rootAgent.name, rootAgent = rootAgent),
            App(appName = otherAgent.name, rootAgent = otherAgent),
        ),
        sessionService = InMemorySessionService(),
        artifactService = InMemoryArtifactService(),
    )
    AdkDevServer(config).start(wait = true)
    ```

Once started, the server prints the access URL to the console. Open it in your
browser to use the web interface:

=== "Python"

    ```shell
    +-----------------------------------------------------------------------------+
    | ADK Web Server started                                                      |
    |                                                                             |
    | For local testing, access at http://localhost:8000.                         |
    +-----------------------------------------------------------------------------+
    ```

=== "TypeScript"

    ```shell
    +-----------------------------------------------------------------------------+
    | ADK Web Server started                                                      |
    |                                                                             |
    | For local testing, access at http://localhost:8000.                         |
    +-----------------------------------------------------------------------------+
    ```

=== "Go"

    ```shell
    2025/01/01 00:00:00 Starting the web server: &{port:8080 ...}
    2025/01/01 00:00:00 Web servers starts on http://localhost:8080
    2025/01/01 00:00:00        webui:  you can access API using http://localhost:8080/ui/
    2025/01/01 00:00:00        api:  you can access API using http://localhost:8080/api
    ```

=== "Java"

    ```shell
    +-----------------------------------------------------------------------------+
    | ADK Web Server started                                                      |
    |                                                                             |
    | For local testing, access at http://localhost:8000.                         |
    +-----------------------------------------------------------------------------+
    ```

=== "Kotlin"

    ```shell
    Starting ADK dev server on http://localhost:8080
    [main] INFO com.google.adk.kt.webserver.AdkApiServer - AdkDevServer starting on 127.0.0.1:8080
    ...
    [DefaultDispatcher-worker-1] INFO io.ktor.server.Application - Responding at http://127.0.0.1:8080
    ```

    Opening `http://localhost:8080` redirects to the web interface at
    `http://localhost:8080/dev-ui`.

## Common options

=== "Python"

    Here are some commonly used options for the `adk web` command. Run `adk web
    --help` to see all available options.

    | Option | Description | Default |
    |--------|-------------|---------|
    | `--port` | Port to run the server on | `8000` |
    | `--host` | Host binding address | `127.0.0.1` |
    | `--session_service_uri` | Custom session storage URI | Per-agent SQLite at `<agents_dir>/<agent>/.adk/session.db` |
    | `--artifact_service_uri` | Custom artifact storage URI | Per-agent directory at `<agents_dir>/<agent>/.adk/artifacts` |
    | `--reload/--no-reload` | Enable auto-reload on code changes | `true` |

    Pass `--no_use_local_storage` to fall back to in-memory session and
    artifact services instead of the local `.adk` folder.

    For example:

    ```shell
    adk web --port 3000 --session_service_uri "sqlite:///sessions.db"
    ```

=== "TypeScript"

    Here are some commonly used options for the `adk web` command. Run `adk web
    --help` to see all available options.

    | Option | Description | Default |
    |--------|-------------|---------|
    | `--port` | Port to run the server on | `8000` |
    | `--host` | Host binding address | `127.0.0.1` |
    | `--session_service_uri` | Custom session storage URI | In-memory |
    | `--artifact_service_uri` | Custom artifact storage URI | Local `.adk/artifacts` |
    | `--reload/--no-reload` | Enable auto-reload on code changes | `true` |

    For example:

    ```shell
    adk web --port 3000 --session_service_uri "sqlite:///sessions.db"
    ```

=== "Go"

    !!! note "Go flags differ from Python/TypeScript"

        The Go web launcher does not use the same flags as `adk web` in Python
        or TypeScript. Options like `--session_service_uri`,
        `--artifact_service_uri`, and `--reload` are not available. Session and
        artifact services are configured in Go code when constructing the
        `launcher.Config`, not via command-line flags.

    Flags are split across the `web`, `api`, and `webui` subcommands. Pass
    flags after the relevant subcommand keyword.

    **`web` subcommand flags** (passed directly after `web`):

    | Flag | Description | Default |
    |------|-------------|---------|
    | `-host` | Host binding address. Use `0.0.0.0` to listen on all interfaces, such as inside a container (ADK Go v2.5.0 and higher; earlier releases listen on all interfaces). | `127.0.0.1` |
    | `-port` | Port for the HTTP server | `8080` |
    | `-write-timeout` | Timeout for writing HTTP responses | `15s` |
    | `-read-timeout` | Timeout for reading HTTP requests | `15s` |
    | `-idle-timeout` | Keep-alive idle connection timeout | `60s` |
    | `-shutdown-timeout` | Graceful shutdown wait time | `15s` |
    | `-otel_to_cloud` | Export OpenTelemetry data to GCP | `false` |
    | `-h2c` | Serve cleartext HTTP/2 with prior knowledge. Don't expose it to untrusted networks (ADK Go v2.2.0 and higher). | `false` |
    | `-max_request_body_size` | Maximum request body size in bytes (ADK Go v2.5.0 and higher). | 10 MiB |

    **`api` subcommand flags** (passed after `api`):

    | Flag | Description | Default |
    |------|-------------|---------|
    | `-webui_address` | Origin of the ADK web interface as seen from the browser, allowed for CORS. In ADK Go v2.5.0 and higher, the REST API also refuses other cross-origin browser requests with HTTP 403. The value `*` allows any origin and turns off this check and the DNS rebinding check, so don't use it on a publicly accessible service. | `localhost:8080` |
    | `-path_prefix` | URL path prefix for the REST API | `/api` |
    | `-sse-write-timeout` | Timeout for SSE (streaming) responses | `120s` |
    | `-trace_capacity` | Max in-memory traces to retain | `10000` |
    | `-include_debug_api` | Serve the debug trace and agent graph endpoints that the Traces and agent structure panels in the web interface need. Don't enable it in production (ADK Go v2.3.0 and higher). | `false` |

    In ADK Go v2.5.0 and higher, the `-host` and `-webui_address` values also
    help mitigate DNS rebinding for the REST API. When `-host` is a loopback
    address, the REST API refuses requests whose `Host` header is neither
    loopback nor the host in `-webui_address` with HTTP 403.

    **`webui` subcommand flags** (passed after `webui`):

    | Flag | Description | Default |
    |------|-------------|---------|
    | `-api_server_address` | REST API URL as seen from the browser | `http://localhost:8080/api` |

    For example, to run on port 9090 with a custom API prefix:

    ```shell
    go run agent.go web -port 9090 api -path_prefix /myapi webui -api_server_address http://localhost:9090/myapi
    ```

=== "Kotlin"

    !!! note "Kotlin options are configured in `AdkServerConfig`"

        ADK Kotlin does not use CLI flags like `adk web` in Python or
        TypeScript. Instead, you configure the port, host, session service,
        artifact service, and development settings directly on
        `AdkServerConfig` in code (or override specific settings with JVM system
        properties).

    **`AdkServerConfig` properties:**

    | Property | Description | Default |
    |----------|-------------|---------|
    | `port` | Port to run the server on (`AdkServerConfig.DEFAULT_PORT`) | `8080` |
    | `host` | Host binding address (`AdkServerConfig.DEFAULT_HOST`) | `127.0.0.1` |
    | `sessionService` | Session storage implementation (for example, `InMemorySessionService`) | Required (`InMemorySessionService` via `inMemory()`) |
    | `artifactService` | Artifact storage implementation (for example, `InMemoryArtifactService`) | Required (`InMemoryArtifactService` via `inMemory()`) |
    | `appLoader` | Loader supplying the `App` instances to serve (for example, `InMemoryAppLoader`) | Required (set one of `appLoader` or deprecated `agentLoader`) |
    | `captureMessageContent` | Record prompt and response content in telemetry spans so the Dev UI trace view can display them (for local development only) | `false` |
    | `webUiEnabled` | Whether to mount the Development UI. Overridden by the `adk.web.ui.enabled` JVM system property (`true`/`false`) | `true` for `AdkDevServer` |
    | `allowOrigins` | Cross-origin browser origins allowed in addition to same-origin requests (literal origins, `"*"`, or `"regex:<pattern>"`). Avoid `"*"` outside trusted local development | `emptyList()` |
    | `allowRemoteRequests` | Allow non-loopback peers and proxied or tunneled requests. `AdkDevServer` rejects remote callers by default even if `host` is widened | `false` for `AdkDevServer` |

    You can also pass `-Dadk.web.ui.dir=/path/to/ui` to serve custom static Dev
    UI assets instead of the bundled UI, or `-Dadk.web.ui.enabled=false` to
    disable the UI without changing code.

    For example, to run `AdkDevServer` on port `3000` with trace message content
    capture enabled:

    ```kotlin
    val config = AdkServerConfig(
        appLoader = InMemoryAppLoader(App(appName = rootAgent.name, rootAgent = rootAgent)),
        sessionService = InMemorySessionService(),
        artifactService = InMemoryArtifactService(),
        port = 3000,
        captureMessageContent = true,
    )
    AdkDevServer(config).start(wait = true)
    ```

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
