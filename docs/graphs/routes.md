# Build graph routes for agent workflows

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v2.0.0</span><span class="lst-typescript">TypeScript v2.0.0</span><span class="lst-go">Go v2.0.0</span><span class="lst-java">Java v1.13.0</span><span class="lst-kotlin">Kotlin v2.0.0</span>
</div>

Graph-based workflows in ADK define agent logic as a graph of execution nodes
and edges, allowing you to build more reliable processes that combine artificial
intelligence (AI) reasoning and code logic. These workflows allow you to create
logical routes of execution nodes that can encapsulate code functions,
AI-powered agents, Tools, and human input. By explicitly mapping out routing
logic, this approach allows you to define a specific, step-wise process workflow
in code, providing improved precision and reliability over purely prompt-based
agents.

![Task graph with conditional routing between nodes](/assets/graph-workflow-router.svg)

**Figure 1.** Visualization of a task graph and the routing code to implement it.

=== "Python"

    ```python
    root_agent = Workflow(
      name="routing_workflow",
      edges=[
        ("START", process_message, router),
        (router,
          {
            "output-1": response_1,
            "output-2": response_2,
            "output-3": response_3,
          },
        ),
      ],
    )
    ```

=== "TypeScript"

    ```typescript
    export const rootAgent = new Workflow({
      name: 'routing_workflow',
      edges: [
        ['START', processMessage, router],
        [
          router,
          {
            'output-1': response1,
            'output-2': response2,
            'output-3': response3,
          },
        ],
      ],
    });
    ```

=== "Go"

    ADK Go v2.0.0 provides the following approach to graph-based
    workflows:

    **Graph engine** (`workflowagent` + `workflow.Edge`): A node-and-edges
    graph API that maps directly to Python's `Workflow(edges=[...])`.
    Nodes are defined with `workflow.NewFunctionNode`, `workflow.NewAgentNode`,
    or `workflow.NewDynamicNode`, edges are declared as `[]workflow.Edge`, and
    the whole graph is wrapped in a `workflowagent.New` call:

    ```go
    edges := workflow.Concat(
        workflow.Chain(workflow.Start, classifyNode),
        []workflow.Edge{
            {From: classifyNode, To: responseA, Route: workflow.StringRoute("output-1")},
            {From: classifyNode, To: responseB, Route: workflow.StringRoute("output-2")},
            {From: classifyNode, To: responseC, Route: workflow.StringRoute("output-3")},
        },
    )
    rootAgent, _ := workflowagent.New(workflowagent.Config{
        Name:  "routing_workflow",
        Edges: edges,
    })
    ```

=== "Java"

    ```java
    Workflow rootAgent =
        Workflow.builder()
            .name("routing_workflow")
            .edges(
                g ->
                    g.fromStart()
                        .chain(processMessage, router)
                        .route(
                            r -> {
                              r.on("output-1").then(response1);
                              r.on("output-2").then(response2);
                              r.on("output-3").then(response3);
                            }))
            .build();
    ```

=== "Kotlin"

    ```kotlin
    val rootAgent = workflow("routing_workflow") {
        chain(Start, processMessage, router).route {
            "output-1" then response1
            "output-2" then response2
            "output-3" then response3
        }
    }
    ```

The advantage of using a graph-based agent workflow is the significant increase
in control, predictability, and reliability over prompt-based agents. By
defining the overall process workflow in code, you gain more control over how
tasks are routed and executed. This structured node definition improves the
predictability of agents and enhances reliability for complex tasks that require
defined steps and process management.

Get started with graph-based workflows in ADK by checking out
[Graph-based agent workflows](/graphs/).

## Nodes

A graph is composed of execution nodes. These *nodes* can be ***Agents***, ADK
***Tools***, human input tasks, or code functions you write. Nodes can take
inputs from previously executed nodes, and emit data through ***Event***
objects.

=== "Python"

    The following shows a simple ***FunctionNode*** that handles text inputs
    and sends a text output:

    ```python
    from google.adk import Event

    def my_function_node(node_input: str):
        input_text_modified = node_input.upper()
        return Event(output=input_text_modified)
    ```

