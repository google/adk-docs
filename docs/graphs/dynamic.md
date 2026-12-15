# Dynamic agent workflows

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v2.0.0</span><span class="lst-typescript">TypeScript v2.0.0</span><span class="lst-go">Go v2.0.0</span><span class="lst-java">Java v1.16.0</span><span class="lst-kotlin">Kotlin v2.0.0</span>
</div>

The ADK framework provides a programmatic way to define workflows as a more
flexible and powerful alternative to [graph-based workflows](/graphs/).
Using a graph-based approach provides a convenient way to compose multi-step,
static process structures with workflow nodes. However, if the logic path for
your workflow is more complex, with iterative loops or complex branching logic,
a graph-based approach may not suit your needs, or may become too unwieldy to
manage.

Dynamic workflows in ADK allow you to put aside graph-based path structures and
use the full power of your chosen programming language to build workflows. With
dynamic workflows, you can create workflows with simple decorators (Python) or
constructor functions (Go), invoke workflow nodes as functions, and build
complex routing logic. Here are some of the benefits of dynamic workflows in ADK:

-   **Flexible Control Flow:** Define execution order dynamically using
    loops, conditionals, and recursion which are difficult or impossible to
    represent in static graphs.
-   **Programmatic Experience:** Use familiar constructs like `while` loops
    and `async/await` (Python) or `for` loops and `workflow.RunNode` (Go)
    instead of graph-based routing.
-   **Automatic Checkpointing:** Dynamic workflows track each node
    execution. Successful sub-nodes are automatically skipped when resuming the
    workflow, making complex logic durable and resumable by default.
-   **Encapsulation:** Wrap business logic into *parent* nodes that
    internally compose lower-level nodes, keeping the overall workflow
    clean and manageable.

## Get started

The following dynamic workflow code example shows how to define a basic
workflow containing a single node with a function:

