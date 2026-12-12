# Build graph routes for agent workflows

Supported in ADKPython v2.0.0TypeScript v2.0.0Go v2.0.0Java v1.13.0Kotlin v2.0.0

Graph-based workflows in ADK define agent logic as a graph of execution nodes and edges, allowing you to build more reliable processes that combine artificial intelligence (AI) reasoning and code logic. These workflows allow you to create logical routes of execution nodes that can encapsulate code functions, AI-powered agents, Tools, and human input. By explicitly mapping out routing logic, this approach allows you to define a specific, step-wise process workflow in code, providing improved precision and reliability over purely prompt-based agents.

**Figure 1.** Visualization of a task graph and the routing code to implement it.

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

ADK Go v2.0.0 provides the following approach to graph-based workflows:

**Graph engine** (`workflowagent` + `workflow.Edge`): A node-and-edges graph API that maps directly to Python's `Workflow(edges=[...])`. Nodes are defined with `workflow.NewFunctionNode`, `workflow.NewAgentNode`, or `workflow.NewDynamicNode`, edges are declared as `[]workflow.Edge`, and the whole graph is wrapped in a `workflowagent.New` call:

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

```kotlin
val rootAgent = workflow("routing_workflow") {
    chain(Start, processMessage, router).route {
        "output-1" then response1
        "output-2" then response2
        "output-3" then response3
    }
}
```

The advantage of using a graph-based agent workflow is the significant increase in control, predictability, and reliability over prompt-based agents. By defining the overall process workflow in code, you gain more control over how tasks are routed and executed. This structured node definition improves the predictability of agents and enhances reliability for complex tasks that require defined steps and process management.

Get started with graph-based workflows in ADK by checking out [Graph-based agent workflows](/graphs/).

## Nodes

A graph is composed of execution nodes. These *nodes* can be ***Agents***, ADK ***Tools***, human input tasks, or code functions you write. Nodes can take inputs from previously executed nodes, and emit data through ***Event*** objects.

The following shows a simple ***FunctionNode*** that handles text inputs and sends a text output:

```python
from google.adk import Event

def my_function_node(node_input: str):
    input_text_modified = node_input.upper()
    return Event(output=input_text_modified)
```

In ADK TypeScript v2.0.0, the primary node type is a `FunctionNode`, created by passing a function to `node()`. A handler always takes `(ctx, input)` parameters; ADK does not inject values by parameter name. Returning a value directly wraps it in the event's `output` field. Returning `createEvent({output})` is the explicit form, which you need when you also set `route` or `content`:

```typescript
import {
  createEvent,
  node,
  NodeContext,
  Workflow,
  type FunctionNodeHandler,
} from '@google/adk';

/** A bare return value: boxed into an event's `output` for you. */
const myFunctionNode: FunctionNodeHandler<string, string> = (
  _ctx: NodeContext,
  nodeInput: string,
) => {
  const inputTextModified = nodeInput.toUpperCase();
  return inputTextModified;
};

/** The explicit form — identical behaviour, useful when you also set `route`. */
const myExplicitEventNode = (_ctx: NodeContext, nodeInput: string) =>
  createEvent({ output: `${nodeInput} IS AWESOME!` });

export const rootAgent = new Workflow({
  name: 'function_node_pipeline',
  edges: [
    [
      'START',
      node(myFunctionNode, { name: 'my_function_node' }),
      node(myExplicitEventNode, { name: 'add_suffix' }),
    ],
  ],
});
```

In ADK Go v2.0.0, the primary node type is `workflow.NewFunctionNode`. A `FunctionNode` wraps a plain Go function: the function returns a typed value, and the framework automatically wraps it in a `session.Event`, setting `event.Output`. The successor node receives this value as its typed `input` parameter — no manual state writes or event construction needed:

```go
// newFunctionNodePipeline demonstrates workflow.NewFunctionNode as the primary
// v2 node type. A FunctionNode wraps a plain Go function: the function returns
// a typed value, and the framework automatically wraps it in a session.Event,
// setting event.Output. The successor node receives this value as its typed
// input parameter.
//
// This is the direct Go equivalent of the Python FunctionNode:
//
//  def my_function_node(node_input: str):
//      return Event(output=node_input.upper())
func newFunctionNodePipeline() (agent.Agent, error) {
    upperFn := func(_ agent.Context, input string) (string, error) {
        return strings.ToUpper(input), nil
    }

    suffixFn := func(_ agent.Context, input string) (string, error) {
        return input + " IS AWESOME!", nil
    }

    // workflow.NewFunctionNode wraps each function as a graph node.
    // workflow.Chain wires them in order: START → upper → suffix.
    // The output of upperFn is delivered as the typed input of suffixFn
    // via event.Output — no session state writes are needed.
    nodeA := workflow.NewFunctionNode("upper", upperFn, workflow.NodeConfig{})
    nodeB := workflow.NewFunctionNode("suffix", suffixFn, workflow.NodeConfig{})

    return workflowagent.New(workflowagent.Config{
        Name:        "function_node_pipeline",
        Description: "Demonstrates workflow.NewFunctionNode data flow via Event.Output.",
        Edges:       workflow.Chain(workflow.Start, nodeA, nodeB),
    })
}
```

In ADK Java, `FunctionNodes.of(...)` creates a `FunctionNode` from a lambda that takes `(ctx, input)` and returns the node's output. The input and output classes set the port types, and the successor node receives the returned value as its typed input:

```java
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Node;
import com.google.adk.workflow.Workflow;

public final class FunctionNodeExample {

  public static Workflow create() {
    // The returned value becomes the node's output.
    Node myFunctionNode =
        FunctionNodes.of(
            "my_function_node",
            String.class,
            String.class,
            (ctx, text) -> {
              String inputTextModified = text.toUpperCase();
              return inputTextModified;
            });

    // The successor receives my_function_node's output as its typed input.
    Node addSuffix =
        FunctionNodes.of(
            "add_suffix", String.class, String.class, (ctx, text) -> text + " IS AWESOME!");

    return Workflow.builder()
        .name("function_node_pipeline")
        .edges(g -> g.fromStart().chain(myFunctionNode, addSuffix))
        .build();
  }
}
```

