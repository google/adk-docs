# ADK Kotlin 2.0 release

ADK Kotlin 2.0 introduces powerful tools for building sophisticated AI agents,
and helps you structure agents to execute challenging tasks with more control,
predictability, and reliability. ADK Kotlin 2.0 includes the following key
features:

-   [**Graph-based workflows**](/graphs/#kotlin): Build workflows that connect
    agents, tools, and your own Kotlin functions, with routing, parallel
    branches, loops, retries, and human input.

-   [**Dynamic workflows**](/graphs/dynamic/#kotlin): 
    Use code-based logic for building more complex
    workflows including iterative loops and complex decision-based branching,
    by calling `Context.runNode` from a node. See the
    [dynamic workflow sample](https://github.com/google/adk-kotlin/blob/main/examples/src/main/kotlin/com/google/adk/kt/examples/workflow/DynamicNodesWorkflow.kt).

-   [**Collaborative workflows**](/workflows/collaboration/#kotlin):
    Build complex agent architectures with
    coordinator agents and multiple subagents working together, by setting a
    subagent's `mode` to `AgentMode.TASK` or `AgentMode.SINGLE_TURN`. See the
    [collaboration samples](https://github.com/google/adk-kotlin/tree/main/examples/src/main/kotlin/com/google/adk/kt/examples/collaboration).

-   [**Live workflows**](/live/get-started/streaming-kotlin/): 
    Run an entire workflow within one real-time
    conversation, stepping through agents and code nodes over a single
    connection and event stream.

!!! tip "ADK Kotlin v2.0.0 GA release"

    ADK Kotlin 2.0 was released for general availability as of
    December 7, 2026.

For an overview of ADK 2.0 across all supported languages, see the
[ADK 2.0 release page](/2.0/).

## Adopting workflows

Workflows run on the same `App`, runners, and web server as agents. To use a
workflow as the entry point of your app, pass it to `App` as `rootNode` instead
of `rootAgent`:

```kotlin
// Agent-rooted app, unchanged from 1.x.
val agentApp = App(appName = "assistant", rootAgent = assistant)

// Workflow-rooted app: pass the workflow as rootNode.
val pipeline = workflow("pipeline") {
  // Nodes can be LlmAgents, node<In, Out> functions, tools via asNode(), or nested workflows.
  chain(Start, triageAgent, lookupOrder, replyAgent)
}
val workflowApp = App(appName = "pipeline", rootNode = pipeline)

// Both run the same way: via runAsync, runLive, or the web server.
val runner = InMemoryRunner(app = workflowApp)
AdkDevServer(AdkServerConfig.inMemory(workflowApp)).start(wait = true)
```

In Java, construct the app with
`App.builder().appName("pipeline").rootNode(pipeline).build()`. An `LlmAgent`
can also serve as the root node
(`App(appName = "assistant", rootNode = assistant)`), and any agent tree whose
agents set `mode` must be rooted this way.

## ADK Kotlin 1.x compatibility with 2.x

ADK Kotlin 2.0 is designed to be compatible with agents developed with ADK
Kotlin 1.x releases. Agent-rooted apps, such as those built with
`App(appName = ..., rootAgent = agent)` or `InMemoryRunner(agent)`, run
unchanged on 2.0. The breaking changes are limited to previously deprecated or
experimental APIs, along with stricter app name validation in
`AdkServerConfig.inMemory(agent)`.

!!! warning "Breaking changes: ADK Kotlin 1.x to 2.0 incompatibilities"

    There are several known incompatibilities and breaking changes introduced
    with ADK Kotlin v2.0.0. Before upgrading, review these changes and take
    mitigation steps, if necessary.

### App loading: `AgentLoader` removed

`AgentLoader`, deprecated since ADK Kotlin 1.4.0, is removed, along with
`SingleAgentLoader`, `MultiAgentLoader`, `AdkServerConfig.agentLoader`, and
`AdkServerConfig.Builder.agentLoader()`. `AdkServerConfig` now requires a
non-null `appLoader` as its first constructor parameter, and
`Builder.build()` throws `IllegalStateException` if you omit it.

```kotlin
// Before (ADK Kotlin 1.x)
val config = AdkServerConfig(
  agentLoader = SingleAgentLoader(agent),
  sessionService = sessionService,
  artifactService = artifactService,
)

// After (ADK Kotlin 2.0)
val config = AdkServerConfig(
  appLoader = InMemoryAppLoader(App(appName = agent.name, rootAgent = agent)),
  sessionService = sessionService,
  artifactService = artifactService,
)
```

**Migration action:** Serve apps through an `AppLoader`. Replace
`SingleAgentLoader(agent)` or `MultiAgentLoader(...)` with
`InMemoryAppLoader(App(appName = agent.name, rootAgent = agent), ...)`. ADK
Kotlin 1.x served each agent under its name, so use that name as `appName` to
preserve the app's URLs and saved sessions, unless it is not a valid app name
(see the next section). Migrate custom `AgentLoader` implementations to
`AppLoader`, implementing `listApps()` and `loadApp(appName)`, which returns an
`App`.

### App name validation in `AdkServerConfig.inMemory(agent)`

The `AdkServerConfig.inMemory(agent)` method now throws `IllegalArgumentException` if the
agent's name is not a valid app name, such as a name that contains a dot or a
space, or starts with an underscore or a digit.

**Migration action:** Pass an `App` with a valid name instead:

```kotlin
AdkServerConfig.inMemory(App(appName = "support_bot", rootAgent = agent))
```

### Session state: `State.getREMOVED()` removed

The `State.getREMOVED()` method is now removed, after being deprecated
since ADK Kotlin 1.6.0.

**Migration action:** In Java, read the `State.REMOVED` field instead of
calling `State.getREMOVED()`.

### Opt-in annotations: `@ExperimentalWorkflowApi` and `@ExperimentalLiveApi` removed

The workflow and live APIs no longer require opt-in, and the
`ExperimentalWorkflowApi` and `ExperimentalLiveApi` annotations are removed.
Remaining references produce compile errors, or "unresolved marker" warnings in
`-opt-in` compiler options.

**Migration action:** Remove all references to these annotations, including
`@OptIn` arguments, imports, and `-opt-in` compiler options. Other opt-in
markers, such as `@ExperimentalClassifierApi`, remain.

### Workflow edges: strict numeric type matching

Workflow APIs were experimental in ADK Kotlin 1.x. In 2.0, graph validation
rejects edges from an `INTEGER` output, such as `Int` or `Long`, to a `NUMBER`
input, such as `Double`.

**Migration action:** Convert the value to `Double` in the producing node, or
type the receiving node's input as `Any?`.

If you encounter additional ADK Kotlin 1.x to ADK 2.0 incompatibilities, report
them through the
[issue tracker](https://github.com/google/adk-kotlin/issues/new).

### Installing ADK Kotlin 1.x {#install-kotlin}

If you want to continue using ADK Kotlin 1.x and are not yet ready to upgrade
to ADK Kotlin 2.0, pin your dependencies to the 1.x release line in your
`build.gradle.kts` file:

```kotlin
dependencies {
    implementation("com.google.adk:google-adk-kotlin-core:1.7.0")
    ksp("com.google.adk:google-adk-kotlin-processor:1.7.0")
}
```

We expect 1.x users to upgrade to 2.x. Bug fixes are considered for backporting
to the 1.x branch
only on request. To request a fix,
[open an issue](https://github.com/google/adk-kotlin/issues) describing the bug
and explicitly ask for it to be ported to 1.x.

## Next steps

Read the developer guides for building agents with ADK 2.0 features:

-   [**Graph-based workflows**](/graphs/#kotlin)

Check out these ADK Kotlin 2.0 code samples for testing and inspiration:

-   [**Kotlin workflow samples**](https://github.com/google/adk-kotlin/tree/main/examples/src/main/kotlin/com/google/adk/kt/examples/workflow)
-   [**Java workflow samples**](https://github.com/google/adk-kotlin/tree/main/examples/java/src/main/java/com/google/adk/kt/examples/workflow)
-   [**Spring Boot sample**](https://github.com/google/adk-kotlin/tree/main/examples/spring-boot)
-   [**Live workflow sample**](https://github.com/google/adk-kotlin/blob/main/examples/src/main/kotlin/com/google/adk/kt/examples/live/LiveWorkflow.kt)

Thanks for checking out ADK Kotlin 2.0! We look forward to your
[feedback](https://github.com/google/adk-kotlin/issues/new).