=== "TypeScript"

    In ADK TypeScript v2.0.0, the primary node type is a `FunctionNode`,
    created by passing a function to `node()`. A handler always takes
    `(ctx, input)` parameters; ADK does not inject values by parameter name.
    Returning a value directly wraps it in the event's `output` field.
    Returning `createEvent({output})` is the explicit form, which you need
    when you also set `route` or `content`:

    ```typescript
    --8<-- "examples/typescript/snippets/graphs/routes/function_node.ts:function-node"
    ```

=== "Go"

    In ADK Go v2.0.0, the primary node type is `workflow.NewFunctionNode`.
    A `FunctionNode` wraps a plain Go function: the function returns a typed
    value, and the framework automatically wraps it in a `session.Event`,
    setting `event.Output`. The successor node receives this value as its
    typed `input` parameter — no manual state writes or event construction
    needed:

    ```go
    --8<-- "examples/go/snippets/graphs/routes/main.go:function-node"
    ```

=== "Java"

    In ADK Java, `FunctionNodes.of(...)` creates a `FunctionNode` from a
    lambda that takes `(ctx, input)` and returns the node's output. The
    input and output classes set the port types, and the successor node
    receives the returned value as its typed input:

    ```java
    --8<-- "examples/java/snippets/src/main/java/graphs/routes/FunctionNodeExample.java:function-node"
    ```

=== "Kotlin"

    In ADK Kotlin, the `node()` factory creates a `FunctionNode` from a
    suspending block that takes `(context, input)` and returns the node's
    output. The type arguments set the input and output port types, and the
    successor node receives the returned value as its typed input:

    ```kotlin
    --8<-- "examples/kotlin/snippets/graphs/routes/FunctionNode.kt:function-node"
    ```

For more information about transferring data between nodes, see
[Data handling for agent workflows](/graphs/data-handling/).

## Workflow graphs syntax

You define a graph by composing workflow agents. This section provides an
overview of the common routing patterns.