In ADK Kotlin, the `node()` factory creates a `FunctionNode` from a suspending block that takes `(context, input)` and returns the node's output. The type arguments set the input and output port types, and the successor node receives the returned value as its typed input:

```kotlin
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.workflow

// The returned value becomes the node's output.
private val myFunctionNode =
    node<String, String>("my_function_node") { _, nodeInput ->
        val inputTextModified = nodeInput.uppercase()
        inputTextModified
    }

// The successor receives my_function_node's output as its typed input.
private val addSuffix =
    node<String, String>("add_suffix") { _, nodeInput ->
        "$nodeInput IS AWESOME!"
    }

val functionNodePipeline =
    workflow("function_node_pipeline") {
        chain(Start, myFunctionNode, addSuffix)
    }
```

For more information about transferring data between nodes, see [Data handling for agent workflows](/graphs/data-handling/).

## Workflow graphs syntax

You define a graph by composing workflow agents. This section provides an overview of the common routing patterns.

Caution: Workflow agent limitations

You can add ***LlmAgents*** to graph-based workflows. An agent used as a graph node defaults to `single_turn` mode; a `chat` mode agent is only allowed directly after `START`, because it consumes conversational history rather than a node input. For more information about agent modes, see [Build collaborative agent teams](/workflows/collaboration/#mode-configuration-and-behaviors).

### Route sequences

A sequential route runs each node once, in the listed order.

The `edges` array uses the `START` keyword to indicate the beginning of a graph execution, with each listed node executed in sequence:

```python
edges=[("START", task_A_node)]  # single node run
edges=[("START",
        task_A_node,
        task_B_node,
        task_C_node)]           # 3 nodes run in order
```

An `edges` row that starts with `'START'` runs each listed node once, in order, and passes every node's return value to the next node:

```typescript
edges: [['START', taskANode]]                       // a single node
edges: [['START', taskANode, taskBNode, taskCNode]] // three, in order
```

Listing `'START'` in more than one row creates parallel paths instead. For more information, see [fan out and join](#parallel-tasks-fan-out-and-join-paths).

```typescript
import { node, NodeContext, Workflow } from '@google/adk';

const taskANode = node(
  (_ctx: NodeContext, nodeInput: string) => `Summary: ${nodeInput.trim()}`,
  { name: 'task_A_node' },
);

const taskBNode = node(
  (_ctx: NodeContext, summary: string) => summary.toUpperCase(),
  { name: 'task_B_node' },
);

const taskCNode = node(
  (_ctx: NodeContext, shouted: string) => `${shouted} (done)`,
  { name: 'task_C_node' },
);

export const rootAgent = new Workflow({
  name: 'sequential_workflow',
  edges: [['START', taskANode, taskBNode, taskCNode]],
});
```

`workflow.Chain(workflow.Start, nodeA, nodeB, nodeC)` wires nodes into a sequential edge slice. Each node's typed return value is forwarded to the next node via `event.Output` — no session state writes needed:

```go
// newSequentialNodes builds a two-step sequential workflow using the v2 graph
// engine. workflow.Chain wires the nodes in order; each node's typed return
// value is forwarded to the next node via event.Output.
//
// This is the Go equivalent of:
//
//  edges=[("START", task_A_node, task_B_node)]
func newSequentialNodes() (agent.Agent, error) {
    // task_A_node: transforms the user's input.
    taskANode := workflow.NewFunctionNode("task_A_node",
        func(_ agent.Context, input string) (string, error) {
            return "Summary: " + strings.TrimSpace(input), nil
        },
        workflow.NodeConfig{},
    )

    // task_B_node: receives task A's output as its typed input and produces
    // the final result. No session state reads needed.
    taskBNode := workflow.NewFunctionNode("task_B_node",
        func(_ agent.Context, summary string) (string, error) {
            return strings.ToUpper(summary), nil
        },
        workflow.NodeConfig{},
    )

    return workflowagent.New(workflowagent.Config{
        Name:        "sequential_workflow",
        Description: "Runs task A then task B in order via workflow.Chain.",
        Edges:       workflow.Chain(workflow.Start, taskANode, taskBNode),
    })
}
```

Inside `.edges(g -> ...)`, `g.fromStart().chain(taskANode, taskBNode, taskCNode)` connects the nodes in order, and `g.fromStart().then(taskANode)` runs a single node. Each node's emitted output is delivered to the next node as `nodeInput`:

```java
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Node;
import com.google.adk.workflow.Workflow;

public final class SequenceExample {

  public static Workflow create() {
    Node taskANode =
        FunctionNodes.of(
            "task_A_node", String.class, String.class, (ctx, text) -> "Summary: " + text.trim());

    Node taskBNode =
        FunctionNodes.of(
            "task_B_node", String.class, String.class, (ctx, summary) -> summary.toUpperCase());

    Node taskCNode =
        FunctionNodes.of(
            "task_C_node", String.class, String.class, (ctx, shouted) -> shouted + " (done)");

    return Workflow.builder()
        .name("sequential_workflow")
        .edges(g -> g.fromStart().chain(taskANode, taskBNode, taskCNode))
        .build();
  }
}
```

Inside a `workflow { }` block, `chain(Start, taskANode, taskBNode, taskCNode)` connects the nodes in order, and `Start.then(taskANode)` runs a single node. Each node's return value is delivered to the next node as its input:

```kotlin
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.workflow

private val taskANode =
    node<String, String>("task_A_node") { _, nodeInput ->
        "Summary: ${nodeInput.trim()}"
    }

private val taskBNode =
    node<String, String>("task_B_node") { _, summary ->
        summary.uppercase()
    }

private val taskCNode =
    node<String, String>("task_C_node") { _, shouted ->
        "$shouted (done)"
    }

val sequentialWorkflow =
    workflow("sequential_workflow") {
        chain(Start, taskANode, taskBNode, taskCNode)
    }
```

### Route branches and conditional execution

In Python, branching is handled by a `FunctionNode` that returns an `Event(route=...)` value, which the `edges` dict dispatches to different nodes.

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

Branching requires a node that emits a `route` value, and an edge row that maps each route value to the node that handles it. Route values can be strings, numbers, or booleans. The `DEFAULT_ROUTE` setting matches when no other route on the same source node matches. A branch target can be any node-like value: in this example, `taskBNode` is an `LlmAgent` and `taskCNode` is a function.

```typescript
import {
  createEvent,
  LlmAgent,
  node,
  NodeContext,
  Workflow,
} from '@google/adk';

const taskANode = node(
  (_ctx: NodeContext, nodeInput: string) => nodeInput.trim(),
  { name: 'task_A_node' },
);

/** Stands in for an application-specific branch condition. */
const condition = (nodeInput: string) => /\d/.test(nodeInput);

/** Routes to task B or C based on nodeInput. */
const router = node(
  (_ctx: NodeContext, nodeInput: string) =>
    condition(nodeInput)
      ? createEvent({ route: 'RUN_TASK_C', output: nodeInput })
      : createEvent({ route: 'RUN_TASK_B', output: nodeInput }),
  { name: 'router' },
);

const taskBNode = new LlmAgent({
  name: 'task_B_agent',
  model: 'gemini-flash-latest',
  instruction: 'Answer the user in a single short sentence.',
});

const taskCNode = node(() => 'Task C completed', { name: 'task_C_node' });

export const rootAgent = new Workflow({
  name: 'routing_workflow',
  edges: [
    ['START', taskANode, router],
    [
      router,
      {
        RUN_TASK_B: taskBNode,
        RUN_TASK_C: taskCNode,
      },
    ],
  ],
});
```

In ADK Go v2.0.0, conditional dispatch uses the `workflow` graph engine. A node sets `Event.Routes` to one or more string route keys, and each `workflow.Edge` selects its successor using a `workflow.Route` matcher:

- `workflow.StringRoute("category")` — matches a single string value
- `workflow.IntRoute(n)` or `workflow.MultiRoute[int]{1, 2, 3}` — matches integer values
- `workflow.BoolRoute(true)` — matches a boolean value
- `workflow.Default` — matches when no other route on the same source node matches

ADK Go compares routes as strings, so a node emits integer and boolean route values in their string form, such as `Routes: []string{"2"}` for `workflow.IntRoute(2)` or `[]string{"true"}` for `workflow.BoolRoute(true)`.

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

`workflow.EdgeBuilder` provides a fluent alternative to assembling the `[]workflow.Edge` slice by hand. The builder's `Add`, `AddFanOut`, and `AddFanIn` methods express the same topology with less repetition:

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

For complete, runnable routing examples see: [string routing](https://github.com/google/adk-go/tree/v2/examples/workflow/routing/string), [int / multi-value routing](https://github.com/google/adk-go/tree/v2/examples/workflow/routing/int), and [LLM-driven routing](https://github.com/google/adk-go/tree/v2/examples/workflow/routing/llm).

Prebuilt agents: encoding routing in state

When using `sequentialagent` / `parallelagent` / `loopagent` instead of the graph engine, there is no `Event.Routes` dispatch. Encode the routing decision in session state via `OutputKey` and let downstream agents inspect it in their `Instruction` template, or use a `loopagent` with an `Escalate`-based exit — see the [loop and escalation example](#loop-and-escalation-exit) below.

A node selects a route by calling `context.routes(...)`, and a `route(r -> ...)` block maps each route value to the node that handles it. Route values can be strings (`Route.Tag`), integers (`Route.Num`), or booleans (`Route.Flag`). An `r.otherwise(node)` entry matches when no other route on the same source node matches. A branch target can be any `Node`: in this example, `taskBNode` is an `LlmAgent` and `taskCNode` is a `FunctionNode` built with `FunctionNodes.of(...)`.

```java
import com.google.adk.agents.AgentMode;
import com.google.adk.agents.LlmAgent;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Node;
import com.google.adk.workflow.Route;
import com.google.adk.workflow.Workflow;
import java.util.List;

public final class BranchesExample {

  /** Stands in for an application-specific branch condition. */
  private static boolean condition(String nodeInput) {
    return nodeInput.chars().anyMatch(Character::isDigit);
  }

  public static Workflow create() {
    Node taskANode =
        FunctionNodes.of("task_A_node", String.class, String.class, (ctx, text) -> text.trim());

    // Routes to task B or C based on nodeInput.
    Node router =
        FunctionNodes.of(
            "router",
            String.class,
            String.class,
            (ctx, text) -> {
              String route = condition(text) ? "RUN_TASK_C" : "RUN_TASK_B";
              ctx.routes(List.of(new Route.Tag(route)));
              return text;
            });

    LlmAgent taskBNode =
        LlmAgent.builder()
            .name("task_B_agent")
                .model("gemini-flash-latest")
                .mode(AgentMode.SINGLE_TURN)
                .instruction("Answer the user in a single short sentence.")
                .build();

    Node taskCNode =
        FunctionNodes.of(
            "task_C_node", String.class, String.class, (ctx, text) -> "Task C completed");

    return Workflow.builder()
        .name("routing_workflow")
        .edges(
            g ->
                g.fromStart()
                    .chain(taskANode, router)
                    .route(
                        r -> {
                          // "route value" -> node to run
                          r.on("RUN_TASK_B").then(taskBNode);
                          r.on("RUN_TASK_C").then(taskCNode);
                        }))
        .build();
  }
}
```

A node selects a route by setting `context.routes`, and a `route { }` block maps each route value to the node that handles it. Route values can be strings (`Route.Tag`), integers (`Route.Num`), or booleans (`Route.Flag`). An `otherwise(node)` entry matches when no other route on the same source node matches. A branch target can be any node: in this example, `taskBNode` is an `LlmAgent` and `taskCNode` is a function node.

```kotlin
import com.google.adk.kt.agents.Instruction
import com.google.adk.kt.agents.LlmAgent
import com.google.adk.kt.models.Gemini
import com.google.adk.kt.workflow.Route
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.workflow

private val taskANode =
    node<String, String>("task_A_node") { _, nodeInput -> nodeInput.trim() }

/** Stands in for an application-specific branch condition. */
private fun condition(nodeInput: String) = nodeInput.any { it.isDigit() }

/** Routes to task B or C based on nodeInput. */
private val router =
    node<String, String>("router") { context, nodeInput ->
        val route = if (condition(nodeInput)) "RUN_TASK_C" else "RUN_TASK_B"
        context.routes = listOf(Route.Tag(route))
        nodeInput
    }

private val taskBNode =
    LlmAgent(
        name = "task_B_agent",
        model = Gemini(name = "gemini-flash-latest"),
        instruction = Instruction("Answer the user in a single short sentence."),
    )

private val taskCNode =
    node<Any?, String>("task_C_node") { _, _ -> "Task C completed" }

val routingWorkflow =
    workflow("routing_workflow") {
        chain(Start, taskANode, router).route {
            // "route value" then nodeToRun
            "RUN_TASK_B" then taskBNode
            "RUN_TASK_C" then taskCNode
        }
    }
```

## Parallel tasks: fan out and join paths

You can create graphs that split execution across multiple, parallel nodes, and typically you need to assemble the output of each node for further processing. This task execution pattern has two stages. The workflow first fans out when it starts multiple parallel tasks, and then it re-joins those paths when those tasks are completed before proceeding to the next step.

**Figure 2.** The output of parallel task nodes can be assembled and joined before passing results to the next step.

You accomplish the join step by using a ***JoinNode*** object, which waits for each parallel task to complete and then passes the collection of outputs from these nodes to the next node.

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

A `JoinNode` is the fan-in barrier. This logic mechanism waits for every predecessor task to complete, and then passes its successor a record keyed by predecessor node name:

```typescript
import { JoinNode, node, NodeContext, Workflow } from '@google/adk';

const parallelTaskA = node(
  (_ctx: NodeContext, text: string) => text.toUpperCase(),
  { name: 'parallel_task_A' },
);

const parallelTaskB = node((_ctx: NodeContext, text: string) => text.length, {
  name: 'parallel_task_B',
});

const parallelTaskC = node(
  (_ctx: NodeContext, text: string) => text.split('').reverse().join(''),
  { name: 'parallel_task_C' },
);

const myJoinNode = new JoinNode({ name: 'my_join_node' });

const finalTaskD = node(
  (_ctx: NodeContext, results: Record<string, unknown>) =>
    [
      `Uppercase: ${results['parallel_task_A']}`,
      `Length:    ${results['parallel_task_B']}`,
      `Reversed:  ${results['parallel_task_C']}`,
    ].join('\n'),
  { name: 'final_task_D' },
);

export const rootAgent = new Workflow({
  name: 'fan_out_workflow',
  edges: [
    ['START', parallelTaskA, myJoinNode],
    ['START', parallelTaskB, myJoinNode],
    ['START', parallelTaskC, myJoinNode],
    [myJoinNode, finalTaskD],
  ],
});
```

ADK Go v2.0.0 provides `workflow.NewJoinNode` for true fan-in in the graph engine: fan-out edges from `workflow.Start` (or any shared source node) feed in parallel to the join node, which waits for all of them to complete before emitting a `map[string]any` keyed by predecessor node name to the next node.

`workflow.EdgeBuilder` makes the fan-out / fan-in wiring concise with its dedicated `AddFanOut` and `AddFanIn` helpers (as shown in the [complex workflow example](https://github.com/google/adk-go/tree/v2/examples/workflow/complex)):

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

The following snippet shows the complete fan-out / join pattern using `workflow.NewJoinNode` and `EdgeBuilder.AddFanOut` / `AddFanIn`:

```go
// newParallelFanOut builds a fan-out / join workflow using the v2 graph engine.
// Three research nodes run in parallel from Start; workflow.NewJoinNode waits
// for all of them to complete and emits a map[nodeName]output to the format
// node, which assembles the results for a synthesis node.
//
// Graph topology:
//
//  START ─┬─> research_A ──┐
//         ├─> research_B ──┼─> gather (JoinNode) ─> format ─> synthesis
//         └─> research_C ──┘
//
// Python equivalent:
//
//  edges=[
//      ("START", research_A, my_join_node),
//      ("START", research_B, my_join_node),
//      ("START", research_C, my_join_node),
//      (my_join_node, format_node),
//      (format_node, synthesis_node),
//  ]
func newParallelFanOut() (agent.Agent, error) {
    researchA := workflow.NewFunctionNode("research_A",
        func(_ agent.Context, _ any) (string, error) {
            return "Fact about renewable energy.", nil
        },
        workflow.NodeConfig{},
    )
    researchB := workflow.NewFunctionNode("research_B",
        func(_ agent.Context, _ any) (string, error) {
            return "Fact about electric vehicles.", nil
        },
        workflow.NodeConfig{},
    )
    researchC := workflow.NewFunctionNode("research_C",
        func(_ agent.Context, _ any) (string, error) {
            return "Fact about carbon capture.", nil
        },
        workflow.NodeConfig{},
    )

    // workflow.NewJoinNode waits for all predecessors (research_A, research_B,
    // research_C) to complete and emits a map[nodeName]output to its successor.
    gatherNode := workflow.NewJoinNode("gather")

    // formatNode receives map[string]any from gatherNode and assembles a
    // combined prompt string.
    formatNode := workflow.NewFunctionNode("format",
        func(_ agent.Context, results map[string]any) (string, error) {
            return fmt.Sprintf("A: %v\nB: %v\nC: %v",
                results["research_A"],
                results["research_B"],
                results["research_C"],
            ), nil
        },
        workflow.NodeConfig{},
    )

    synthesisNode := workflow.NewFunctionNode("synthesis",
        func(_ agent.Context, prompt string) (string, error) {
            return "Combined report: " + prompt, nil
        },
        workflow.NodeConfig{},
    )

    // EdgeBuilder.AddFanOut fans workflow.Start out to all three research nodes.
    // EdgeBuilder.AddFanIn routes all three research nodes into gatherNode.
    eb := workflow.NewEdgeBuilder()
    eb.AddFanOut(workflow.Start, researchA, researchB, researchC)
    eb.AddFanIn(gatherNode, researchA, researchB, researchC)
    eb.Add(gatherNode, formatNode)
    eb.Add(formatNode, synthesisNode)

    return workflowagent.New(workflowagent.Config{
        Name:        "fan_out_workflow",
        Description: "Parallel research fan-out with JoinNode barrier and synthesis.",
        Edges:       eb.Build(),
    })
}
```

The `then(a, b, c)` method fans out to nodes that run concurrently, and `joinTo` connects them to a `JoinNode`. The join waits for every predecessor to complete, and then passes its successor a `Map<String, Object>` keyed by predecessor node name:

```java
import com.fasterxml.jackson.core.type.TypeReference;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.JoinNode;
import com.google.adk.workflow.Node;
import com.google.adk.workflow.Workflow;
import java.util.Map;

public final class FanOutJoinExample {

  public static Workflow create() {
    Node parallelTaskA =
        FunctionNodes.of(
            "parallel_task_A", String.class, String.class, (ctx, text) -> text.toUpperCase());

    Node parallelTaskB =
        FunctionNodes.of(
            "parallel_task_B", String.class, Integer.class, (ctx, text) -> text.length());

    Node parallelTaskC =
        FunctionNodes.of(
            "parallel_task_C",
            String.class,
            String.class,
            (ctx, text) -> new StringBuilder(text).reverse().toString());

    JoinNode myJoinNode = JoinNode.create("my_join_node");

    Node finalTaskD =
        FunctionNodes.of(
            "final_task_D",
            new TypeReference<Map<String, Object>>() {},
            String.class,
            (ctx, results) ->
                String.join(
                    "\n",
                    "Uppercase: " + results.get("parallel_task_A"),
                    "Length:    " + results.get("parallel_task_B"),
                    "Reversed:  " + results.get("parallel_task_C")));

    return Workflow.builder()
        .name("fan_out_workflow")
        .edges(
            g ->
                g.fromStart()
                    .then(parallelTaskA, parallelTaskB, parallelTaskC)
                    .joinTo(myJoinNode)
                    .then(finalTaskD))
        .build();
  }
}
```

`then(a, b, c)` fans out to nodes that run concurrently, and `joinTo` connects them to a `JoinNode`. The join waits for every predecessor to complete, and then passes its successor a map keyed by predecessor node name:

```kotlin
import com.google.adk.kt.workflow.JoinNode
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.workflow

private val parallelTaskA =
    node<String, String>("parallel_task_A") { _, text -> text.uppercase() }

private val parallelTaskB =
    node<String, Int>("parallel_task_B") { _, text -> text.length }

private val parallelTaskC =
    node<String, String>("parallel_task_C") { _, text -> text.reversed() }

private val myJoinNode = JoinNode("my_join_node")

private val finalTaskD =
    node<Map<String, Any?>, String>("final_task_D") { _, results ->
        listOf(
            "Uppercase: ${results["parallel_task_A"]}",
            "Length:    ${results["parallel_task_B"]}",
            "Reversed:  ${results["parallel_task_C"]}",
        ).joinToString("\n")
    }

val fanOutWorkflow =
    workflow("fan_out_workflow") {
        Start.then(parallelTaskA, parallelTaskB, parallelTaskC)
            .joinTo(myJoinNode)
            .then(finalTaskD)
    }
```

Caution: nodes that feed a JoinNode must produce output

A `JoinNode` releases only after all of its predecessor nodes finish. Make sure that every node that feeds a join has an output of its own, and attach a [retry configuration](/graphs/retry/) to any node that can fail. A predecessor that finishes without an output leaves the join with no value for that branch, and the resulting failure appears downstream, away from the node that caused it.

## Nested workflows

When building more complex workflows, you may want to encapsulate the functionality for specific tasks into reusable workflows. One or more workflow agents can be used as a sub-agent within another workflow agent to accomplish this goal.

**Figure 3.** Nested workflow agents as sub-agents inside a parent workflow.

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

Output for nested Workflow objects works slightly differently from individual nodes. When the nested workflow completes one of its nodes, it transmits data to the next node in the nested workflow's graph *and* the system bubbles up the Event for that node to the parent workflow for process traceability. When the nested workflow completes the last node in its process, the parent node extracts data from the final leaf node and emits it as the output of the nested workflow.

A workflow must have at most *one* terminal node that produces output. If two or more terminal nodes produce output, for example the ends of two parallel branches, the workflow fails with a `ValueError`. Merge those branches with a ***JoinNode*** so the graph ends in a single terminal output.

A `Workflow` is itself a node, so you can use one inside another workflow's edges to encapsulate a reusable sub-process:

```typescript
import { createEvent, node, NodeContext, Workflow } from '@google/adk';

const taskA1 = node(
  (_ctx: NodeContext, nodeInput: string) => nodeInput.trim(),
  {
    name: 'task_A1',
  },
);

const router = node(
  (_ctx: NodeContext, text: string) =>
    createEvent({
      route: text === text.toUpperCase() ? 'RUN_WORKFLOW_C' : 'RUN_WORKFLOW_B',
      output: text,
    }),
  { name: 'router' },
);

/**
 * Upper-cases the first letter of each word.
 *
 * Unicode-aware on purpose: `\b\w` is ASCII-only, so `ü` never matches — and
 * the word boundary it creates before the *next* ASCII letter upper-cases that
 * one instead ("strässe" -> "SträSse"). A letter whose uppercase form is more
 * than one code point (German `ß` -> "SS") is left alone rather than mangled.
 */
const titleCase = (text: string) =>
  text.replace(/(^|\P{L})(\p{L})/gu, (_match, sep: string, ch: string) => {
    const upper = ch.toUpperCase();
    return sep + ([...upper].length === 1 ? upper : ch);
  });

const workflowB = new Workflow({
  name: 'workflow_B',
  edges: [
    [
      'START',
      node((_ctx: NodeContext, text: string) => titleCase(text), {
        name: 'b_title_case',
      }),
      node((_ctx: NodeContext, text: string) => `[B] ${text}`, {
        name: 'b_frame',
      }),
    ],
  ],
});

const workflowC = new Workflow({
  name: 'workflow_C',
  edges: [
    [
      'START',
      node((_ctx: NodeContext, text: string) => text.toLowerCase(), {
        name: 'c_lower_case',
      }),
      node((_ctx: NodeContext, text: string) => `[C] ${text}`, {
        name: 'c_frame',
      }),
    ],
  ],
});

export const rootAgent = new Workflow({
  name: 'parent_workflow',
  edges: [
    ['START', taskA1, router],
    [
      router,
      {
        RUN_WORKFLOW_B: workflowB,
        RUN_WORKFLOW_C: workflowC,
      },
    ],
  ],
});
```

**Nested workflow data output.** While the inner workflow runs, each of its node events bubbles up to the parent for traceability. When it finishes, the output of its terminal node becomes the output of the nested-workflow node.

ADK Go v2.0.0 supports nested workflows in two complementary ways:

**Graph engine** (`workflowagent` + `workflow.Edge`): A `workflowagent` created with `workflowagent.New` is itself an `agent.Agent`, so it can be wrapped with `workflow.NewAgentNode` and used as a node inside another workflow's `edges` slice. The inner workflow runs to completion as a single node from the outer graph's perspective, and its terminal output is emitted as the node output on the outer graph's edge:

```go
innerNode, _ := workflow.NewAgentNode(innerWorkflowAgent, workflow.NodeConfig{})

outerEdges := workflow.Chain(workflow.Start, outerStepNode, innerNode, finalNode)
rootAgent, _ := workflowagent.New(workflowagent.Config{
    Name:  "parent_workflow",
    Edges: outerEdges,
})
```

The following snippet shows both the inner and outer graph construction. `workflow.NewAgentNode` wraps the inner `workflowagent` so it can be placed in the outer graph's `workflow.Chain`:

```go
// newNestedWorkflows shows how to nest one workflowagent inside another using
// the v2 graph engine. The inner workflowagent is wrapped with
// workflow.NewAgentNode and placed as a node in the outer graph's edge slice.
// From the outer graph's perspective the inner workflow is a single node that
// runs to completion before the edge to finalNode is followed.
//
// Python equivalent:
//
//  root_agent = Workflow(
//      name="parent_workflow",
//      edges=[("START", task_A1, workflow_B, final_node)],
//  )
func newNestedWorkflows() (agent.Agent, error) {
    // --- Inner workflow B ---
    innerStep1 := workflow.NewFunctionNode("inner_step_1",
        func(_ agent.Context, input string) (string, error) {
            return "[ES] " + input, nil // simulate translation to Spanish
        },
        workflow.NodeConfig{},
    )
    innerStep2 := workflow.NewFunctionNode("inner_step_2",
        func(_ agent.Context, spanish string) (string, error) {
            return "[EN] " + spanish, nil // simulate translation back to English
        },
        workflow.NodeConfig{},
    )

    // workflowB is a self-contained inner graph.
    workflowB, err := workflowagent.New(workflowagent.Config{
        Name:        "workflow_B",
        Description: "Translates input to Spanish then back to English.",
        Edges:       workflow.Chain(workflow.Start, innerStep1, innerStep2),
    })
    if err != nil {
        return nil, fmt.Errorf("workflowB: %w", err)
    }

    // --- Outer graph ---
    taskA1 := workflow.NewFunctionNode("task_A1",
        func(_ agent.Context, input string) (string, error) {
            return "Summary: " + strings.TrimSpace(input), nil
        },
        workflow.NodeConfig{},
    )

    finalNode := workflow.NewFunctionNode("final_node",
        func(_ agent.Context, result string) (string, error) {
            return "Final: " + result, nil
        },
        workflow.NodeConfig{},
    )

    // workflow.NewAgentNode wraps workflowB so it can be placed as a node
    // in the outer graph's edges slice.
    innerNode, err := workflow.NewAgentNode(workflowB, workflow.NodeConfig{})
    if err != nil {
        return nil, fmt.Errorf("NewAgentNode(workflowB): %w", err)
    }

    return workflowagent.New(workflowagent.Config{
        Name:        "parent_workflow",
        Description: "Runs task_A1 then the nested workflow_B then final_node.",
        Edges:       workflow.Chain(workflow.Start, taskA1, innerNode, finalNode),
        SubAgents:   []agent.Agent{workflowB},
    })
}
```

A `Workflow` implements `Node`, so you can use one inside another workflow's edges to encapsulate a reusable sub-process. When the inner workflow finishes, the output of its terminal node becomes the output of the nested-workflow node:

```java
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Node;
import com.google.adk.workflow.Route;
import com.google.adk.workflow.Workflow;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

public final class NestedWorkflowExample {

  /** Upper-cases the first letter of each word. */
  private static String titleCase(String text) {
    return Arrays.stream(text.split(" ", -1))
        .map(
            word ->
                word.isEmpty() ? word : Character.toTitleCase(word.charAt(0)) + word.substring(1))
        .collect(Collectors.joining(" "));
  }

  public static Workflow create() {
    Node taskA1 =
        FunctionNodes.of("task_A1", String.class, String.class, (ctx, text) -> text.trim());

    Node router =
        FunctionNodes.of(
            "router",
            String.class,
            String.class,
            (ctx, text) -> {
              String route = text.equals(text.toUpperCase()) ? "RUN_WORKFLOW_C" : "RUN_WORKFLOW_B";
              ctx.routes(List.of(new Route.Tag(route)));
              return text;
            });

    Workflow workflowB =
        Workflow.builder()
            .name("workflow_B")
            .edges(
                g ->
                    g.fromStart()
                        .chain(
                            FunctionNodes.of(
                                "b_title_case",
                                String.class,
                                String.class,
                                (ctx, text) -> titleCase(text)),
                            FunctionNodes.of(
                                "b_frame",
                                String.class,
                                String.class,
                                (ctx, text) -> "[B] " + text)))
            .build();

    Workflow workflowC =
        Workflow.builder()
            .name("workflow_C")
            .edges(
                g ->
                    g.fromStart()
                        .chain(
                            FunctionNodes.of(
                                "c_lower_case",
                                String.class,
                                String.class,
                                (ctx, text) -> text.toLowerCase()),
                            FunctionNodes.of(
                                "c_frame",
                                String.class,
                                String.class,
                                (ctx, text) -> "[C] " + text)))
            .build();

    return Workflow.builder()
        .name("parent_workflow")
        .edges(
            g ->
                g.fromStart()
                    .chain(taskA1, router)
                    .route(
                        r -> {
                          r.on("RUN_WORKFLOW_B").then(workflowB);
                          r.on("RUN_WORKFLOW_C").then(workflowC);
                        }))
        .build();
  }
}
```

A `Workflow` is itself a node, so you can use one inside another workflow's edges to encapsulate a reusable sub-process. When the inner workflow finishes, the output of its terminal node becomes the output of the nested-workflow node:

```kotlin
import com.google.adk.kt.workflow.Route
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.workflow

private val taskA1 =
    node<String, String>("task_A1") { _, nodeInput -> nodeInput.trim() }

private val router =
    node<String, String>("router") { context, text ->
        val route = if (text == text.uppercase()) "RUN_WORKFLOW_C" else "RUN_WORKFLOW_B"
        context.routes = listOf(Route.Tag(route))
        text
    }

/** Upper-cases the first letter of each word. */
private fun titleCase(text: String) =
    text.split(" ").joinToString(" ") { word -> word.replaceFirstChar { it.titlecase() } }

private val workflowB =
    workflow("workflow_B") {
        chain(
            Start,
            node<String, String>("b_title_case") { _, text -> titleCase(text) },
            node<String, String>("b_frame") { _, text -> "[B] $text" },
        )
    }

private val workflowC =
    workflow("workflow_C") {
        chain(
            Start,
            node<String, String>("c_lower_case") { _, text -> text.lowercase() },
            node<String, String>("c_frame") { _, text -> "[C] $text" },
        )
    }

val parentWorkflow =
    workflow("parent_workflow") {
        chain(Start, taskA1, router).route {
            "RUN_WORKFLOW_B" then workflowB
            "RUN_WORKFLOW_C" then workflowC
        }
    }
```

## Loop and escalation exit

A loop repeats a set of steps until a termination condition is met. In Python this is expressed as a back-edge in the `edges` graph that routes back to an earlier node. In ADK Go v2.0.0, the graph engine supports the same pattern directly: add an edge from a downstream node back to an earlier node with a route condition, and the engine re-activates the target node with a fresh lifecycle on each iteration.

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

A cycle must contain at least one routed, or conditional, edge. A cycle made only of unconditional edges is rejected when the `Workflow` is built.

A loop is a back-edge: a downstream node routes back to an earlier node, and the engine re-activates that node with a fresh lifecycle on each iteration. The loop exits when the router selects the terminal branch:

```typescript
import { createEvent, node, NodeContext, Workflow } from '@google/adk';

interface Draft {
  topic: string;
  bullets: string[];
}

/** The critic is satisfied once the draft has at least this many bullets. */
const REQUIRED_BULLETS = 3;

const seedDraft = node(
  (_ctx: NodeContext, topic: string): Draft => ({
    topic: topic.trim(),
    bullets: [`${topic.trim()} — point 1`],
  }),
  { name: 'seed_draft' },
);

const critic = node(
  (_ctx: NodeContext, draft: Draft) =>
    createEvent({
      route: draft.bullets.length >= REQUIRED_BULLETS ? 'DONE' : 'REVISE',
      output: draft,
    }),
  { name: 'critic' },
);

const refine = node(
  (_ctx: NodeContext, draft: Draft): Draft => ({
    ...draft,
    bullets: [
      ...draft.bullets,
      `${draft.topic} — point ${draft.bullets.length + 1}`,
    ],
  }),
  { name: 'refine' },
);

const finalize = node(
  (_ctx: NodeContext, draft: Draft) =>
    `Approved after ${draft.bullets.length} bullets:\n` +
    draft.bullets.map((b) => `  • ${b}`).join('\n'),
  { name: 'finalize' },
);

export const rootAgent = new Workflow({
  name: 'loop_workflow',
  edges: [
    ['START', seedDraft, critic],
    [critic, { REVISE: refine, DONE: finalize }],
    [refine, critic],
  ],
});
```

The following example uses the graph engine with `workflow.EdgeBuilder`. The critic node returns a verdict, a router node sets `Event.Routes`, and a back-edge from the refiner to the critic creates the loop. When the critic is satisfied it routes to the terminal `done` node instead:

```go
// draft carries the working document through the refinement loop.
type draft struct {
    Text string `json:"text"`
}

// criticResult is emitted by the critic node with the review verdict and
// optional suggestions. The router reads Verdict to set Event.Routes.
type criticResult struct {
    Verdict     string `json:"verdict"`     // "REFINE" or "DONE"
    Suggestions string `json:"suggestions"` // non-empty when Verdict == "REFINE"
}

// writeDraft is the initial writer node: produces the first draft from the
// user's topic. Its typed return value becomes the input to the critic node
// via Event.Output — no session state writes needed.
func writeDraft(_ agent.Context, topic string) (draft, error) {
    // In a real workflow this would call an LLM; here we return a stub.
    return draft{Text: "Draft about " + topic + ": placeholder content."}, nil
}

// reviewDraft is the critic node: inspects the draft and returns a verdict.
// "DONE" exits the loop; "REFINE" triggers a back-edge to the refiner.
func reviewDraft(_ agent.Context, d draft) (criticResult, error) {
    // Simulate a critic: approve once the draft contains "improved".
    if strings.Contains(d.Text, "improved") {
        return criticResult{Verdict: "DONE"}, nil
    }
    return criticResult{
        Verdict:     "REFINE",
        Suggestions: "Add more detail and mark the text as improved.",
    }, nil
}

// routeVerdict reads the critic's verdict and sets Event.Routes so the
// graph engine dispatches to either the refiner or the done node.
// Returning nil suppresses the automatic terminal event.
func routeVerdict(ctx agent.Context, r criticResult, emit func(*session.Event) error) (any, error) {
    ev := session.NewEvent(ctx, ctx.InvocationID())
    ev.Routes = []string{r.Verdict}
    ev.Output = r // forward the full result to the chosen successor
    if err := emit(ev); err != nil {
        return nil, err
    }
    return nil, nil
}

// refineDraft applies the critic's suggestions and returns the improved draft.
// Its output feeds back to the critic node via the back-edge.
func refineDraft(_ agent.Context, r criticResult) (draft, error) {
    return draft{Text: "improved draft incorporating: " + r.Suggestions}, nil
}

// reportDone is the terminal node, reached only when the critic is satisfied.
func reportDone(_ agent.Context, r criticResult) (string, error) {
    return "Refinement complete. Final verdict: " + r.Verdict, nil
}

// newLoopEscalate builds an iterative document-refinement workflow using the
// graph engine. The critic node emits a route ("REFINE" or "DONE") and the
// engine dispatches to either the refiner (which loops back to the critic via
// a back-edge) or the terminal done node.
//
// Graph topology:
//
//  START → writer → critic → router ─┬─ "REFINE" → refiner ──┐
//                                     └─ "DONE"   → done       │
//                   ▲_______________________________┘ (back-edge)
//
// Python equivalent:
//
//  edges=[
//      ("START", writer_node, critic_node, router),
//      (router, {"REFINE": refiner_node, "DONE": done_node}),
//      (refiner_node, critic_node),  # back-edge creates the loop
//  ]
func newLoopEscalate() (agent.Agent, error) {
    writerNode := workflow.NewFunctionNode("writer", writeDraft, workflow.NodeConfig{})
    criticNode := workflow.NewFunctionNode("critic", reviewDraft, workflow.NodeConfig{})
    routerNode := workflow.NewEmittingFunctionNode("router", routeVerdict, workflow.NodeConfig{})
    refinerNode := workflow.NewFunctionNode("refiner", refineDraft, workflow.NodeConfig{})
    doneNode := workflow.NewFunctionNode("done", reportDone, workflow.NodeConfig{})

    // Build the edges. The back-edge from refinerNode to criticNode creates
    // the loop; the graph engine re-activates criticNode with a fresh
    // lifecycle on each iteration.
    eb := workflow.NewEdgeBuilder()
    eb.Add(workflow.Start, writerNode)
    eb.Add(writerNode, criticNode)
    eb.Add(criticNode, routerNode)
    eb.AddRoute(routerNode, refinerNode, workflow.StringRoute("REFINE"))
    eb.AddRoute(routerNode, doneNode, workflow.StringRoute("DONE"))
    eb.AddRoute(refinerNode, criticNode, workflow.Default) // back-edge: loop back for another review

    return workflowagent.New(workflowagent.Config{
        Name:        "iterative_writer",
        Description: "Writes then iteratively refines a document using a critic/refiner loop.",
        Edges:       eb.Build(),
    })
}
```

A loop is a back-edge: `g.from(refine).then(critic)` routes a downstream node back to an earlier one, and the engine re-activates that node with a fresh lifecycle on each iteration. The loop exits when the critic selects the `DONE` route:

```java
import com.fasterxml.jackson.core.type.TypeReference;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Node;
import com.google.adk.workflow.Route;
import com.google.adk.workflow.Workflow;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

public final class LoopEscalationExample {

  /** The critic is satisfied once the draft has at least this many bullets. */
  private static final int REQUIRED_BULLETS = 3;

  private static final TypeReference<List<String>> BULLETS = new TypeReference<>() {};

  public static Workflow create() {
    // The draft is its list of bullets; the topic is kept in session state.
    Node seedDraft =
        FunctionNodes.of(
            "seed_draft",
            String.class,
            BULLETS,
            (ctx, text) -> {
              String topic = text.trim();
              ctx.state().put("topic", topic);
              return List.of(topic + " — point 1");
            });

    Node critic =
        FunctionNodes.of(
            "critic",
            BULLETS,
            BULLETS,
            (ctx, bullets) -> {
              String route = bullets.size() >= REQUIRED_BULLETS ? "DONE" : "REVISE";
              ctx.routes(List.of(new Route.Tag(route)));
              return bullets;
            });

    Node refine =
        FunctionNodes.of(
            "refine",
            BULLETS,
            BULLETS,
            (ctx, bullets) -> {
              List<String> updated = new ArrayList<>(bullets);
              updated.add(ctx.state().get("topic") + " — point " + (bullets.size() + 1));
              return updated;
            });

    Node finalize =
        FunctionNodes.of(
            "finalize",
            BULLETS,
            String.class,
            (ctx, bullets) ->
                "Approved after "
                    + bullets.size()
                    + " bullets:\n"
                    + bullets.stream().map(b -> "  • " + b).collect(Collectors.joining("\n")));

    return Workflow.builder()
        .name("loop_workflow")
        .edges(
            g -> {
              g.fromStart()
                  .chain(seedDraft, critic)
                  .route(
                      r -> {
                        r.on("REVISE").then(refine);
                        r.on("DONE").then(finalize);
                      });
              g.from(refine).then(critic); // back-edge: loop back for another review
            })
        .build();
  }
}
```

A loop is a back-edge: `refine.then(critic)` routes a downstream node back to an earlier one, and the engine re-activates that node with a fresh lifecycle on each iteration. The loop exits when the critic selects the `DONE` route:

```kotlin
import com.google.adk.kt.workflow.Route
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.workflow

/** The critic is satisfied once the draft has at least this many bullets. */
private const val REQUIRED_BULLETS = 3

// The draft is its list of bullets; the topic is kept in session state.
private val seedDraft =
    node<String, List<String>>("seed_draft") { context, topic ->
        context.updateState("topic", topic.trim())
        listOf("${topic.trim()} — point 1")
    }

private val critic =
    node<List<String>, List<String>>("critic") { context, bullets ->
        val route = if (bullets.size >= REQUIRED_BULLETS) "DONE" else "REVISE"
        context.routes = listOf(Route.Tag(route))
        bullets
    }

private val refine =
    node<List<String>, List<String>>("refine") { context, bullets ->
        bullets + "${context.state["topic"]} — point ${bullets.size + 1}"
    }

private val finalize =
    node<List<String>, String>("finalize") { _, bullets ->
        "Approved after ${bullets.size} bullets:\n" +
            bullets.joinToString("\n") { "  • $it" }
    }

val loopWorkflow =
    workflow("loop_workflow") {
        chain(Start, seedDraft, critic).route {
            "REVISE" then refine
            "DONE" then finalize
        }
        refine.then(critic) // back-edge: loop back for another review
    }
```

Caution: unbounded graph cycles

A graph cycle is not bounded automatically. Make sure the exit condition eventually becomes true, or express the iteration as a [dynamic workflow](/graphs/dynamic/#loop-route), where the loop runs in your own code and you control its bound.
