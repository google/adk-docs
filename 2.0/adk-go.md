# ADK Go 2.0 release

ADK Go 2.0 introduces powerful tools for building sophisticated AI agents, and helps you structure agents to execute challenging tasks with more control, predictability, and reliability. ADK Go 2.0 includes the following key features:

- [**Graph-based workflows**](/graphs/#go): Build deterministic agent workflows with more control over how tasks are routed and executed.
- [**Dynamic workflows**](/graphs/dynamic/#go): Use code-based logic for building more complex workflows including iterative loops and complex decision-based branching.
- [**Collaborative workflows**](/workflows/collaboration/#go): Build complex agent architectures with coordinator agents and multiple subagents working together.

ADK Go v2.0.0 GA release

ADK Go 2.0 was released for general availability as of June 30, 2026.

For an overview of ADK 2.0 across all supported languages, see the [ADK 2.0 release page](/2.0/).

## ADK Go 1.x compatibility with 2.x

ADK Go 2.0 is designed to be compatible with agents developed with ADK Go 1.x releases. However, there are a few breaking changes you should be aware of before upgrading an ADK Go 1.x project to ADK Go 2.0.

Breaking changes: ADK Go 1.x to 2.0 incompatibilities

There are several known incompatibilities and breaking changes introduced with ADK Go v2.0.0. Before upgrading, review these changes and take mitigation steps, if necessary.

The ADK Go 2.0 release introduces the Workflow Runtime, transitioning ADK Go from a hierarchical agent executor to a graph-based execution engine. In this new architecture, your Agents, Tools, and Functions are evaluated as individual *nodes* within a workflow graph. If you are upgrading from ADK Go 1.x, review the following breaking changes and migration steps.

### Module import path

ADK Go 2.0 uses a new major version module path. You must update all import paths in your Go source files and your `go.mod` file.

- **1.x import path:** `google.golang.org/adk`
- **2.0 import path:** `google.golang.org/adk/v2`

**Migration action:** Run `go get google.golang.org/adk/v2` and update all import statements in your source files from `google.golang.org/adk/...` to `google.golang.org/adk/v2/...`.

### Agent Execution: Custom Agents

In ADK Go 2.0, agents can also run as individual *nodes* within the new Workflow Graph engine. Custom agents keep working as they did in 1.x: you pass a `Run` function to `agent.New`, and ADK calls it with an `agent.InvocationContext` and runs the agent's before and after callbacks around it. The `agent.Agent` interface keeps the same `Run` signature.

**Migration action:** No change to how you create or register a custom agent. Code inside `Run` still needs the import path change above and any other changes on this page, such as the new `session.NewEvent` signature. See [Custom agents](/agents/custom-agents/).

### Event Construction: `session.NewEvent` signature change

`session.NewEvent` now requires a `context.Context` as its first argument:

```go
// Before (ADK Go 1.x)
ev := session.NewEvent(ctx.InvocationID())
// or
ev := session.NewEventWithContext(ctx, ctx.InvocationID())

// After (ADK Go 2.0)
ev := session.NewEvent(ctx, ctx.InvocationID())
```

The event ID and timestamp are now obtained through the `platform` package, so a time or UUID provider installed on `ctx` controls them. This lets workflow engines produce deterministic, replay-safe events. The previous parameterless-context form and the temporary `NewEventWithContext` helper are removed.

**Migration action:** Pass the context already in scope as the first argument to `session.NewEvent`. Any `context.Context` works — the `ctx` of an agent, tool, or callback (which embed `context.Context`), a request context, or in tests, `t.Context()`. If a helper that calls `NewEvent` does not yet receive a context, add a `ctx context.Context` parameter and thread it down from the caller. Avoid creating a new `context.Background()` mid-call-chain; reserve that for `main`, `init`, and top-level test setup.

### Event Schema & Custom Session Storage

ADK Go 2.0 adds five new fields to the core ***Event*** struct to support graph routing, workflow state, and human-in-the-loop pausing:

| Go field                       | Serialized name                                      | Purpose                                                              |
| ------------------------------ | ---------------------------------------------------- | -------------------------------------------------------------------- |
| `IsolationScope string`        | `isolationScope` (`json:"isolationScope,omitempty"`) | Restricts which agent contexts see this event in LLM prompt history. |
| `Routes []string`              | `routes` (`json:"routes,omitempty"`)                 | Routing keys emitted by a node to drive conditional edge dispatch.   |
| `RequestedInput *RequestInput` | `requestedInput` (`json:"requestedInput,omitempty"`) | Signals that a workflow node is pausing for human input.             |
| `Output any`                   | `output` (`json:"output,omitempty"`)                 | Generic data output from a workflow node.                            |
| `NodeInfo *NodeInfo`           | `nodeInfo` (`json:"nodeInfo,omitempty"`)             | Workflow-node metadata identifying which node emitted the event.     |

- **Custom session storage:** If you have implemented a custom `session.Service`, such as storing sessions in your own SQL or NoSQL databases with rigid schemas, your underlying database schema must be updated to accommodate all five new fields. Inserting a 2.0 ***Event*** into a rigid 1.x database table causes insertion or deserialization failures. *However, if your custom session service stores events as serialized JSON blobs, you do not need to update your schema.*

**Migration action:** Update your database schemas and downstream client validators to expect and store the five new fields on all Event payloads, using the serialized names shown above. ADK Go versions before v2.2.0 serialize `Routes`, `RequestedInput`, and `Output` under their Go field names, so events stored by those versions use those keys. ADK Go v2.2.0 and higher still decode those events. Non-Go validators and rigid schemas must accept both forms.

If you encounter additional ADK Go 1.0 to ADK 2.0 incompatibilities, report them through the [issue tracker](https://github.com/google/adk-go/issues/new?template=bug_report.md&labels=v2).

### Installing ADK Go 1.x

If you want to continue using ADK Go 1.x and are not yet ready to upgrade to ADK Go 2.0, pin your dependency to the 1.x release line:

```shell
go get google.golang.org/adk@v1
```

## Next steps

Read the developer guides for building agents with ADK 2.0 features:

- [**Graph-based workflows**](/graphs/#go)
- [**Collaborative agents**](/workflows/collaboration/#go)
- [**Dynamic workflows**](/graphs/dynamic/#go)

Check out these ADK Go 2.0 code samples for testing and inspiration:

- [**All workflow agents samples**](https://github.com/google/adk-go/tree/main/examples/workflow)
- [**Collaborative task sample**](https://github.com/google/adk-go/tree/main/examples/multiagent/collaboration)

Thanks for checking out ADK Go 2.0! We look forward to your [feedback](https://github.com/google/adk-go/issues/new).