!!! caution "Caution: Workflow agent limitations"

    You can add ***LlmAgents*** to graph-based workflows. An agent used as a
    graph node defaults to `single_turn` mode; a `chat` mode agent is only
    allowed directly after `START`, because it consumes conversational history
    rather than a node input. For more information about agent modes, see
    [Build collaborative agent teams](/workflows/collaboration/#mode-configuration-and-behaviors).

### Route sequences

A sequential route runs each node once, in the listed order.

=== "Python"

    The `edges` array uses the `START` keyword to indicate the beginning of a
    graph execution, with each listed node executed in sequence:

    ```python
    edges=[("START", task_A_node)]  # single node run
    edges=[("START",
            task_A_node,
            task_B_node,
            task_C_node)]           # 3 nodes run in order
    ```

=== "TypeScript"

    An `edges` row that starts with `'START'` runs each listed node once, in
    order, and passes every node's return value to the next node:

    ```typescript
    edges: [['START', taskANode]]                       // a single node
    edges: [['START', taskANode, taskBNode, taskCNode]] // three, in order
    ```

    Listing `'START'` in more than one row creates parallel paths instead.
    For more information, see
    [fan out and join](#parallel-tasks-fan-out-and-join-paths).

    ```typescript
    --8<-- "examples/typescript/snippets/graphs/routes/sequence.ts:sequence"
    ```

=== "Go"

    `workflow.Chain(workflow.Start, nodeA, nodeB, nodeC)` wires nodes into a
    sequential edge slice. Each node's typed return value is forwarded to the
    next node via `event.Output` — no session state writes needed:

    ```go
    --8<-- "examples/go/snippets/graphs/routes/main.go:sequential-nodes"
    ```

=== "Java"

    Inside `.edges(g -> ...)`, `g.fromStart().chain(taskANode, taskBNode,
    taskCNode)` connects the nodes in order, and
    `g.fromStart().then(taskANode)` runs a single node. Each node's emitted
    output is delivered to the next node as `nodeInput`:

    ```java
    --8<-- "examples/java/snippets/src/main/java/graphs/routes/SequenceExample.java:sequence"
    ```

=== "Kotlin"

    Inside a `workflow { }` block, `chain(Start, taskANode, taskBNode,
    taskCNode)` connects the nodes in order, and `Start.then(taskANode)` runs
    a single node. Each node's return value is delivered to the next node as
    its input:

    ```kotlin
    --8<-- "examples/kotlin/snippets/graphs/routes/Sequence.kt:sequence"
    ```

### Route branches and conditional execution

=== "Python"

    In Python, branching is handled by a `FunctionNode` that returns an
    `Event(route=...)` value, which the `edges` dict dispatches to different nodes.

    ```python
    from google.adk import Event, Workflow
    from google.adk.agents import Agent


    def router(node_input: str):
        """Route to task B or C based on node_input."""
        if condition(node_input):
            return Event(route="RUN_TASK_C")
        return Event(route="RUN_TASK_B")

    task_B_node = Agent(name="task_B_agent") # An agent to execute node B

    def task_C_node(node_input: str):
        """A FunctionNode to execute node C."""
        return Event(output="Task C completed")

    root_agent = Workflow(
        name="routing_workflow",
        edges=[
            ("START", task_A_node, router),
            (router,
              {
                # "route value": node_to_run
                "RUN_TASK_B": task_B_node,
                "RUN_TASK_C": task_C_node,
              },
            ),
        ],
    )
    ```

=== "TypeScript"

    Branching requires a node that emits a `route` value, and an edge row
    that maps each route value to the node that handles it. Route values can
    be strings, numbers, or booleans. The `DEFAULT_ROUTE` setting matches
    when no other route on the same source node matches. A branch target can
    be any node-like value: in this example, `taskBNode` is an `LlmAgent`
    and `taskCNode` is a function.

    ```typescript
    --8<-- "examples/typescript/snippets/graphs/routes/branches.ts:branches"
    ```

=== "Go"

    In ADK Go v2.0.0, conditional dispatch uses the `workflow` graph engine.
    A node sets `Event.Routes` to one or more string route keys, and each
    `workflow.Edge` selects its successor using a `workflow.Route` matcher:

    -   `workflow.StringRoute("category")` — matches a single string value
    -   `workflow.IntRoute(n)` or `workflow.MultiRoute[int]{1, 2, 3}` — matches
        integer values
    -   `workflow.BoolRoute(true)` — matches a boolean value
    -   `workflow.Default` — matches when no other route on the same source
        node matches

    ADK Go compares routes as strings, so a node emits integer and boolean
    route values in their string form, such as `Routes: []string{"2"}` for
    `workflow.IntRoute(2)` or `[]string{"true"}` for `workflow.BoolRoute(true)`.

    The following pattern is the Go equivalent of the Python router:

    ```go
    // classifyNode emits an Event with Routes=[]string{"BUG"},
    // ["CUSTOMER_SUPPORT"], or ["LOGISTICS"] based on the message.
    edges := workflow.Concat(
        workflow.Chain(workflow.Start, processMessage, classifyNode),
        []workflow.Edge{
            {From: classifyNode, To: bugHandler,       Route: workflow.StringRoute("BUG")},
            {From: classifyNode, To: supportHandler,   Route: workflow.StringRoute("CUSTOMER_SUPPORT")},
            {From: classifyNode, To: logisticsHandler, Route: workflow.StringRoute("LOGISTICS")},
        },
    )
    rootAgent, _ := workflowagent.New(workflowagent.Config{
        Name:  "routing_workflow",
        Edges: edges,
    })
    ```

    `workflow.EdgeBuilder` provides a fluent alternative to assembling the
    `[]workflow.Edge` slice by hand. The builder's `Add`, `AddFanOut`, and
    `AddFanIn` methods express the same topology with less repetition:

    ```go
    eb := workflow.NewEdgeBuilder()
    eb.Add(workflow.Start, processMessage)
    eb.Add(processMessage, classifyNode)
    eb.AddRoute(classifyNode, bugHandler,       workflow.StringRoute("BUG"))
    eb.AddRoute(classifyNode, supportHandler,   workflow.StringRoute("CUSTOMER_SUPPORT"))
    eb.AddRoute(classifyNode, logisticsHandler, workflow.StringRoute("LOGISTICS"))

    rootAgent, _ := workflowagent.New(workflowagent.Config{
        Name:  "routing_workflow",
        Edges: eb.Build(),
    })
    ```

    For complete, runnable routing examples see:
    [string routing](https://github.com/google/adk-go/tree/main/examples/workflow/routing/string),
    [int / multi-value routing](https://github.com/google/adk-go/tree/main/examples/workflow/routing/int),
    and [LLM-driven routing](https://github.com/google/adk-go/tree/main/examples/workflow/routing/llm).

    !!! note "Prebuilt agents: encoding routing in state"

        When using `sequentialagent` / `parallelagent` / `loopagent` instead
        of the graph engine, there is no `Event.Routes` dispatch. Encode the
        routing decision in session state via `OutputKey` and let downstream
        agents inspect it in their `Instruction` template, or use a `loopagent`
        with an `Escalate`-based exit — see the
        [loop and escalation example](#loop-and-escalation-exit) below.

=== "Java"

    A node selects a route by calling `context.routes(...)`, and a
    `route(r -> ...)` block maps each route value to the node that handles
    it. Route values can be strings (`Route.Tag`), integers (`Route.Num`),
    or booleans (`Route.Flag`). An `r.otherwise(node)` entry matches when
    no other route on the same source node matches. A branch target can be
    any `Node`: in this example, `taskBNode` is an `LlmAgent` and
    `taskCNode` is a `FunctionNode` built with `FunctionNodes.of(...)`.

    ```java
    --8<-- "examples/java/snippets/src/main/java/graphs/routes/BranchesExample.java:branches"
    ```

=== "Kotlin"

    A node selects a route by setting `context.routes`, and a `route { }`
    block maps each route value to the node that handles it. Route values
    can be strings (`Route.Tag`), integers (`Route.Num`), or booleans
    (`Route.Flag`). An `otherwise(node)` entry matches when no other route on
    the same source node matches. A branch target can be any node: in this
    example, `taskBNode` is an `LlmAgent` and `taskCNode` is a function node.

    ```kotlin
    --8<-- "examples/kotlin/snippets/graphs/routes/Branches.kt:branches"
    ```

## Parallel tasks: fan out and join paths

You can create graphs that split execution across multiple, parallel nodes, and
typically you need to assemble the output of each node for further processing.
This task execution pattern has two stages. The workflow first fans out when it
starts multiple parallel tasks, and then it re-joins those paths when those
tasks are completed before proceeding to the next step.

![Tasks connecting to a JoinNode](/assets/graph-joinnode.svg)

**Figure 2.** The output of parallel task nodes can be assembled and joined
before passing results to the next step.

=== "Python"

    You accomplish the join step by using a ***JoinNode*** object, which waits
    for each parallel task to complete and then passes the collection of outputs
    from these nodes to the next node.

    ```python
    from google.adk.workflow import JoinNode

    my_join_node = JoinNode(name="my_join_node")

    edges=[
        ("START", parallel_task_A, my_join_node),
        ("START", parallel_task_B, my_join_node),
        ("START", parallel_task_C, my_join_node),
        (my_join_node, final_task_D),
    ]
    ```

=== "TypeScript"

    A `JoinNode` is the fan-in barrier. This logic mechanism waits for every
    predecessor task to complete, and then passes its successor a record
    keyed by predecessor node name:

    ```typescript
    --8<-- "examples/typescript/snippets/graphs/routes/fan_out_join.ts:fan-out-join"
    ```

=== "Go"

    ADK Go v2.0.0 provides `workflow.NewJoinNode` for true fan-in in the
    graph engine: fan-out edges from `workflow.Start` (or any shared source
    node) feed in parallel to the join node, which waits for all of them to
    complete before emitting a `map[string]any` keyed by predecessor node name
    to the next node.

    `workflow.EdgeBuilder` makes the fan-out / fan-in wiring concise with its
    dedicated `AddFanOut` and `AddFanIn` helpers (as shown in the
    [complex workflow example](https://github.com/google/adk-go/tree/main/examples/workflow/complex)):

    ```go
    gatherNode := workflow.NewJoinNode("gather")

    eb := workflow.NewEdgeBuilder()
    eb.AddFanOut(workflow.Start, researchNodeA, researchNodeB, researchNodeC)
    eb.AddFanIn(gatherNode, researchNodeA, researchNodeB, researchNodeC)
    eb.Add(gatherNode, formatNode)
    eb.Add(formatNode, synthesisNode)

    rootAgent, _ := workflowagent.New(workflowagent.Config{
        Name:  "research_pipeline",
        Edges: eb.Build(),
    })
    ```

    The following snippet shows the complete fan-out / join pattern using
    `workflow.NewJoinNode` and `EdgeBuilder.AddFanOut` / `AddFanIn`:

    ```go
    --8<-- "examples/go/snippets/graphs/routes/main.go:parallel-fan-out"
    ```

=== "Java"

    The `then(a, b, c)` method fans out to nodes that run concurrently, and `joinTo`
    connects them to a `JoinNode`. The join waits for every predecessor to
    complete, and then passes its successor a `Map<String, Object>` keyed
    by predecessor node name:

    ```java
    --8<-- "examples/java/snippets/src/main/java/graphs/routes/FanOutJoinExample.java:fan-out-join"
    ```

=== "Kotlin"

    `then(a, b, c)` fans out to nodes that run concurrently, and `joinTo`
    connects them to a `JoinNode`. The join waits for every predecessor to
    complete, and then passes its successor a map keyed by predecessor node
    name:

    ```kotlin
    --8<-- "examples/kotlin/snippets/graphs/routes/FanOutJoin.kt:fan-out-join"
    ```

!!! warning "Caution: nodes that feed a JoinNode must produce output"

    A `JoinNode` releases only after all of its predecessor nodes finish.
    Make sure that every node that feeds a join has an output of its own, and attach a
    [retry configuration](/graphs/retry/) to any node that can fail. A predecessor that
    finishes without an output leaves the join with no value for that
    branch, and the resulting failure appears downstream, away from the node
    that caused it.

## Nested workflows

When building more complex workflows, you may want to encapsulate the
functionality for specific tasks into reusable workflows. One or more
workflow agents can be used as a sub-agent within another workflow agent to
accomplish this goal.

![Nested Workflows inside a parent Workflow](/assets/graph-workflow-nodes.svg)

**Figure 3.** Nested workflow agents as sub-agents inside a parent workflow.

=== "Python"

    ```python
    from google.adk import Workflow

    root_agent = Workflow(
        name="parent_workflow",
        edges=[
           ("START", task_A1, router),
           (router, {
                "RUN_WORKFLOW_B": workflow_B,
                "RUN_WORKFLOW_C": workflow_C,
                },
           ),
        ],
    )
    ```

    #### Nested workflow data output

    Output for nested Workflow objects works slightly differently from
    individual nodes. When the nested workflow completes one of its nodes, it
    transmits data to the next node in the nested workflow's graph *and* the
    system bubbles up the Event for that node to the parent workflow for
    process traceability. When the nested workflow completes the last node in
    its process, the parent node extracts data from the final leaf node and
    emits it as the output of the nested workflow.

    A workflow must have at most *one* terminal node that produces output. If
    two or more terminal nodes produce output, for example the ends of two
    parallel branches, the workflow fails with a `ValueError`. Merge those
    branches with a ***JoinNode*** so the graph ends in a single terminal
    output.

=== "TypeScript"

    A `Workflow` is itself a node, so you can use one inside another
    workflow's edges to encapsulate a reusable sub-process:

    ```typescript
    --8<-- "examples/typescript/snippets/graphs/routes/nested_workflow.ts:nested-workflow"
    ```

    **Nested workflow data output.** While the inner workflow runs, each of
    its node events bubbles up to the parent for traceability. When it
    finishes, the output of its terminal node becomes the output of the
    nested-workflow node.

=== "Go"

    ADK Go v2.0.0 supports nested workflows in two complementary ways:

    **Graph engine** (`workflowagent` + `workflow.Edge`): A `workflowagent`
    created with `workflowagent.New` is itself an `agent.Agent`, so it can
    be wrapped with `workflow.NewAgentNode` and used as a node inside another
    workflow's `edges` slice. The inner workflow runs to completion as a single
    node from the outer graph's perspective, and its terminal output is emitted
    as the node output on the outer graph's edge:

    ```go
    innerNode, _ := workflow.NewAgentNode(innerWorkflowAgent, workflow.NodeConfig{})

    outerEdges := workflow.Chain(workflow.Start, outerStepNode, innerNode, finalNode)
    rootAgent, _ := workflowagent.New(workflowagent.Config{
        Name:  "parent_workflow",
        Edges: outerEdges,
    })
    ```

    The following snippet shows both the inner and outer graph construction.
    `workflow.NewAgentNode` wraps the inner `workflowagent` so it can be
    placed in the outer graph's `workflow.Chain`:

    ```go
    --8<-- "examples/go/snippets/graphs/routes/main.go:nested-workflows"
    ```

=== "Java"

    A `Workflow` implements `Node`, so you can use one inside another
    workflow's edges to encapsulate a reusable sub-process. When the inner
    workflow finishes, the output of its terminal node becomes the output
    of the nested-workflow node:

    ```java
    --8<-- "examples/java/snippets/src/main/java/graphs/routes/NestedWorkflowExample.java:nested-workflow"
    ```

=== "Kotlin"

    A `Workflow` is itself a node, so you can use one inside another
    workflow's edges to encapsulate a reusable sub-process. When the inner
    workflow finishes, the output of its terminal node becomes the output of
    the nested-workflow node:

    ```kotlin
    --8<-- "examples/kotlin/snippets/graphs/routes/NestedWorkflow.kt:nested-workflow"
    ```

## Loop and escalation exit

A loop repeats a set of steps until a termination condition is met. In Python
this is expressed as a back-edge in the `edges` graph that routes back to an
earlier node. In ADK Go v2.0.0, the graph engine supports the same pattern
directly: add an edge from a downstream node back to an earlier node with a
route condition, and the engine re-activates the target node with a fresh
lifecycle on each iteration.

=== "Python"

    ```python
    from google.adk import Event, Workflow


    def router(node_input: str):
        """Exit the loop when the task is done, otherwise iterate again."""
        if condition(node_input):
            return Event(route="DONE")
        return Event(route="RETRY")

    root_agent = Workflow(
        name="looping_workflow",
        edges=[
            ("START", task_A_node, router),
            (router,
              {
                # Back-edge: re-runs task_A_node for another iteration.
                "RETRY": task_A_node,
                "DONE": final_task_node,
              },
            ),
        ],
    )
    ```

    A cycle must contain at least one routed, or conditional, edge. A cycle
    made only of unconditional edges is rejected when the `Workflow` is built.

=== "TypeScript"

    A loop is a back-edge: a downstream node routes back to an earlier node,
    and the engine re-activates that node with a fresh lifecycle on each
    iteration. The loop exits when the router selects the terminal branch:

    ```typescript
    --8<-- "examples/typescript/snippets/graphs/routes/loop_escalation.ts:loop-escalation"
    ```

=== "Go"

    The following example uses the graph engine with `workflow.EdgeBuilder`.
    The critic node returns a verdict, a router node sets `Event.Routes`, and
    a back-edge from the refiner to the critic creates the loop. When the
    critic is satisfied it routes to the terminal `done` node instead:

    ```go
    --8<-- "examples/go/snippets/graphs/routes/main.go:loop-escalate"
    ```

=== "Java"

    A loop is a back-edge: `g.from(refine).then(critic)` routes a
    downstream node back to an earlier one, and the engine re-activates
    that node with a fresh lifecycle on each iteration. The loop exits when
    the critic selects the `DONE` route:

    ```java
    --8<-- "examples/java/snippets/src/main/java/graphs/routes/LoopEscalationExample.java:loop-escalation"
    ```

=== "Kotlin"

    A loop is a back-edge: `refine.then(critic)` routes a downstream node back
    to an earlier one, and the engine re-activates that node with a fresh
    lifecycle on each iteration. The loop exits when the critic selects the
    `DONE` route:

    ```kotlin
    --8<-- "examples/kotlin/snippets/graphs/routes/LoopEscalation.kt:loop-escalation"
    ```

!!! warning "Caution: unbounded graph cycles"

    A graph cycle is not bounded automatically. Make sure the exit condition
    eventually becomes true, or express the iteration as a
    [dynamic workflow](/graphs/dynamic/#loop-route), where the loop runs in
    your own code and you control its bound.
