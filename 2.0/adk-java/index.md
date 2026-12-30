# ADK Java 2.0 release

ADK Java 2.0 introduces powerful tools for building sophisticated AI agents, and helps you structure agents to execute challenging tasks with more control, predictability, and reliability. ADK Java 2.0 is built on the same RxJava-based stack as ADK Java 1.x, and includes the following key features:

- [**Graph-based workflows**](/graphs/#java): Build workflows that connect agents, tools, and your own Java functions, with routing, parallel branches, loops, retries, and human input.
- [**Dynamic workflows**](/graphs/dynamic/#java): Use code-based logic for building more complex workflows including iterative loops and complex decision-based branching, by calling `Context.runNode` from a node.
- [**Collaborative workflows**](/workflows/collaboration/#java): Build complex agent architectures with coordinator agents and multiple subagents working together, by setting a subagent's mode with `LlmAgent.Builder.mode(...)` to `AgentMode.TASK` or `AgentMode.SINGLE_TURN`.

ADK Java v2.0.0 GA release

ADK Java 2.0 was released for general availability as of December 14, 2026.

For an overview of ADK 2.0 across all supported languages, see the [ADK 2.0 release page](/2.0/).

## Adopting workflows

Workflows run on the same `App`, runners, and web server as agents. Workflows run through the same `Runner`, and `runAsync` still returns a `Flowable<Event>`. To use a workflow as the entry point of your app, pass it to `App` as `rootNode` instead of `rootAgent`:

```java
// Agent-rooted app, unchanged from 1.x.
App agentApp = App.builder().name("assistant").rootAgent(assistant).build();

// Workflow-rooted app: pass the workflow as rootNode.
Workflow pipeline =
    Workflow.builder()
        .name("pipeline")
        // Nodes can be LlmAgents, FunctionNodes, tools via ToolNodes.asNode(), or nested workflows.
        .edges(g -> g.fromStart().chain(triageAgent, lookupOrder, replyAgent))
        .build();
App workflowApp = App.builder().name("pipeline").rootNode(pipeline).build();

// Both run the same way: via runAsync or the web server.
Runner runner = Runner.builder().app(workflowApp).build();
```

An `LlmAgent` can also serve as the root node (`App.builder().name("assistant").rootNode(assistant).build()`), and any agent tree whose agents set a mode must be rooted this way or placed inside a workflow.

## ADK Java 1.x compatibility with 2.x

ADK Java 2.0 is designed to be compatible with agents developed with ADK Java 1.x releases. Agent-rooted apps, such as those built with `App.builder().name(...).rootAgent(agent)` or `new InMemoryRunner(agent)`, run unchanged on 2.0. The breaking changes are limited to defaults that this release tightens for security: file URIs, code execution, agent configs, and the dev server.

Breaking changes: ADK Java 1.x to 2.0 incompatibilities

There are several known incompatibilities and breaking changes introduced with ADK Java v2.0.0. Before upgrading, review these changes and take mitigation steps, if necessary.

### File URIs: blocked by default

File URIs from callers and remote agents no longer reach the model by default. File parts with URIs in a caller's new message, in live content, or from an A2A peer now become text placeholders. References to the session's own artifacts remain allowed.

**Migration action:** To allow trusted locations, call `fileUriPolicy(FileUriPolicy.allowPrefixes("gs://my-bucket/"))` on `App.Builder`, `Runner.Builder`, `AgentExecutorConfig.Builder`, or `RemoteA2AAgent.Builder`. To restore the previous behavior for `gs`, `http`, and `https` URIs and Gemini Files API names, use `FileUriPolicy.allowStandardUris()` only when every caller and remote agent is trusted with the agent's own credentials:

```java
App app =
    App.builder()
        .name("assistant")
        .rootAgent(assistant)
        .fileUriPolicy(FileUriPolicy.allowPrefixes("gs://my-bucket/"))
        .build();
```

### Code execution: `ContainerCodeExecutor` strict sandbox

`ContainerCodeExecutor` now runs each execution in a fresh, hardened container by default. The container has no network access, a read-only root filesystem with a 64 MiB `/tmp`, 512 MiB of memory, a limit of 128 processes, a 60-second timeout, and all Linux capabilities dropped. In ADK Java 1.x, executions shared one unrestricted container.

**Migration action:** If your code needs network access, call `setNetworkEnabled(true)`. To restore the previous shared, unrestricted container for trusted code only, call `setStrictSandbox(false)`, which disables sandbox isolation and resource limits. Note that `setNetworkEnabled(true)` allows executed code to reach network endpoints, including cloud metadata services.

### Agent configs: `config_path` confined to the agent directory

In YAML agent configs, `config_path` values for `AgentTool` and `sub_agents` now reject:

- Absolute paths, including paths inside the agent directory.
- Relative paths that escape the parent directory.
- Symlinks whose target resolves outside the parent directory, such as Bazel runfiles trees.

In ADK Java 1.x, in-bounds absolute paths and escaping symlinks loaded without a warning. In-bounds symlinked config files now also resolve nested relative `config_path` values from the symlink target's canonical directory.

**Migration action:** Replace absolute `config_path` values with paths relative to the parent config. Keep referenced YAML files, and any symlink targets, inside the agent directory.

### Dev server: source directory and state defaults

The dev server applies two stricter defaults:

- **Compiled agent loading:** `adk.agents.confine-to-source-dir` now defaults to `true`, so `CompiledAgentLoader` skips compiled class directories whose real path is outside `source-dir`, including symlinks and out-of-tree build output directories.
- **Scoped state:** HTTP clients can no longer set `app:` or `user:` state.

**Migration action:** To load compiled agents from outside `source-dir` in a trusted development environment, set `adk.agents.confine-to-source-dir=false`. Set `app:` and `user:` state from agent, tool, or callback code instead of from HTTP requests.

### Event Schema & Custom Session Storage

ADK Java 2.0 adds fields to the core `Event` and `EventActions` classes to support workflows and resumability. The recommended way to store events is in their JSON form: save `Event.toJson()` and restore it with `Event.fromJson(...)`. The built-in `VertexAiSessionService`, `FirestoreSessionService`, and `InMemorySessionService` need no upgrade, and neither does a custom session service that stores events as JSON.

- **Custom session storage:** If your custom `BaseSessionService` copies event fields into columns or a fixed record one by one, it needs the fields below only if your apps run workflows (`App.Builder.rootNode(...)`) or resumable invocations (`ResumabilityConfig`). Without these fields, workflows lose node outputs and routing decisions across turns, and paused workflows restart from the beginning instead of resuming.

Workflows and nodes, needed to run workflows:

| Field                    | JSON (as written by `Event.toJson()`)                                                                                                         | Suggested column type | Purpose                                                                                                      |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------ |
| `Event.output()`         | `output`: any JSON value                                                                                                                      | JSON, nullable        | The value a node passes to its successors, separate from `content`.                                          |
| `Event.nodeInfo()`       | `nodeInfo`: object with `path` (string), `outputFor` (string list, omitted when empty), and `messageAsOutput` (boolean, omitted when `false`) | JSON, nullable        | Which node run emitted the event, such as `wf@1/a@1`, and which ancestors use its output as their own.       |
| `Event.isolationScope()` | `isolationScope`: string                                                                                                                      | Text, nullable        | The isolated conversation, such as a delegated task, that the event belongs to. Treat it as an opaque value. |
| `EventActions.route()`   | `actions.route`: list of strings, integers, or booleans                                                                                       | JSON, nullable        | The routes a node selected. An empty list is a decision to follow no route, distinct from an absent value.   |

Resumability, needed only when `ResumabilityConfig` marks invocations resumable:

| Field                       | JSON (as written by `Event.toJson()`)               | Suggested column type    | Purpose                                                                                                        |
| --------------------------- | --------------------------------------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `EventActions.agentState()` | `actions.agentState`: JSON object                   | JSON, nullable           | Checkpointed progress of an agent or workflow. An empty object is a checkpoint, distinct from an absent value. |
| `EventActions.endOfAgent()` | `actions.endOfAgent`: boolean, omitted when `false` | Boolean, default `false` | Marks that an agent or workflow finished.                                                                      |

**Migration action:** To support workflows or resumability with a custom schema, switch to storing the whole event as JSON, or persist the fields above under the same JSON names and shapes that `Event.toJson()` writes. If your schema already stores `actions` as one JSON column, such as `event.actions().toJson()`, that column already holds `route`, `agentState`, and `endOfAgent`. For JSON columns, use `JSON` on PostgreSQL and not `JSONB`, which reorders keys and rewrites some floats. Use `LONGTEXT` on MySQL and MariaDB, and `TEXT` holding the JSON elsewhere. Store JSON values as written: keep integers as integers, since an integer route read back as `3.0` fails to parse, and keep empty lists and objects distinct from absent values.

If you encounter additional ADK Java 1.x to ADK 2.0 incompatibilities, report them through the [issue tracker](https://github.com/google/adk-java/issues/new).

### Installing ADK Java 1.x

If you want to continue using ADK Java 1.x and are not yet ready to upgrade to ADK Java 2.0, pin your dependency to the 1.x release line:

```xml
<dependency>
    <groupId>com.google.adk</groupId>
    <artifactId>google-adk</artifactId>
    <version>1.16.0</version>
</dependency>
```

```groovy
dependencies {
    implementation 'com.google.adk:google-adk:1.16.0'
}
```

We expect 1.x users to upgrade to 2.x. Bug fixes are considered for backporting to the 1.x branch only when requested for a specific bug. To request a fix, [open an issue](https://github.com/google/adk-java/issues) describing the bug and the affected 1.x version.

## Next steps

Read the developer guides for building agents with ADK 2.0 features:

- [**Graph-based workflows**](/graphs/#java)
- [**Collaborative agents**](/workflows/collaboration/#java)
- [**Dynamic workflows**](/graphs/dynamic/#java)

Check out these ADK Java 2.0 code samples for testing and inspiration:

- [**Workflow samples**](https://github.com/google/adk-java/tree/main/examples/workflows)

Thanks for checking out ADK Java 2.0! We look forward to your [feedback](https://github.com/google/adk-java/issues/new).