=== "Python"

    ```python
    from google.adk import Context
    from google.adk import Workflow
    from google.adk.workflow import node
    from typing import Any

    @node(name="hello_node")
    def my_node(node_input: Any):
        return "Hello World"

    # define a dynamic workflow node
    @node(rerun_on_resume=True)
    async def my_workflow(ctx: Context, node_input: str) -> str:
        # run_node executes a node and returns its output
        result = await ctx.run_node(my_node, node_input="hello")
        return result

    # Run the workflow
    root_agent = Workflow(
        name="root_agent",
        edges=[("START", my_workflow)],
    )
    ```

    This example uses the [***@node***](#node) annotation for convenience and to
    keep the written code as simple as possible. This annotation generates wrappers
    that allow the code to be run in the context of an ADK dynamic workflow.

=== "TypeScript"

    TypeScript has no `@node` decorator. Use the `node(fn, options)` factory
    function instead. The `ctx.runNode()` method is the equivalent of
    `ctx.run_node()`:

    ```typescript
    --8<-- "examples/typescript/snippets/graphs/dynamic/get_started.ts:get-started"
    ```

    When you write an orchestrator node, two details affect how you read
    results and how the workflow behaves after a pause:

    -   The `ctx.runNode()` method resolves to a node result, not to the
        output value. Read the `.output` property to get the value.
    -   An orchestrator that calls `ctx.runNode()` must set
        `rerunOnResume: true`. This setting causes the node body to re-run
        on resume, so already-finished children are replayed from their
        checkpoints instead of being executed again.

=== "Go"

    In Go, `workflow.NewFunctionNode` replaces the `@node` decorator and
    `workflow.NewDynamicNode` replaces the `@node(rerun_on_resume=True)` async
    orchestrator. `workflow.RunNode` is the direct equivalent of
    `ctx.run_node()`. `workflowagent.New` with `workflow.Chain` replaces
    `Workflow(edges=[...])`.

    Resume behaviour after a human-in-the-loop pause is controlled by
    `NodeConfig.RerunOnResume` — see [Nodes](#node) below for details.

    ```go
    --8<-- "examples/go/snippets/graphs/dynamic/main.go:get-started"
    ```

=== "Kotlin"

    In Kotlin, the `node<I, O>()` factory creates typed workflow nodes and
    `context.runNode()` executes a child node and returns its output directly.
    `workflow("root_agent") { Start then myWorkflow }` builds the workflow
    with a single edge from `Start`:

    ```kotlin
    --8<-- "examples/kotlin/snippets/graphs/dynamic/GetStarted.kt:get-started"
    ```

    Any node that calls `context.runNode()` must set `rerunOnResume = true`
    (otherwise `runNode()` throws `IllegalStateException`), so the orchestrator
    body re-runs on resume and replays already-completed children from their
    checkpoints.

=== "Java"

    In Java, `FunctionNodes.of` and `FunctionNodes.builder` wrap a Java
    lambda or method reference as a workflow node, and `ctx.runNode()` is the
    equivalent of `ctx.run_node()`. Calling `ctx.runNode()` returns an RxJava
    `Maybe<Object>` that resolves to the child node's output; inside a
    `FunctionNode` body, call `.blockingGet()` to wait for the result:

    ```java
    --8<-- "examples/java/snippets/src/main/java/graphs/dynamic/GetStarted.java:get-started"
    ```

    Any node that calls `ctx.runNode()` must set `rerunOnResume(true)`. On
resume, the orchestrator re-runs from the beginning and already-completed
    children replay their outputs from checkpoints.

## Building blocks: nodes and workflows

Nodes and workflows represent the basic building blocks of ADK's dynamic
workflows. These types and functions provide the functionality required to
wrap your code so it can be integrated into code-based workflows in ADK.

### Nodes {#node}

A dynamic workflow in ADK is composed of *nodes*. A simple version of a
usable workflow node wraps a plain function with the metadata required to
run within a workflow.

=== "Python"

    In Python, the ***@node*** annotation generates the node wrapper, keeping
    boilerplate to a minimum:

    ```python
    @node(name="hello_node")
    def my_function_node(node_input: Any):
        return "Hello World"
    ```

    The following code snippet shows the equivalent code *without* the
    ***@node*** annotation:

    ```python
    from typing import Any

    from google.adk.workflow import FunctionNode

    # base function
    def hello_world(node_input: Any):
        return "Hello World"

    # FunctionNode wrapper with options
    my_function_node = FunctionNode(
        func=hello_world,
        name="hello_node",
    )
    ```

    Creating the node wrapper code yourself can be useful if you are wrapping
    functions from an external library, need to create multiple nodes from the
    same function with different configurations, or if you are managing node
    references in a registry for advanced orchestration.

=== "TypeScript"

    There are two ways to build a node: the `node(fn, options)` factory
    function, and the explicit `new FunctionNode(name, fn, config)`
    constructor. Use the constructor when you are wrapping a function from
    another library, need several differently configured nodes from one
    function, or keep node references in a registry for advanced
    orchestration.

    ```typescript
    --8<-- "examples/typescript/snippets/graphs/dynamic/nodes.ts:node-forms"
    ```

    In this code sample, the most important option is `rerunOnResume`, which
    controls what happens when a workflow resumes after a human-in-the-loop
    pause:

    -   **`true` (re-entry):** the node body re-runs from the top. Use this
        setting for any orchestrator that calls `ctx.runNode()`. The body
        re-executes, and already-completed child activations are skipped
        automatically.
    -   **`false` (handoff, the leaf default):** the resume payload is
        routed to the node's successor as input, bypassing the interrupted
        node.

=== "Go"

    In Go, `workflow.NewFunctionNode[IN, OUT]` wraps a plain function as a
    workflow node, inferring input and output types from the generic parameters.
    There is no decorator syntax; the node is a value that you pass as a child
    to `workflow.RunNode` inside a dynamic orchestrator:

    ```go
    --8<-- "examples/go/snippets/graphs/dynamic/main.go:building-blocks-nodes"
    ```

    `NodeConfig` holds the same options as Python's `@node` arguments.
    The most important field is `RerunOnResume *bool`, which controls what
    happens when a workflow resumes after a human-in-the-loop pause:

    -   **`&true` (re-entry mode)**: the interrupted node is re-run from the
        beginning on resume. Use this for dynamic orchestrator nodes that call
        `workflow.RunNode` in a loop — the body re-executes and already-completed
        child activations are skipped automatically (checkpointing). This mirrors
        Python's `@node(rerun_on_resume=True)`.
    -   **`&false` (handoff mode)**: the resume payload is routed directly to
        the node's successor as input, bypassing the interrupted node entirely.
        Use this for leaf nodes that simply emit a pause event and expect the
        human response to flow to the next step.
    -   **`nil`**: the default depends on node type. `workflow.NewDynamicNode`
        automatically sets `nil → &true` (re-entry mode), because an
        orchestrator body must be re-entered on resume to deliver cached child
        results. `workflow.NewFunctionNode` and other leaf node constructors
        leave `nil` as-is, which the engine treats as handoff (`&false`).
        Explicit `&false` is always respected on any node type.

    ```go
    // NewDynamicNode: nil RerunOnResume is automatically set to &true.
    // Passing &rerun explicitly is equivalent and makes the intent clear.
    rerun := true
    orchestratorNode := workflow.NewDynamicNode[string, string]("my_workflow",
        myOrchestratorfn,
        workflow.NodeConfig{RerunOnResume: &rerun}, // re-entry: node body re-runs on resume
    )

    // NewFunctionNode: nil RerunOnResume stays nil → engine treats as handoff.
    handoffNode := workflow.NewFunctionNode("leaf_node",
        myLeafFn,
        workflow.NodeConfig{}, // nil RerunOnResume → handoff for FunctionNode
    )
    ```

=== "Kotlin"

    In Kotlin, you can build a node in two ways: the `node<I, O>()` factory
    function, which creates a `FunctionNode<I, O>` from a suspending lambda,
    or by implementing the `Node` interface directly when you want reusable
    node classes or direct `Flow<Any?>` emission:

    ```kotlin
    --8<-- "examples/kotlin/snippets/graphs/dynamic/Nodes.kt:node-forms"
    ```

    The `rerunOnResume` parameter controls what happens when a workflow
    resumes after a human-in-the-loop pause:

    -   **`true` (re-entry):** the node body re-runs from the top on resume,
        and already-completed child activations are replayed from their
        checkpoints. Any node that calls `context.runNode()` must set
        `rerunOnResume = true`.
    -   **`false` (handoff, the leaf default unless `requireConfirmation` is
        set):** on resume after `requestInput()`, the human's reply becomes
        the node's output directly without re-running the body.

=== "Java"

    In Java, `FunctionNodes` provides two ways to build a `FunctionNode` with
    typed input and output ports: `FunctionNodes.of(...)` for standard leaf
    nodes, and `FunctionNodes.builder(...)` when you need to configure options
    such as `rerunOnResume`, schemas, or `NodeConfig` (retries and timeouts).
    For full reactive control over emitted `Flowable<?>` items, you can also
    implement the `Node` interface directly.

    ```java
    --8<-- "examples/java/snippets/src/main/java/graphs/dynamic/NodesAndWorkflows.java:node-forms"
    ```

    The `rerunOnResume` option controls how the node behaves when a workflow
    resumes after a human-in-the-loop pause:

    -   **`true` (re-entry):** The node body runs again from the start on
        resume. Set this option on any orchestrator node that calls
        `ctx.runNode()`. Already completed child nodes replay their
        checkpointed outputs instead of executing again.
    -   **`false` (handoff, the `FunctionNode` default):** The resuming user
        answer becomes the node's output directly without re-running the body.


### Workflows

In an ADK dynamic workflow, you use a dynamic node as the primary
orchestrator for nodes. A dynamic node manages running child nodes and the
execution logic (order and paths) for those nodes.

=== "Python"

    ```python
    @node(rerun_on_resume=True)
    async def my_workflow(ctx):
        # run_node executes a node and returns its output
        result = await ctx.run_node(my_function_node, node_input="Hello")
        result_formatted = await ctx.run_node(my_formatting_node, node_input=result)
        return result_formatted

    # Run the workflow
    root_agent = Workflow(
        name="root_agent",
        edges=[("START", my_workflow)],
    )
    ```

=== "TypeScript"

    The orchestrator is an async function that awaits `ctx.runNode()` for
    each child step. Wrap it as a node with `rerunOnResume: true` and use it
    as the graph's only edge:

    ```typescript
    --8<-- "examples/typescript/snippets/graphs/dynamic/nodes.ts:workflows"
    ```

=== "Go"

    `workflow.NewDynamicNode` creates an orchestrator whose body calls
    `workflow.RunNode` for each child step. `workflowagent.New` with
    `workflow.Chain(workflow.Start, myWorkflow)` is the equivalent of
    `Workflow(edges=[("START", my_workflow)])`:

    ```go
    --8<-- "examples/go/snippets/graphs/dynamic/main.go:building-blocks-workflow"
    ```

=== "Kotlin"

    Define a dynamic orchestrator with `node<I, O>(..., rerunOnResume = true)`
    and call `context.runNode()` for each child step. Connect `Start` to the
    orchestrator inside `workflow("root_agent")`:

    ```kotlin
    --8<-- "examples/kotlin/snippets/graphs/dynamic/Nodes.kt:workflows"

=== "Java"

    Build the orchestrator with `FunctionNodes.builder(...)` and
    `rerunOnResume(true)`, calling `ctx.runNode(...)` for each child step.
    Connect `Start.INSTANCE` to the orchestrator with `Workflow.builder()`:

    ```java
    --8<-- "examples/java/snippets/src/main/java/graphs/dynamic/NodesAndWorkflows.java:workflows"
    ```

## Data handling

When using dynamic workflows with ADK, passing data is simpler than
[graph-based workflows](/graphs/) because running a child node returns that
node's output directly to the caller — eliminating the need to manually read
and write session state keys for data transfer.

=== "Python"

    ```python
    from google.adk import Context
    from google.adk.workflow import node

    @node(rerun_on_resume=True)
    async def editorial_workflow(ctx: Context, node_input: str):
        # Agent Node generates output
        raw_draft = await ctx.run_node(draft_agent, node_input)

        # Function Node formats text
        formatted_text = await ctx.run_node(format_function_node, raw_draft)

        return formatted_text
    ```

    You can also pass specific data schemas using a defined class and configure
    input and output schemas, similar to graph-based workflow nodes:

    ```python
    from google.adk import Agent
    from google.adk import Context
    from google.adk.workflow import node
    from pydantic import BaseModel

    class CityTime(BaseModel):
        time_info: str  # time information
        city: str       # city name

    @node
    def city_time_function(node_input: str):
        """Simulate returning the current time in a specified city."""
        return CityTime(time_info="10:10 AM", city=node_input)

    city_report_agent = Agent(
        name="city_report_agent",
        model="gemini-flash-latest",
        input_schema=CityTime,
        instruction="""output the data provided by the previous node.""",
    )

    @node(rerun_on_resume=True) # workflow node
    async def city_workflow(ctx: Context):
        city_time = await ctx.run_node(city_time_function, "Paris")
        report_text = await ctx.run_node(city_report_agent, city_time)

        return report_text
    ```

=== "TypeScript"

    The `ctx.runNode()` function returns the child's result directly, so
    there are no session-state keys to read and write to move a value one
    step downstream. This function accepts any node-like value, including an
    `LlmAgent`, without wrapping it in `node()` first:

    ```typescript
    --8<-- "examples/typescript/snippets/graphs/dynamic/data_handling.ts:data-handling"
    ```

    Schemas work the same way as in a graph. Attach them to the nodes you
    run, as shown in the [sequence route](#sequence-route) section.

=== "Go"

    In Go, `workflow.NewAgentNode` wraps an `agent.Agent` so it can be
    invoked via `workflow.RunNode` inside a dynamic orchestrator. The output
    of each `RunNode` call is returned as a typed value — no session state
    reads are required:

    ```go
    --8<-- "examples/go/snippets/graphs/dynamic/main.go:data-handling"
    ```

=== "Kotlin"

    In Kotlin, `context.runNode()` returns the child node's output directly, so
    you can pass values between steps without writing to session state. Because
    `LlmAgent` implements `Node`, you can pass an `LlmAgent` straight to
    `context.runNode()` without wrapping it:

    ```kotlin
    --8<-- "examples/kotlin/snippets/graphs/dynamic/DataHandling.kt:data-handling"
    ```

    Input and output schemas work the same way as in a graph workflow. Attach
    them to the nodes and agents you run, as shown in the
    [sequence route](#sequence-route) section.

=== "Java"

    In Java, `LlmAgent` implements `Node`, so you can pass an `LlmAgent`
    directly to `ctx.runNode()` without wrapping it. In single-turn mode 
    `.mode(AgentMode.SINGLE_TURN)`, the agent receives `nodeInput`
    as its user turn and returns its final text response as the node's output. 
    In ADK Java 2.0.0 and higher, this behavior is the default.

    ```java
    --8<-- "examples/java/snippets/src/main/java/graphs/dynamic/DataHandling.java:data-handling"
    ```

    Typed Java records and `Schema` contracts work the same way as in
    graph-based workflows, as shown in the [sequence route](#sequence-route)
    section below.

For more information on data handling between workflow nodes, see
[Data handling for agent workflows](/graphs/data-handling/).

## Workflow routes

Dynamic workflows in ADK provide more flexibility in terms of routing logic
compared to [graph-based workflows](/graphs/), including
iterative loops or more complex branching logic. This section describes some of
the techniques that you can use for routing.

### Sequence route

You can create sequential task processing with dynamic workflows in ADK, just
as you can with graph-based workflows.

=== "Python"

    The following code snippet shows a dynamic workflow with an agent, a
    function node, and a second agent:

    ```python
    @node(rerun_on_resume=True) # workflow node
    async def city_workflow(ctx: Context):
        city = await ctx.run_node(city_generator_agent)
        city_time = await ctx.run_node(city_time_function, city)
        report_text = await ctx.run_node(city_report_agent, city_time)

        return report_text
    ```

=== "TypeScript"

    A sequential route awaits `ctx.runNode()` calls one after another. Each
    call finishes before the next one starts:

    ```typescript
    --8<-- "examples/typescript/snippets/graphs/dynamic/sequence_route.ts:sequence-route"
    ```

=== "Go"

    Call `workflow.RunNode` sequentially inside a `NewDynamicNode` body —
    each call awaits the child before the next one starts. The
    [data handling example above](#data-handling) demonstrates exactly this
    pattern: `cityWorkflow` calls `workflow.RunNode` for `cityTimeNode` and
    then `cityReportNode` in order, passing each node's typed output to the
    next.

=== "Kotlin"

    Call `context.runNode()` sequentially inside a suspending `node` body.
    Each call suspends until the child finishes before the next step starts:

    ```kotlin
    --8<-- "examples/kotlin/snippets/graphs/dynamic/SequenceRoute.kt:sequence-route"

=== "Java"

    Call `ctx.runNode(...).blockingGet()` sequentially inside a `FunctionNode`
    orchestrator. Attach `Schema` contracts to nodes with `outputSchema(...)`
    and `inputSchema(...)` to validate structured data passed between steps:

    ```java
    --8<-- "examples/java/snippets/src/main/java/graphs/dynamic/SequenceRoute.java:sequence-route"
    ```

### Loop route

For workflows where you want to use an iterative loop for a task, dynamic
workflows offer much more flexibility to define the routing logic you need.

=== "Python"

    The following code example shows how to use dynamic workflows to construct
    a workflow loop for generating, reviewing, and updating code:

    ```python
    from google.adk import Context
    from google.adk import Event
    from google.adk.agents import LlmAgent
    from google.adk.workflow import node

    coder_agent = LlmAgent(
        name="generator_agent",
        model="gemini-flash-latest",
        instruction="Write python code for user request.",
    )

    @node(name="lint_reviewer")
    async def compile_lint_check(ctx: Context, node_input: str):
        # Simulate API call or lint check
        class Response:
            findings = ""
        return Response()

    fixer_agent = LlmAgent(
        name="fixer_agent",
        model="gemini-flash-latest",
        instruction="""Refactor current code {code}.
            Based on compile & lint review: {findings}""",
    )

    @node(rerun_on_resume=True) # workflow node
    async def code_workflow(ctx: Context, node_input: str):
      code = await ctx.run_node(coder_agent, node_input)
      check_resp = await ctx.run_node(compile_lint_check, code)

      while check_resp.findings:
        yield Event(state={"code": code, "findings": check_resp.findings})
        code = await ctx.run_node(fixer_agent, {"code": code, "findings": check_resp.findings})

        check_resp = await ctx.run_node(compile_lint_check, code)

      yield Event(output=code)
    ```

=== "TypeScript"

    Dynamic workflows can help keep workflow logic simple by defining an
    iteration as an ordinary loop rather than a back-edge in a graph. Values
    are held in local variables, and state is written only where an agent's
    instruction template needs to read it back. Unlike a graph cycle, the
    loop is bounded by its loop condition:

    ```typescript
    --8<-- "examples/typescript/snippets/graphs/dynamic/loop_route.ts:loop-route"
    ```

=== "Go"

    In Go, the loop is a plain `for` loop inside the dynamic node body. The
    lint check node returns an empty string when there are no findings,
    which signals the loop to exit:

    ```go
    --8<-- "examples/go/snippets/graphs/dynamic/main.go:loop-route"
    ```

=== "Kotlin"

    In Kotlin, use an ordinary `while` loop inside the dynamic node body. Hold
    intermediate values in local variables, and emit an `Event` with a
    `stateDelta` whenever a downstream agent's instruction template reads
    values from session state (`{code}`, `{findings}`):

    ```kotlin
    --8<-- "examples/kotlin/snippets/graphs/dynamic/LoopRoute.kt:loop-route"

=== "Java"

    In Java, write an ordinary `for` or `while` loop inside the dynamic
    orchestrator body. Store values in local variables, and write to
    `ctx.state()` when a child `LlmAgent` instruction template needs to read
    them (`{code}`, `{findings}`):

    ```java
    --8<-- "examples/java/snippets/src/main/java/graphs/dynamic/LoopRoute.java:loop-route"
    ```

### Parallel execution routes

Dynamic workflows in ADK can support parallel execution.

=== "Python"

    In Python, you can use `asyncio.gather` to build parallel execution:

    ```python
    import asyncio
    from typing import Any
    from google.adk import Context
    from google.adk.workflow import node


    @node
    def worker_node(node_input: Any):
        """Processes a single item."""
        return f"done {node_input}"


    @node(rerun_on_resume=True)
    async def parallel_supervisor(ctx: Context, node_input: list[Any]):
        """Runs worker_node in parallel for each item in the input list."""
        tasks = []
        for item in node_input:
            # ctx.run_node returns a coroutine. Append instead of awaiting
            # immediately, and use a sub-branch to isolate each run's events.
            tasks.append(ctx.run_node(worker_node, item, use_sub_branch=True))

        # Collect all results in parallel
        results = await asyncio.gather(*tasks)
        return results
    ```

    !!! tip "Tip: Resuming parallel nodes"

        The workflow framework ensures that if a dynamic workflow is resumed,
        only failed or interrupted worker nodes are re-executed, including
        parallel worker nodes.

=== "TypeScript"

    The `ctx.runNode()` method returns a promise, so starting every child
    before awaiting any of them runs the children concurrently, and
    `Promise.all` collects the results. Run IDs are assigned in call order,
    so start the children in a synchronous loop to keep the IDs
    deterministic across a resume:

    ```typescript
    --8<-- "examples/typescript/snippets/graphs/dynamic/parallel_route.ts:parallel-route"
    ```

    !!! tip "Tip: prefer the built-in parallel worker"

        To run one node over each item in a list, use
        `node(worker, {parallelWorker: true, maxParallelWorkers: 4})`. This
        option performs the fan-out and bounds concurrency, which defaults
        to 8. Use the manual approach shown above when you need custom
        scheduling or partial-failure handling. On resume, only failed or
        interrupted workers re-execute in both cases.

=== "Go"

    In Go, `workflow.NewParallelWorker` wraps a child node and runs it
    concurrently for each element of a list input, collecting results into a
    single output slice. The `maxConcurrency` parameter caps how many
    concurrent activations may run simultaneously; `0` means unlimited:

    ```go
    --8<-- "examples/go/snippets/graphs/dynamic/main.go:parallel-route"
    ```

    To retry failed items, set `RetryConfig` in the `NodeConfig` of the
    `ParallelWorker`, not the wrapped node. The `NewParallelWorker` function
    returns an error if the wrapped node has its own `RetryConfig`.

    !!! tip "Tip: Resuming parallel nodes"

        The workflow framework ensures that if a dynamic workflow is resumed,
        only failed or interrupted worker nodes are re-executed, including
        parallel worker nodes managed by `NewParallelWorker`.

=== "Kotlin"

    In Kotlin, launch concurrent `context.runNode()` calls inside a
    `coroutineScope` with `async` and collect their results with `awaitAll()`.
    Supply an explicit `runId` (containing at least one non-digit character)
    for each concurrent child so checkpoint IDs do not depend on coroutine
    scheduling order, and set `useSubBranch = true` to isolate each worker's
    events:

    ```kotlin
    --8<-- "examples/kotlin/snippets/graphs/dynamic/ParallelRoute.kt:parallel-route"
    ```

    !!! tip "Tip: Prefer `parallelNode` for list fan-out"

        To run one node over every element of a list input, use
        `parallelNode(workerNode, maxParallelWorkers = 4)` (or the block form
        `parallelNode<I, O>(name = ..., maxParallelWorkers = 4) { ... }`).
        `parallelNode` handles fan-out, sub-branch isolation, and optional
        concurrency limits automatically. Use manual `coroutineScope` + `async`
        when you need custom scheduling or per-item error handling. On resume,
        only failed or interrupted worker nodes re-execute in both cases.

=== "Java"

    Because `ctx.runNode()` returns an RxJava `Maybe<Object>`, you can run
    children concurrently with `Flowable.concatMapEager` and `Schedulers.io()`
    while preserving input order. Pass `RunNodeConfig` with
    `useSubBranch(true)` to isolate each child's events onto its own
    sub-branch, and provide an explicit `runId(...)` so concurrent children
    keep deterministic IDs across resumes:

    ```java
    --8<-- "examples/java/snippets/src/main/java/graphs/dynamic/ParallelRoute.java:parallel-route"
    ```

    !!! tip "Tip: prefer the built-in parallel worker"

        To run one node over every element of a list input, use
        `ParallelWorkers.parallelNode(workerNode, 4)` (or
        `ParallelWorkers.parallelNode(workerNode)` for unbounded concurrency).
        It handles fan-out, sub-branches, and deterministic run IDs
        automatically. On resume, only failed or interrupted workers re-execute
        in both approaches.

## Human input

Dynamic workflows in ADK can also include human input or human in the loop
(HITL) steps.

=== "Python"

    You build human input into workflows by yielding a ***RequestInput*** from
    a node, which pauses the workflow and waits for user input. The following
    code example shows how to build a human input node and include it in a
    workflow:

    ```python
    from typing import Any
    from google.adk import Context
    from google.adk.events import RequestInput
    from google.adk.workflow import node


    @node(rerun_on_resume=False)
    async def get_user_approval(ctx: Context, node_input: Any):
        """Yields a RequestInput to pause the workflow and wait for user input."""
        yield RequestInput(message="Please approve this request (Yes/No)")


    @node(rerun_on_resume=True)
    async def handle_process(ctx: Context, node_input: Any):
        """The orchestrator calling the interactive step."""
        user_response = await ctx.run_node(get_user_approval)

        if user_response.lower() == "yes":
            return "Approved"
        return "Denied"
    ```

    !!! important "Important: Parent nodes with `ctx.run_node`"

        Parent nodes in dynamic workflows that call `ctx.run_node` must set
        `rerun_on_resume=True` to handle interruptions properly.

=== "TypeScript"

    The leaf node returns a `RequestInput` to pause the workflow, and keeps
    the default `rerunOnResume: false` so the reply becomes its output. The
    orchestrator that calls it must set `rerunOnResume: true`:

    ```typescript
    --8<-- "examples/typescript/snippets/graphs/dynamic/human_input.ts:human-input"
    ```

    !!! important "Important: check `interruptIds` before deciding"

        The `ctx.runNode()` method does **not** throw an error when a child
        node interrupts. It returns normally, with the `interruptIds`
        property of the result populated and the `output` property still
        `undefined`. Check `interruptIds` before you use the result. An
        orchestrator that skips this check treats the missing output as an
        answer and continues with a value the user never supplied.

=== "Go"

    In Go, use `workflow.NewEmittingFunctionNode` with
    `workflow.ResumeOrRequestInput` to implement the re-entry HITL pattern.
    On the first pass `ResumeOrRequestInput` emits a `session.RequestInput`
    event and returns `ErrNodeInterrupted`, pausing the workflow. After the
    human replies, the node is re-run from the top (`RerunOnResume: &true`)
    and `ResumeOrRequestInput` returns the human's reply directly:

    ```go
    --8<-- "examples/go/snippets/graphs/dynamic/main.go:human-input"
    ```

=== "Kotlin"

    Call `requestInput()` inside a leaf node to pause the workflow and wait for
    user input. With `rerunOnResume = false` (the default), the user's answer
    becomes the leaf node's output directly. The parent orchestrator sets
    `rerunOnResume = true` so it re-runs on resume and receives the user's
    reply from `context.runNode()`:

    ```kotlin
    --8<-- "examples/kotlin/snippets/graphs/dynamic/HumanInput.kt:human-input"
    ```

    !!! important "Important: Do not catch `Throwable` around `context.runNode()`"

        Parent nodes calling `context.runNode()` must set
        `rerunOnResume = true`. When a child node pauses for input,
        `context.runNode()` throws an internal `Throwable` (not an `Exception`)
        so the workflow engine pauses the parent and replays the child's output
        on resume. Do not wrap `context.runNode()` or `requestInput()` in
        `runCatching` or `catch (t: Throwable)`.

=== "Java"

    In Java, call `FunctionNodes.requestInput(...)` from a leaf `FunctionNode`
    to pause the workflow and wait for user input. Leave `rerunOnResume(false)`
    (the default) on the leaf node so the user's reply becomes its output on
    resume, and set `rerunOnResume(true)` on the orchestrator that calls it:

    ```java
    --8<-- "examples/java/snippets/src/main/java/graphs/dynamic/HumanInput.java:human-input"
    ```

    !!! important "Important: Parent nodes with `ctx.runNode`"

        Parent nodes in dynamic workflows that call `ctx.runNode` must set
        `rerunOnResume(true)` to handle interruptions properly. When a child
        pauses for input, `ctx.runNode()` signals an internal `Error` so the
        parent pauses as well. Don't catch `Throwable` or add an Rx error
        handler, such as `onErrorReturnItem`, around `ctx.runNode()`: either
        stops the pause, and the parent continues without the answer.

## Advanced features

Dynamic workflows offer some advanced features designed to handle more complex
development scenarios. These capabilities allow for finer control over execution
and better integration with existing technical infrastructure.

### Execution IDs

The ADK framework generates a deterministic identifier (ID) for child node
executions based on the parent ID and a counter. ADK workflows use deterministic
IDs for each scheduled node to identify previous results. These IDs are
generated based on the order of dynamic node schedules, and are used for
checkpointing and to re-run tasks in the correct order in the case of a resumed
or re-run workflow.

#### Custom execution IDs

In some rare cases, you may need to have stable identifiers, such as when
processing a reorderable list. In general, you should avoid this due to the
impacts to workflow task retries and process resumes. Specifically, these IDs
are used to check node states and skip execution if a node was already run. If
you provide custom IDs, make sure they are deterministic for workflow re-runs
and logically remain the same for the input.

!!! warning "Warning: Custom execution IDs"

    Avoid creating custom execution IDs. Since execution IDs are used to
    determine the execution order of nodes, custom execution IDs can cause
    problems when the system attempts to re-run those nodes in your workflow.

=== "Python"

    ```python
    from google.adk import Context
    from google.adk.workflow import node
    from pydantic import BaseModel
    from typing import Any
    import asyncio

    class Product(BaseModel):
      sku: str
      quantity: int

    class Order(BaseModel):
      order_id: str
      cart_items: list[Product]

    async def get_orders() -> list[Order]:
      """Fetch the orders to process from your own data source."""
      ...

    @node
    async def process_order(node_input: Order):
      """Processes a single order."""
      return f"processed {node_input.order_id}"

    @node(rerun_on_resume=True)
    async def process_all_orders(ctx: Context, node_input: Any):
      orders = await get_orders()

      process_tasks = []
      for order in orders:
        # Use run_id to provide a custom identifier.
        # Custom run_ids must contain at least one non-numeric character
        # to avoid collision with auto-generated sequential numeric IDs.
        task = ctx.run_node(process_order, order, run_id=f"order-{order.order_id}")
        process_tasks.append(task)

      results = await asyncio.gather(*process_tasks)
      return results
    ```

    By default, auto-generated run IDs are sequential integers starting from
    `"1"` (represented as strings). Custom `run_id` values must contain at
    least one non-numeric character to avoid collisions with these
    auto-generated IDs.

=== "TypeScript"

    Pass a `runId` as a trailing option to `ctx.runNode()`. The ID must
    contain at least one non-numeric character so it does not collide with
    the auto-generated sequential IDs:

    ```typescript
    --8<-- "examples/typescript/snippets/graphs/dynamic/custom_run_ids.ts:custom-execution-ids"
    ```

=== "Go"

    In Go, pass `workflow.WithRunID("order-x")` as a trailing option to
    `workflow.RunNode`. The ID must contain at least one non-numeric character
    to avoid collision with the auto-generated sequential counter IDs:

    ```go
    --8<-- "examples/go/snippets/graphs/dynamic/main.go:custom-execution-ids"
    ```

=== "Kotlin"

    Pass a `runId` argument to `context.runNode()`. The ID must contain at
    least one non-digit character and must not contain `'/'`, `'@'`, or `'.'`,
    so it cannot collide with auto-generated sequential IDs or corrupt node
    paths:

    ```kotlin
    --8<-- "examples/kotlin/snippets/graphs/dynamic/CustomRunIds.kt:custom-execution-ids"

=== "Java"

    In Java, pass a `RunNodeConfig` with `.runId(...)` as the third argument to
    `ctx.runNode()`. The custom `runId` must contain at least one non-digit
    character (to avoid colliding with auto-generated sequential IDs) and must
    not contain `/`, `@`, or `.`:

    ```java
    --8<-- "examples/java/snippets/src/main/java/graphs/dynamic/CustomRunIds.java:custom-execution-ids"
    ```
