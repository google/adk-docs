# Dynamic agent workflows

Supported in ADKPython v2.0.0TypeScript v2.0.0Go v2.0.0Java v1.16.0Kotlin v2.0.0

The ADK framework provides a programmatic way to define workflows as a more flexible and powerful alternative to [graph-based workflows](/graphs/). Using a graph-based approach provides a convenient way to compose multi-step, static process structures with workflow nodes. However, if the logic path for your workflow is more complex, with iterative loops or complex branching logic, a graph-based approach may not suit your needs, or may become too unwieldy to manage.

Dynamic workflows in ADK allow you to put aside graph-based path structures and use the full power of your chosen programming language to build workflows. With dynamic workflows, you can create workflows with simple decorators (Python) or constructor functions (Go), invoke workflow nodes as functions, and build complex routing logic. Here are some of the benefits of dynamic workflows in ADK:

- **Flexible Control Flow:** Define execution order dynamically using loops, conditionals, and recursion which are difficult or impossible to represent in static graphs.
- **Programmatic Experience:** Use familiar constructs like `while` loops and `async/await` (Python) or `for` loops and `workflow.RunNode` (Go) instead of graph-based routing.
- **Automatic Checkpointing:** Dynamic workflows track each node execution. Successful sub-nodes are automatically skipped when resuming the workflow, making complex logic durable and resumable by default.
- **Encapsulation:** Wrap business logic into *parent* nodes that internally compose lower-level nodes, keeping the overall workflow clean and manageable.

## Get started

The following dynamic workflow code example shows how to define a basic workflow containing a single node with a function:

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

This example uses the [***@node***](#node) annotation for convenience and to keep the written code as simple as possible. This annotation generates wrappers that allow the code to be run in the context of an ADK dynamic workflow.

TypeScript has no `@node` decorator. Use the `node(fn, options)` factory function instead. The `ctx.runNode()` method is the equivalent of `ctx.run_node()`:

```typescript
import { node, NodeContext, Workflow } from '@google/adk';

const myNode = node(() => 'Hello World', { name: 'hello_node' });

const myWorkflow = node(
  async (ctx: NodeContext, _nodeInput: string) => {
    const result = await ctx.runNode(myNode, 'hello');
    return result.output;
  },
  { name: 'my_workflow', rerunOnResume: true },
);

export const rootAgent = new Workflow({
  name: 'root_agent',
  edges: [['START', myWorkflow]],
});
```

When you write an orchestrator node, two details affect how you read results and how the workflow behaves after a pause:

- The `ctx.runNode()` method resolves to a node result, not to the output value. Read the `.output` property to get the value.
- An orchestrator that calls `ctx.runNode()` must set `rerunOnResume: true`. This setting causes the node body to re-run on resume, so already-finished children are replayed from their checkpoints instead of being executed again.

In Go, `workflow.NewFunctionNode` replaces the `@node` decorator and `workflow.NewDynamicNode` replaces the `@node(rerun_on_resume=True)` async orchestrator. `workflow.RunNode` is the direct equivalent of `ctx.run_node()`. `workflowagent.New` with `workflow.Chain` replaces `Workflow(edges=[...])`.

Resume behaviour after a human-in-the-loop pause is controlled by `NodeConfig.RerunOnResume` — see [Nodes](#node) below for details.

```go
// helloNode is a simple FunctionNode that returns "Hello World".
// In Python this would be written as:
//
//  @node(name="hello_node")
//  def my_node(node_input: Any):
//      return "Hello World"
//
// In Go, workflow.NewFunctionNode wraps the same logic with the
// required node interface, inferring input and output types from
// the generic parameters.
var helloNode = workflow.NewFunctionNode("hello_node",
    func(_ agent.Context, _ string) (string, error) {
        return "Hello World", nil
    },
    workflow.NodeConfig{},
)

// myWorkflow is a dynamic orchestrator node. It calls workflow.RunNode
// to schedule helloNode as a child and returns its output.
// In Python this would be:
//
//  @node(rerun_on_resume=True)
//  async def my_workflow(ctx: Context, node_input: str) -> str:
//      result = await ctx.run_node(my_node, node_input="hello")
//      return result
//
// workflow.NewDynamicNode defaults RerunOnResume to &true, matching the
// Python @node(rerun_on_resume=True) behaviour.
var myWorkflow = workflow.NewDynamicNode[string, string]("my_workflow",
    func(ctx agent.Context, _ string, _ func(*session.Event) error) (string, error) {
        return workflow.RunNode[string](ctx, helloNode, "hello")
    },
    workflow.NodeConfig{},
)

func runGetStarted() error {
    ctx := context.Background()

    // workflowagent.New creates an agent.Agent backed by the workflow engine.
    // workflow.Chain(workflow.Start, myWorkflow) produces the edges slice
    // equivalent to Python's edges=[("START", my_workflow)].
    wa, err := workflowagent.New(workflowagent.Config{
        Name:        "root_agent",
        Description: "A minimal dynamic workflow.",
        Edges:       workflow.Chain(workflow.Start, myWorkflow),
    })
    if err != nil {
        return fmt.Errorf("workflowagent.New: %w", err)
    }

    l := full.NewLauncher()
    return l.Execute(ctx, &launcher.Config{
        AgentLoader: agent.NewSingleLoader(wa),
    }, os.Args[1:])
}
```

In Kotlin, the `node<I, O>()` factory creates typed workflow nodes and `context.runNode()` executes a child node and returns its output directly. `workflow("root_agent") { Start then myWorkflow }` builds the workflow with a single edge from `Start`:

```kotlin
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.workflow

val myNode =
    node<Any?, String>(name = "hello_node") { _, _ ->
        "Hello World"
    }

// Define a dynamic workflow node. Any node that calls context.runNode() must
// set rerunOnResume = true so checkpoints replay cleanly on resume.
val myWorkflow =
    node<String, String>(name = "my_workflow", rerunOnResume = true) { context, _ ->
        // context.runNode() executes a child node and returns its output directly.
        context.runNode(myNode, nodeInput = "hello") as String
    }

// Build the workflow with a single edge from Start to the dynamic node.
val rootAgent =
    workflow("root_agent") {
        Start then myWorkflow
    }
```

Any node that calls `context.runNode()` must set `rerunOnResume = true` (otherwise `runNode()` throws `IllegalStateException`), so the orchestrator body re-runs on resume and replays already-completed children from their checkpoints.

In Java, `FunctionNodes.of` and `FunctionNodes.builder` wrap a Java lambda or method reference as a workflow node, and `ctx.runNode()` is the equivalent of `ctx.run_node()`. Calling `ctx.runNode()` returns an RxJava `Maybe<Object>` that resolves to the child node's output; inside a `FunctionNode` body, call `.blockingGet()` to wait for the result:

```java
import com.google.adk.workflow.Edge;
import com.google.adk.workflow.FunctionNode;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Start;
import com.google.adk.workflow.Workflow;

public final class GetStarted {

  public static Workflow create() {
    FunctionNode<Object, String> myNode =
        FunctionNodes.of("hello_node", Object.class, String.class, (ctx, nodeInput) -> "Hello World");

    // Define a dynamic workflow node. Any node that calls ctx.runNode() must set
    // rerunOnResume(true) so completed children replay from their checkpoints on resume.
    FunctionNode<String, String> myWorkflow =
        FunctionNodes.builder(String.class, String.class)
            .name("my_workflow")
            .rerunOnResume(true)
            .body((ctx, nodeInput) -> (String) ctx.runNode(myNode, "hello").blockingGet())
            .build();

    return Workflow.builder()
        .name("root_agent")
        .edges(new Edge(Start.INSTANCE, myWorkflow))
        .build();
  }

  private GetStarted() {}
}
```

Any node that calls `ctx.runNode()` must set `rerunOnResume(true)`. On

resume, the orchestrator re-runs from the beginning and already-completed children replay their outputs from checkpoints.

## Building blocks: nodes and workflows

Nodes and workflows represent the basic building blocks of ADK's dynamic workflows. These types and functions provide the functionality required to wrap your code so it can be integrated into code-based workflows in ADK.

### Nodes

A dynamic workflow in ADK is composed of *nodes*. A simple version of a usable workflow node wraps a plain function with the metadata required to run within a workflow.

In Python, the ***@node*** annotation generates the node wrapper, keeping boilerplate to a minimum:

```python
@node(name="hello_node")
def my_function_node(node_input: Any):
    return "Hello World"
```

The following code snippet shows the equivalent code *without* the ***@node*** annotation:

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

Creating the node wrapper code yourself can be useful if you are wrapping functions from an external library, need to create multiple nodes from the same function with different configurations, or if you are managing node references in a registry for advanced orchestration.

There are two ways to build a node: the `node(fn, options)` factory function, and the explicit `new FunctionNode(name, fn, config)` constructor. Use the constructor when you are wrapping a function from another library, need several differently configured nodes from one function, or keep node references in a registry for advanced orchestration.

```typescript
import { FunctionNode, node, NodeContext, Workflow } from '@google/adk';

/** The plain function both node forms wrap. */
function myFunctionNode(_ctx: NodeContext, nodeInput: unknown): string {
  return `Hello ${nodeInput ?? 'World'}`;
}

const helloNode = node(myFunctionNode, { name: 'hello_node' });

const successNode = new FunctionNode('hello', myFunctionNode, {
  rerunOnResume: true,
});
```

In this code sample, the most important option is `rerunOnResume`, which controls what happens when a workflow resumes after a human-in-the-loop pause:

- **`true` (re-entry):** the node body re-runs from the top. Use this setting for any orchestrator that calls `ctx.runNode()`. The body re-executes, and already-completed child activations are skipped automatically.
- **`false` (handoff, the leaf default):** the resume payload is routed to the node's successor as input, bypassing the interrupted node.

In Go, `workflow.NewFunctionNode[IN, OUT]` wraps a plain function as a workflow node, inferring input and output types from the generic parameters. There is no decorator syntax; the node is a value that you pass as a child to `workflow.RunNode` inside a dynamic orchestrator:

```go
// myFunctionNode demonstrates the explicit NewFunctionNode constructor —
// equivalent to wrapping a function in a FunctionNode manually in Python:
//
//  success_node = FunctionNode(my_function_node, name="hello", rerun_on_resume=True)
//
// Creating the node directly (rather than via @node) is useful when you
// need multiple nodes from the same function with different configurations,
// or when wrapping functions from an external library.
var myFunctionNode = workflow.NewFunctionNode("hello",
    func(_ agent.Context, _ any) (string, error) {
        return "Hello World", nil
    },
    workflow.NodeConfig{},
)

// myFormattingNode is a second function node that the dynamic orchestrator
// calls in sequence, mirroring:
//
//  result_formatted = await ctx.run_node(my_formatting_node, node_input=result)
var myFormattingNode = workflow.NewFunctionNode("format",
    func(_ agent.Context, in string) (string, error) {
        return fmt.Sprintf("[formatted] %s", in), nil
    },
    workflow.NodeConfig{},
)
```

`NodeConfig` holds the same options as Python's `@node` arguments. The most important field is `RerunOnResume *bool`, which controls what happens when a workflow resumes after a human-in-the-loop pause:

- **`&true` (re-entry mode)**: the interrupted node is re-run from the beginning on resume. Use this for dynamic orchestrator nodes that call `workflow.RunNode` in a loop — the body re-executes and already-completed child activations are skipped automatically (checkpointing). This mirrors Python's `@node(rerun_on_resume=True)`.
- **`&false` (handoff mode)**: the resume payload is routed directly to the node's successor as input, bypassing the interrupted node entirely. Use this for leaf nodes that simply emit a pause event and expect the human response to flow to the next step.
- **`nil`**: the default depends on node type. `workflow.NewDynamicNode` automatically sets `nil → &true` (re-entry mode), because an orchestrator body must be re-entered on resume to deliver cached child results. `workflow.NewFunctionNode` and other leaf node constructors leave `nil` as-is, which the engine treats as handoff (`&false`). Explicit `&false` is always respected on any node type.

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

In Kotlin, you can build a node in two ways: the `node<I, O>()` factory function, which creates a `FunctionNode<I, O>` from a suspending lambda, or by implementing the `Node` interface directly when you want reusable node classes or direct `Flow<Any?>` emission:

```kotlin
import com.google.adk.kt.agents.Context
import com.google.adk.kt.workflow.Node
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.workflow
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flow

// Plain Kotlin function wrapped by node().
fun helloWorld(nodeInput: Any?): String = "Hello ${nodeInput ?: "World"}"

// Concise factory: creates a FunctionNode with typed input and output ports.
val myFunctionNode =
    node<Any?, String>(name = "hello_node") { _, nodeInput ->
        helloWorld(nodeInput)
    }

// Explicit Node implementation for reusable node classes or custom Flow emission.
class HelloNode(
    override val name: String = "hello",
    override val rerunOnResume: Boolean = false,
) : Node {
    override fun runNode(
        context: Context,
        nodeInput: Any?,
    ): Flow<Any?> =
        flow {
            emit(helloWorld(nodeInput))
        }
}

val helloNode = HelloNode(name = "hello")
```

The `rerunOnResume` parameter controls what happens when a workflow resumes after a human-in-the-loop pause:

- **`true` (re-entry):** the node body re-runs from the top on resume, and already-completed child activations are replayed from their checkpoints. Any node that calls `context.runNode()` must set `rerunOnResume = true`.
- **`false` (handoff, the leaf default unless `requireConfirmation` is set):** on resume after `requestInput()`, the human's reply becomes the node's output directly without re-running the body.

In Java, `FunctionNodes` provides two ways to build a `FunctionNode` with typed input and output ports: `FunctionNodes.of(...)` for standard leaf nodes, and `FunctionNodes.builder(...)` when you need to configure options such as `rerunOnResume`, schemas, or `NodeConfig` (retries and timeouts). For full reactive control over emitted `Flowable<?>` items, you can also implement the `Node` interface directly.

```java
/** Plain method wrapped by both node forms below. */
private static String myFunctionNode(Context ctx, String nodeInput) {
  return "Hello " + (nodeInput != null ? nodeInput : "World");
}

// Concise factory for a standard leaf node (rerunOnResume defaults to false).
static final FunctionNode<String, String> helloNode =
    FunctionNodes.of(
        "hello_node", String.class, String.class, NodesAndWorkflows::myFunctionNode);

// Explicit builder when setting options such as rerunOnResume, schemas, or NodeConfig.
static final FunctionNode<String, String> successNode =
    FunctionNodes.builder(String.class, String.class)
        .name("hello")
        .rerunOnResume(true)
        .body(NodesAndWorkflows::myFunctionNode)
        .build();
```

The `rerunOnResume` option controls how the node behaves when a workflow resumes after a human-in-the-loop pause:

- **`true` (re-entry):** The node body runs again from the start on resume. Set this option on any orchestrator node that calls `ctx.runNode()`. Already completed child nodes replay their checkpointed outputs instead of executing again.
- **`false` (handoff, the `FunctionNode` default):** The resuming user answer becomes the node's output directly without re-running the body.

### Workflows

In an ADK dynamic workflow, you use a dynamic node as the primary orchestrator for nodes. A dynamic node manages running child nodes and the execution logic (order and paths) for those nodes.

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

The orchestrator is an async function that awaits `ctx.runNode()` for each child step. Wrap it as a node with `rerunOnResume: true` and use it as the graph's only edge:

```typescript
const myFormattingNode = node(
  (_ctx: NodeContext, nodeInput: string) => `>> ${nodeInput.trim()} <<`,
  { name: 'my_formatting_node' },
);

const myWorkflow = node(
  async (ctx: NodeContext, nodeInput: unknown) => {
    const greeted = await ctx.runNode(helloNode, nodeInput);
    const again = await ctx.runNode(successNode, greeted.output);
    const formatted = await ctx.runNode(myFormattingNode, again.output);
    return formatted.output;
  },
  { name: 'my_workflow', rerunOnResume: true },
);

export const rootAgent = new Workflow({
  name: 'root_agent',
  edges: [['START', myWorkflow]],
});
```

`workflow.NewDynamicNode` creates an orchestrator whose body calls `workflow.RunNode` for each child step. `workflowagent.New` with `workflow.Chain(workflow.Start, myWorkflow)` is the equivalent of `Workflow(edges=[("START", my_workflow)])`:

```go
// orchestratorWorkflow is a dynamic node that schedules two children in
// sequence via workflow.RunNode, equivalent to:
//
//  @node(rerun_on_resume=True)
//  async def my_workflow(ctx):
//      result = await ctx.run_node(my_function_node, node_input="Hello")
//      result_formatted = await ctx.run_node(my_formatting_node, node_input=result)
//      return result_formatted
var orchestratorWorkflow = workflow.NewDynamicNode[string, string]("my_workflow",
    func(ctx agent.Context, _ string, _ func(*session.Event) error) (string, error) {
        result, err := workflow.RunNode[string](ctx, myFunctionNode, "Hello")
        if err != nil {
            return "", err
        }
        return workflow.RunNode[string](ctx, myFormattingNode, result)
    },
    workflow.NodeConfig{},
)
```

Define a dynamic orchestrator with `node<I, O>(..., rerunOnResume = true)` and call `context.runNode()` for each child step. Connect `Start` to the orchestrator inside `workflow("root_agent")`:

````kotlin
val myFormattingNode =
node(name = "my_formatting_node") { _, nodeInput ->
">> ${nodeInput.trim()} <<"
}

val myWorkflow =
node(name = "my_workflow", rerunOnResume = true) { context, _ ->
val result = context.runNode(myFunctionNode, nodeInput = "Hello") as String
val resultFormatted = context.runNode(myFormattingNode, nodeInput = result) as String
resultFormatted
}

val rootAgent =
workflow("root_agent") {
Start then myWorkflow
}

Build the orchestrator with `FunctionNodes.builder(...)` and
`rerunOnResume(true)`, calling `ctx.runNode(...)` for each child step.
Connect `Start.INSTANCE` to the orchestrator with `Workflow.builder()`:

```java
static final FunctionNode<String, String> myFormattingNode =
    FunctionNodes.of(
        "my_formatting_node",
        String.class,
        String.class,
        (ctx, nodeInput) -> ">> " + nodeInput.trim() + " <<");

static final FunctionNode<String, String> myWorkflow =
    FunctionNodes.builder(String.class, String.class)
        .name("my_workflow")
        .rerunOnResume(true)
        .body(
            (ctx, nodeInput) -> {
              Object greeting = ctx.runNode(helloNode, nodeInput).blockingGet();
              return (String) ctx.runNode(myFormattingNode, greeting).blockingGet();
            })
        .build();

public static Workflow create() {
  return Workflow.builder()
      .name("root_agent")
      .edges(new Edge(Start.INSTANCE, myWorkflow))
      .build();
}
````

## Data handling

When using dynamic workflows with ADK, passing data is simpler than [graph-based workflows](/graphs/) because running a child node returns that node's output directly to the caller — eliminating the need to manually read and write session state keys for data transfer.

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

You can also pass specific data schemas using a defined class and configure input and output schemas, similar to graph-based workflow nodes:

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

The `ctx.runNode()` function returns the child's result directly, so there are no session-state keys to read and write to move a value one step downstream. This function accepts any node-like value, including an `LlmAgent`, without wrapping it in `node()` first:

```typescript
import { LlmAgent, node, NodeContext, Workflow } from '@google/adk';

const draftAgent = new LlmAgent({
  name: 'draft_agent',
  model: 'gemini-flash-latest',
  instruction: 'Write a short draft for the user request.',
});

const formatFunctionNode = node(
  (_ctx: NodeContext, rawDraft: string) =>
    rawDraft
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => `| ${line}`)
      .join('\n'),
  { name: 'format_function_node' },
);

const editorialWorkflow = node(
  async (ctx: NodeContext, userRequest: string) => {
    const rawDraft = await ctx.runNode(draftAgent, userRequest);

    const formattedText = await ctx.runNode(
      formatFunctionNode,
      rawDraft.output,
    );

    return formattedText.output;
  },
  { name: 'editorial_workflow', rerunOnResume: true },
);

export const rootAgent = new Workflow({
  name: 'root_agent',
  edges: [['START', editorialWorkflow]],
});
```

Schemas work the same way as in a graph. Attach them to the nodes you run, as shown in the [sequence route](#sequence-route) section.

In Go, `workflow.NewAgentNode` wraps an `agent.Agent` so it can be invoked via `workflow.RunNode` inside a dynamic orchestrator. The output of each `RunNode` call is returned as a typed value — no session state reads are required:

```go
// newDataHandlingWorkflow demonstrates how to pass data between a dynamic
// orchestrator and an LlmAgent-backed node. workflow.NewAgentNode wraps an
// agent.Agent so it can be invoked via workflow.RunNode.
//
// In Python this mirrors:
//
//  city_report_agent = Agent(name="city_report_agent", ...)
//  @node
//  async def city_workflow(ctx: Context):
//      city_time = await ctx.run_node(city_time_function, "Paris")
//      report_text = await ctx.run_node(city_report_agent, city_time)
//      return report_text
func newDataHandlingWorkflow(ctx context.Context) (agent.Agent, error) {
    model, err := gemini.NewModel(ctx, "gemini-flash-latest", &genai.ClientConfig{})
    if err != nil {
        return nil, fmt.Errorf("gemini.NewModel: %w", err)
    }

    // cityTimeNode is a FunctionNode that returns a formatted city-time string.
    cityTimeNode := workflow.NewFunctionNode("city_time_function",
        func(_ agent.Context, city string) (string, error) {
            return fmt.Sprintf("10:10 AM in %s", city), nil
        },
        workflow.NodeConfig{},
    )

    // cityReportAgent is an LlmAgent that receives the city-time string and
    // produces a human-friendly report.
    cityReportAgent, err := llmagent.New(llmagent.Config{
        Name:        "city_report_agent",
        Model:       model,
        Description: "Reports city time information.",
        Instruction: "Output the data provided by the previous node in a friendly sentence.",
    })
    if err != nil {
        return nil, fmt.Errorf("llmagent.New (cityReport): %w", err)
    }

    // workflow.NewAgentNode wraps cityReportAgent so it can be called from
    // inside a dynamic node via workflow.RunNode.
    cityReportNode, err := workflow.NewAgentNode(cityReportAgent, workflow.NodeConfig{})
    if err != nil {
        return nil, fmt.Errorf("workflow.NewAgentNode: %w", err)
    }

    cityWorkflow := workflow.NewDynamicNode[string, string]("city_workflow",
        func(ctx agent.Context, _ string, _ func(*session.Event) error) (string, error) {
            cityTime, err := workflow.RunNode[string](ctx, cityTimeNode, "Paris")
            if err != nil {
                return "", err
            }
            return workflow.RunNode[string](ctx, cityReportNode, cityTime)
        },
        workflow.NodeConfig{},
    )

    return workflowagent.New(workflowagent.Config{
        Name:      "data_handling_workflow",
        SubAgents: []agent.Agent{cityReportAgent},
        Edges:     workflow.Chain(workflow.Start, cityWorkflow),
    })
}
```

In Kotlin, `context.runNode()` returns the child node's output directly, so you can pass values between steps without writing to session state. Because `LlmAgent` implements `Node`, you can pass an `LlmAgent` straight to `context.runNode()` without wrapping it:

```kotlin
import com.google.adk.kt.agents.Instruction
import com.google.adk.kt.agents.LlmAgent
import com.google.adk.kt.models.Gemini
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.workflow

val draftAgent =
    LlmAgent(
        name = "draft_agent",
        model = Gemini(name = "gemini-flash-latest"),
        instruction = Instruction("Write a short draft for the user request."),
    )

val formatFunctionNode =
    node<String, String>(name = "format_function_node") { _, rawDraft ->
        rawDraft
            .lines()
            .map { it.trim() }
            .filter { it.isNotEmpty() }
            .joinToString("\n") { "| $it" }
    }

val editorialWorkflow =
    node<String, String>(
        name = "editorial_workflow",
        rerunOnResume = true,
    ) { context, userRequest ->
        // LlmAgent implements Node, so pass it to context.runNode() directly.
        val rawDraft = context.runNode(draftAgent, nodeInput = userRequest) as String

        // Pass the agent's output straight into the next node.
        context.runNode(formatFunctionNode, nodeInput = rawDraft) as String
    }

val rootAgent =
    workflow("root_agent") {
        Start then editorialWorkflow
    }
```

Input and output schemas work the same way as in a graph workflow. Attach them to the nodes and agents you run, as shown in the [sequence route](#sequence-route) section.

In Java, `LlmAgent` implements `Node`, so you can pass an `LlmAgent` directly to `ctx.runNode()` without wrapping it. In single-turn mode `.mode(AgentMode.SINGLE_TURN)`, the agent receives `nodeInput` as its user turn and returns its final text response as the node's output. In ADK Java 2.0.0 and higher, this behavior is the default.

```java
import com.google.adk.agents.AgentMode;
import com.google.adk.agents.LlmAgent;
import com.google.adk.workflow.Edge;
import com.google.adk.workflow.FunctionNode;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Start;
import com.google.adk.workflow.Workflow;
import java.util.Arrays;
import java.util.stream.Collectors;

public final class DataHandling {

  public static Workflow create() {
    // Set SINGLE_TURN so the LlmAgent takes nodeInput as its user turn and emits its reply as output.
    LlmAgent draftAgent =
        LlmAgent.builder()
            .name("draft_agent")
            .model("gemini-flash-latest")
            .mode(AgentMode.SINGLE_TURN)
            .instruction("Write a short draft for the user request.")
            .build();

    FunctionNode<String, String> formatFunctionNode =
        FunctionNodes.of(
            "format_function_node",
            String.class,
            String.class,
            (ctx, rawDraft) ->
                Arrays.stream(rawDraft.split("\n"))
                    .map(String::trim)
                    .filter(line -> !line.isEmpty())
                    .map(line -> "| " + line)
                    .collect(Collectors.joining("\n")));

    FunctionNode<String, String> editorialWorkflow =
        FunctionNodes.builder(String.class, String.class)
            .name("editorial_workflow")
            .rerunOnResume(true)
            .body(
                (ctx, userRequest) -> {
                  // Agent node generates output directly returned by runNode.
                  Object rawDraft = ctx.runNode(draftAgent, userRequest).blockingGet();

                  // Function node formats the text.
                  return (String) ctx.runNode(formatFunctionNode, rawDraft).blockingGet();
                })
            .build();

    return Workflow.builder()
        .name("root_agent")
        .edges(new Edge(Start.INSTANCE, editorialWorkflow))
        .build();
  }

  private DataHandling() {}
}
```

Typed Java records and `Schema` contracts work the same way as in graph-based workflows, as shown in the [sequence route](#sequence-route) section below.

For more information on data handling between workflow nodes, see [Data handling for agent workflows](/graphs/data-handling/).

## Workflow routes

Dynamic workflows in ADK provide more flexibility in terms of routing logic compared to [graph-based workflows](/graphs/), including iterative loops or more complex branching logic. This section describes some of the techniques that you can use for routing.

### Sequence route

You can create sequential task processing with dynamic workflows in ADK, just as you can with graph-based workflows.

The following code snippet shows a dynamic workflow with an agent, a function node, and a second agent:

```python
@node(rerun_on_resume=True) # workflow node
async def city_workflow(ctx: Context):
    city = await ctx.run_node(city_generator_agent)
    city_time = await ctx.run_node(city_time_function, city)
    report_text = await ctx.run_node(city_report_agent, city_time)

    return report_text
```

A sequential route awaits `ctx.runNode()` calls one after another. Each call finishes before the next one starts:

```typescript
import { LlmAgent, node, NodeContext, Workflow } from '@google/adk';
import { z } from 'zod';

const cityTimeSchema = z.object({
  timeInfo: z.string().describe('Time information.'),
  city: z.string().describe('City name.'),
});
type CityTime = z.infer<typeof cityTimeSchema>;

const cityGeneratorAgent = new LlmAgent({
  name: 'city_generator_agent',
  model: 'gemini-flash-latest',
  instruction: 'Return the name of a random city. Return only the name.',
});

/** Simulates returning the current time in a specified city. */
const cityTimeFunction = node(
  (_ctx: NodeContext, city: string): CityTime => ({
    timeInfo: '10:10 AM',
    city: city.trim(),
  }),
  { name: 'city_time_function', outputSchema: cityTimeSchema },
);

const cityReportAgent = node(
  new LlmAgent({
    name: 'city_report_agent',
    model: 'gemini-flash-latest',
    instruction: 'Output the data provided by the previous node as a sentence.',
  }),
  { inputSchema: cityTimeSchema },
);

const cityWorkflow = node(
  async (ctx: NodeContext) => {
    const city = await ctx.runNode(cityGeneratorAgent);
    const cityTime = await ctx.runNode(cityTimeFunction, city.output);
    const reportText = await ctx.runNode(cityReportAgent, cityTime.output);

    return reportText.output;
  },
  { name: 'city_workflow', rerunOnResume: true },
);

export const rootAgent = new Workflow({
  name: 'root_agent',
  edges: [['START', cityWorkflow]],
});
```

Call `workflow.RunNode` sequentially inside a `NewDynamicNode` body — each call awaits the child before the next one starts. The [data handling example above](#data-handling) demonstrates exactly this pattern: `cityWorkflow` calls `workflow.RunNode` for `cityTimeNode` and then `cityReportNode` in order, passing each node's typed output to the next.

Call `context.runNode()` sequentially inside a suspending `node` body. Each call suspends until the child finishes before the next step starts:

````kotlin
import com.google.adk.kt.agents.Instruction
import com.google.adk.kt.agents.LlmAgent
import com.google.adk.kt.models.Gemini
import com.google.adk.kt.types.Schema
import com.google.adk.kt.types.Type
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.workflow

val cityTimeSchema =
Schema(
type = Type.OBJECT,
properties =
mapOf(
"time_info" to Schema(type = Type.STRING, description = "Time information."),
"city" to Schema(type = Type.STRING, description = "City name."),
),
required = listOf("time_info", "city"),
)

val cityGeneratorAgent =
LlmAgent(
name = "city_generator_agent",
model = Gemini(name = "gemini-flash-latest"),
instruction = Instruction("Return the name of a random city. Return only the name."),
)

// Simulate returning the current time in a specified city.
val cityTimeFunction =
node<String, Map>(
name = "city_time_function",
outputSchema = cityTimeSchema,
) { _, city ->
mapOf("time_info" to "10:10 AM", "city" to city.trim())
}

val cityReportAgent =
LlmAgent(
name = "city_report_agent",
model = Gemini(name = "gemini-flash-latest"),
inputSchema = cityTimeSchema,
instruction = Instruction("Output the data provided by the previous node as a sentence."),
)

val cityWorkflow =
node(name = "city_workflow", rerunOnResume = true) { context, _ ->
val city = context.runNode(cityGeneratorAgent) as String
val cityTime = context.runNode(cityTimeFunction, nodeInput = city)
val reportText = context.runNode(cityReportAgent, nodeInput = cityTime) as String

```text
    reportText
}
````

val rootAgent = workflow("root_agent") { Start then cityWorkflow }

Call `ctx.runNode(...).blockingGet()` sequentially inside a `FunctionNode` orchestrator. Attach `Schema` contracts to nodes with `outputSchema(...)` and `inputSchema(...)` to validate structured data passed between steps:

```java
import com.google.adk.agents.AgentMode;
import com.google.adk.agents.LlmAgent;
import com.google.adk.workflow.Edge;
import com.google.adk.workflow.FunctionNode;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Start;
import com.google.adk.workflow.Workflow;
import com.google.genai.types.Schema;
import java.util.List;
import java.util.Map;

public final class SequenceRoute {

  public record CityTime(String timeInfo, String city) {}

  public static Workflow create() {
    Schema cityTimeSchema =
        Schema.builder()
            .type("OBJECT")
            .properties(
                Map.of(
                    "timeInfo",
                    Schema.builder().type("STRING").description("Time information.").build(),
                    "city",
                    Schema.builder().type("STRING").description("City name.").build()))
            .required(List.of("timeInfo", "city"))
            .build();

    LlmAgent cityGeneratorAgent =
        LlmAgent.builder()
            .name("city_generator_agent")
            .model("gemini-flash-latest")
            .mode(AgentMode.SINGLE_TURN)
            .instruction("Return the name of a random city. Return only the name.")
            .build();

    // Simulates returning the current time in a specified city.
    FunctionNode<String, CityTime> cityTimeFunction =
        FunctionNodes.builder(String.class, CityTime.class)
            .name("city_time_function")
            .outputSchema(cityTimeSchema)
            .body((ctx, city) -> new CityTime("10:10 AM", city.trim()))
            .build();

    LlmAgent cityReportAgent =
        LlmAgent.builder()
            .name("city_report_agent")
            .model("gemini-flash-latest")
            .mode(AgentMode.SINGLE_TURN)
            .inputSchema(cityTimeSchema)
            .instruction("Output the data provided by the previous node as a sentence.")
            .build();

    FunctionNode<Void, String> cityWorkflow =
        FunctionNodes.builder(Void.class, String.class)
            .name("city_workflow")
            .rerunOnResume(true)
            .body(
                (ctx, unused) -> {
                  Object city = ctx.runNode(cityGeneratorAgent).blockingGet();
                  Object cityTime = ctx.runNode(cityTimeFunction, city).blockingGet();
                  return (String) ctx.runNode(cityReportAgent, cityTime).blockingGet();
                })
            .build();

    return Workflow.builder()
        .name("root_agent")
        .edges(new Edge(Start.INSTANCE, cityWorkflow))
        .build();
  }

  private SequenceRoute() {}
}
```

### Loop route

For workflows where you want to use an iterative loop for a task, dynamic workflows offer much more flexibility to define the routing logic you need.

The following code example shows how to use dynamic workflows to construct a workflow loop for generating, reviewing, and updating code:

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

Dynamic workflows can help keep workflow logic simple by defining an iteration as an ordinary loop rather than a back-edge in a graph. Values are held in local variables, and state is written only where an agent's instruction template needs to read it back. Unlike a graph cycle, the loop is bounded by its loop condition:

```typescript
import { LlmAgent, node, NodeContext, Workflow } from '@google/adk';

/** Safety bound on the refine loop. */
const MAX_FIX_ROUNDS = 3;

const coderAgent = new LlmAgent({
  name: 'generator_agent',
  model: 'gemini-flash-latest',
  instruction: 'Write TypeScript code for the user request. Output code only.',
});

/** Simulates a compile / lint pass. Empty findings means "clean". */
const compileLintCheck = node(
  (_ctx: NodeContext, code: string) => {
    const findings: string[] = [];
    if (!/\/\*\*/.test(code)) {
      findings.push('every function needs a JSDoc comment');
    }
    if (!/\)\s*:\s*\w/.test(code)) {
      findings.push('add return type annotations');
    }
    return { findings: findings.join('; ') };
  },
  { name: 'lint_reviewer' },
);

const fixerAgent = new LlmAgent({
  name: 'fixer_agent',
  model: 'gemini-flash-latest',
  instruction: `Refactor current code {code}.
      Based on compile & lint review: {findings}
      Output code only.`,
});

const codeWorkflow = node(
  async (ctx: NodeContext, userRequest: string) => {
    let code = (await ctx.runNode(coderAgent, userRequest)).output as string;
    let checkResp = (await ctx.runNode(compileLintCheck, code)).output as {
      findings: string;
    };

    for (let round = 0; checkResp.findings && round < MAX_FIX_ROUNDS; round++) {
      ctx.state.set('code', code);
      ctx.state.set('findings', checkResp.findings);

      code = (
        await ctx.runNode(fixerAgent, { code, findings: checkResp.findings })
      ).output as string;
      checkResp = (await ctx.runNode(compileLintCheck, code)).output as {
        findings: string;
      };
    }

    return code;
  },
  { name: 'code_workflow', rerunOnResume: true },
);

export const rootAgent = new Workflow({
  name: 'root_agent',
  edges: [['START', codeWorkflow]],
});
```

In Go, the loop is a plain `for` loop inside the dynamic node body. The lint check node returns an empty string when there are no findings, which signals the loop to exit:

```go
// newLoopWorkflow demonstrates an iterative loop inside a dynamic node.
// The orchestrator body uses a plain Go for loop to keep calling the
// lintCheckNode until there are no findings — equivalent to Python's:
//
//  @node
//  async def code_workflow(ctx: Context, user_request: str):
//      code = await ctx.run_node(coder_agent, user_request)
//      check_resp = await ctx.run_node(compile_lint_check, code)
//      while check_resp.findings:
//          code = await ctx.run_node(fixer_agent, ...)
//          check_resp = await ctx.run_node(compile_lint_check, code)
//      return code
func newLoopWorkflow(ctx context.Context) (agent.Agent, error) {
    model, err := gemini.NewModel(ctx, "gemini-flash-latest", &genai.ClientConfig{})
    if err != nil {
        return nil, fmt.Errorf("gemini.NewModel: %w", err)
    }

    coderAgent, err := llmagent.New(llmagent.Config{
        Name:        "generator_agent",
        Model:       model,
        Description: "Writes Go code for the user request.",
        Instruction: "Write Go code for the user request. Output only the code.",
        OutputKey:   "generated_code",
    })
    if err != nil {
        return nil, fmt.Errorf("llmagent.New (coder): %w", err)
    }

    coderNode, err := workflow.NewAgentNode(coderAgent, workflow.NodeConfig{})
    if err != nil {
        return nil, fmt.Errorf("workflow.NewAgentNode (coder): %w", err)
    }

    // lintCheckNode simulates a lint/compile check. It returns an empty
    // string when there are no findings, signalling the loop to exit.
    lintCheckNode := workflow.NewFunctionNode("lint_reviewer",
        func(_ agent.Context, code string) (string, error) {
            // Simulate a lint check: return findings or empty string when clean.
            if len(code) < 50 {
                return "Code is too short; add error handling.", nil
            }
            return "", nil // no findings — loop exits
        },
        workflow.NodeConfig{},
    )

    fixerAgent, err := llmagent.New(llmagent.Config{
        Name:        "fixer_agent",
        Model:       model,
        Description: "Refactors code based on lint findings.",
        Instruction: "Refactor the provided code to address the review findings. Output only the improved code.",
    })
    if err != nil {
        return nil, fmt.Errorf("llmagent.New (fixer): %w", err)
    }

    fixerNode, err := workflow.NewAgentNode(fixerAgent, workflow.NodeConfig{})
    if err != nil {
        return nil, fmt.Errorf("workflow.NewAgentNode (fixer): %w", err)
    }

    codeWorkflow := workflow.NewDynamicNode[string, string]("code_workflow",
        func(ctx agent.Context, userRequest string, _ func(*session.Event) error) (string, error) {
            code, err := workflow.RunNode[string](ctx, coderNode, userRequest)
            if err != nil {
                return "", err
            }

            findings, err := workflow.RunNode[string](ctx, lintCheckNode, code)
            if err != nil {
                return "", err
            }

            // Loop until the lint check reports no findings.
            for findings != "" {
                code, err = workflow.RunNode[string](ctx, fixerNode, code)
                if err != nil {
                    return "", err
                }
                findings, err = workflow.RunNode[string](ctx, lintCheckNode, code)
                if err != nil {
                    return "", err
                }
            }
            return code, nil
        },
        workflow.NodeConfig{},
    )

    return workflowagent.New(workflowagent.Config{
        Name:      "code_pipeline",
        SubAgents: []agent.Agent{coderAgent, fixerAgent},
        Edges:     workflow.Chain(workflow.Start, codeWorkflow),
    })
}
```

In Kotlin, use an ordinary `while` loop inside the dynamic node body. Hold intermediate values in local variables, and emit an `Event` with a `stateDelta` whenever a downstream agent's instruction template reads values from session state (`{code}`, `{findings}`):

````kotlin
import com.google.adk.kt.agents.Instruction
import com.google.adk.kt.agents.LlmAgent
import com.google.adk.kt.events.Event
import com.google.adk.kt.events.EventActions
import com.google.adk.kt.models.Gemini
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.workflow

private const val MAX_FIX_ROUNDS = 3

val coderAgent =
LlmAgent(
name = "generator_agent",
model = Gemini(name = "gemini-flash-latest"),
instruction = Instruction("Write Kotlin code for the user request. Output code only."),
)

// Simulate a compile and lint pass. Empty findings means the code is clean.
val compileLintCheck =
node<String, Map>(name = "lint_reviewer") { _, code ->
val findings =
buildList {
if (!code.contains("/\*\*")) {
add("every function needs a KDoc comment")
}
if (code.length < 50) {
add("add error handling")
}
}
mapOf("findings" to findings.joinToString("; "))
}

val fixerAgent =
LlmAgent(
name = "fixer_agent",
model = Gemini(name = "gemini-flash-latest"),
instruction =
Instruction(
"""
Refactor current code {code}.
Based on compile & lint review: {findings}
Output code only.
""".trimIndent(),
),
)

val codeWorkflow =
node(name = "code_workflow", rerunOnResume = true) { context, userRequest ->
var code = context.runNode(coderAgent, nodeInput = userRequest) as String
var checkResp = context.runNode(compileLintCheck, nodeInput = code) as Map<\*, \*>
var findings = checkResp["findings"] as? String ?: ""

```text
    var round = 0
    while (findings.isNotEmpty() && round < MAX_FIX_ROUNDS) {
        // Emit a state delta event so fixerAgent's instruction template can read
        // {code} and {findings} from session state.
        emit(
            Event(
                actions =
                    EventActions(
                        stateDelta = mutableMapOf("code" to code, "findings" to findings),
                    ),
            ),
        )
        code =
            context.runNode(
                fixerAgent,
                nodeInput = mapOf("code" to code, "findings" to findings),
            ) as String
        checkResp = context.runNode(compileLintCheck, nodeInput = code) as Map<*, *>
        findings = checkResp["findings"] as? String ?: ""
        round++
    }

    code
}
````

val rootAgent = workflow("root_agent") { Start then codeWorkflow }

In Java, write an ordinary `for` or `while` loop inside the dynamic orchestrator body. Store values in local variables, and write to `ctx.state()` when a child `LlmAgent` instruction template needs to read them (`{code}`, `{findings}`):

```java
import com.google.adk.agents.AgentMode;
import com.google.adk.agents.LlmAgent;
import com.google.adk.workflow.Edge;
import com.google.adk.workflow.FunctionNode;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Start;
import com.google.adk.workflow.Workflow;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public final class LoopRoute {

  /** Safety bound on the refinement loop. */
  private static final int MAX_FIX_ROUNDS = 3;

  public static Workflow create() {
    LlmAgent coderAgent =
        LlmAgent.builder()
            .name("generator_agent")
            .model("gemini-flash-latest")
            .mode(AgentMode.SINGLE_TURN)
            .instruction("Write Java code for the user request. Output code only.")
            .build();

    // Simulates a compile / lint pass. Empty string means no findings.
    FunctionNode<String, String> compileLintCheck =
        FunctionNodes.of(
            "lint_reviewer",
            String.class,
            String.class,
            (ctx, code) -> {
              List<String> findings = new ArrayList<>();
              if (!code.contains("/**")) {
                findings.add("every public method needs a Javadoc comment");
              }
              if (code.length() < 50) {
                findings.add("add error handling");
              }
              return String.join("; ", findings);
            });

    LlmAgent fixerAgent =
        LlmAgent.builder()
            .name("fixer_agent")
            .model("gemini-flash-latest")
            .mode(AgentMode.SINGLE_TURN)
            .instruction(
                """
                Refactor current code {code}.
                Based on compile & lint review: {findings}
                Output code only.""")
            .build();

    FunctionNode<String, String> codeWorkflow =
        FunctionNodes.builder(String.class, String.class)
            .name("code_workflow")
            .rerunOnResume(true)
            .body(
                (ctx, userRequest) -> {
                  String code = (String) ctx.runNode(coderAgent, userRequest).blockingGet();
                  String findings = (String) ctx.runNode(compileLintCheck, code).blockingGet();

                  for (int round = 0; !findings.isEmpty() && round < MAX_FIX_ROUNDS; round++) {
                    ctx.state().put("code", code);
                    ctx.state().put("findings", findings);

                    code =
                        (String)
                            ctx.runNode(
                                    fixerAgent, Map.of("code", code, "findings", findings))
                                .blockingGet();
                    findings = (String) ctx.runNode(compileLintCheck, code).blockingGet();
                  }

                  return code;
                })
            .build();

    return Workflow.builder()
        .name("root_agent")
        .edges(new Edge(Start.INSTANCE, codeWorkflow))
        .build();
  }

  private LoopRoute() {}
}
```

### Parallel execution routes

Dynamic workflows in ADK can support parallel execution.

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

Tip: Resuming parallel nodes

The workflow framework ensures that if a dynamic workflow is resumed, only failed or interrupted worker nodes are re-executed, including parallel worker nodes.

The `ctx.runNode()` method returns a promise, so starting every child before awaiting any of them runs the children concurrently, and `Promise.all` collects the results. Run IDs are assigned in call order, so start the children in a synchronous loop to keep the IDs deterministic across a resume:

```typescript
import { node, NodeContext, Workflow } from '@google/adk';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The worker run once per list item. */
const realNode = node(
  async (_ctx: NodeContext, item: string) => {
    await sleep(200);
    return { item, length: item.length };
  },
  { name: 'analyze_item' },
);

const parallelSupervisor = node(
  async (ctx: NodeContext, nodeInput: string) => {
    const items = nodeInput
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    const tasks = items.map((item) => ctx.runNode(realNode, item));
    const results = await Promise.all(tasks);

    return results.map((result) => result.output);
  },
  { name: 'parallel_supervisor', rerunOnResume: true },
);

const summarize = node(
  (_ctx: NodeContext, results: Array<{ item: string; length: number }>) =>
    results.map((r) => `${r.item}: ${r.length} chars`).join('\n'),
  { name: 'summarize' },
);

export const rootAgent = new Workflow({
  name: 'root_agent',
  edges: [['START', parallelSupervisor, summarize]],
});
```

Tip: prefer the built-in parallel worker

To run one node over each item in a list, use `node(worker, {parallelWorker: true, maxParallelWorkers: 4})`. This option performs the fan-out and bounds concurrency, which defaults to 8. Use the manual approach shown above when you need custom scheduling or partial-failure handling. On resume, only failed or interrupted workers re-execute in both cases.

In Go, `workflow.NewParallelWorker` wraps a child node and runs it concurrently for each element of a list input, collecting results into a single output slice. The `maxConcurrency` parameter caps how many concurrent activations may run simultaneously; `0` means unlimited:

```go
// newParallelWorkflow demonstrates parallel execution using
// workflow.NewParallelWorker. The worker node runs a wrapped child node
// concurrently for each element in a list input, collecting results.
//
// This is the Go equivalent of using asyncio.gather in Python:
//
//  @node(rerun_on_resume=True)
//  async def parallel_supervisor(ctx, node_input, real_node):
//      tasks = [ctx.run_node(real_node, item) for item in node_input]
//      results = await asyncio.gather(*tasks)
//      return results
func newParallelWorkflow() (agent.Agent, error) {
    // workerNode processes a single item. NewParallelWorker will call it
    // once per element of the list input, concurrently.
    workerNode := workflow.NewFunctionNode("worker",
        func(_ agent.Context, item string) (string, error) {
            return fmt.Sprintf("processed: %s", item), nil
        },
        workflow.NodeConfig{},
    )

    // NewParallelWorker wraps workerNode so it runs concurrently for each
    // element of a []string input. maxConcurrency=0 means unlimited.
    parallelWorker, err := workflow.NewParallelWorker(
        "parallel_supervisor",
        workerNode,
        0, // maxConcurrency: 0 = unlimited
        workflow.NodeConfig{},
    )
    if err != nil {
        return nil, fmt.Errorf("workflow.NewParallelWorker: %w", err)
    }

    return workflowagent.New(workflowagent.Config{
        Name:        "parallel_workflow",
        Description: "Runs a worker node in parallel for each item in the input list.",
        Edges:       workflow.Chain(workflow.Start, parallelWorker),
    })
}
```

To retry failed items, set `RetryConfig` in the `NodeConfig` of the `ParallelWorker`, not the wrapped node. The `NewParallelWorker` function returns an error if the wrapped node has its own `RetryConfig`.

Tip: Resuming parallel nodes

The workflow framework ensures that if a dynamic workflow is resumed, only failed or interrupted worker nodes are re-executed, including parallel worker nodes managed by `NewParallelWorker`.

In Kotlin, launch concurrent `context.runNode()` calls inside a `coroutineScope` with `async` and collect their results with `awaitAll()`. Supply an explicit `runId` (containing at least one non-digit character) for each concurrent child so checkpoint IDs do not depend on coroutine scheduling order, and set `useSubBranch = true` to isolate each worker's events:

```kotlin
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.workflow
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope

// Processes a single item.
val workerNode =
    node<String, String>(name = "worker_node") { _, item ->
        "done $item"
    }

// Runs workerNode concurrently for each item in the input list.
val parallelSupervisor =
    node<List<String>, List<String>>(
        name = "parallel_supervisor",
        rerunOnResume = true,
    ) { context, items ->
        coroutineScope {
            items
                .mapIndexed { index, item ->
                    // Concurrent runNode() calls need explicit run IDs (each containing
                    // at least one non-digit) for deterministic checkpointing, and
                    // useSubBranch = true isolates each worker's events.
                    val runId = "item_${index + 1}"
                    async {
                        context.runNode(
                            workerNode,
                            nodeInput = item,
                            runId = runId,
                            useSubBranch = true,
                        ) as String
                    }
                }
                .awaitAll()
        }
    }

val rootAgent =
    workflow("root_agent") {
        Start then parallelSupervisor
    }
```

Tip: Prefer `parallelNode` for list fan-out

To run one node over every element of a list input, use `parallelNode(workerNode, maxParallelWorkers = 4)` (or the block form `parallelNode<I, O>(name = ..., maxParallelWorkers = 4) { ... }`). `parallelNode` handles fan-out, sub-branch isolation, and optional concurrency limits automatically. Use manual `coroutineScope` + `async` when you need custom scheduling or per-item error handling. On resume, only failed or interrupted worker nodes re-execute in both cases.

Because `ctx.runNode()` returns an RxJava `Maybe<Object>`, you can run children concurrently with `Flowable.concatMapEager` and `Schedulers.io()` while preserving input order. Pass `RunNodeConfig` with `useSubBranch(true)` to isolate each child's events onto its own sub-branch, and provide an explicit `runId(...)` so concurrent children keep deterministic IDs across resumes:

```java
import com.fasterxml.jackson.core.type.TypeReference;
import com.google.adk.workflow.Edge;
import com.google.adk.workflow.FunctionNode;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.RunNodeConfig;
import com.google.adk.workflow.Start;
import com.google.adk.workflow.Workflow;
import io.reactivex.rxjava3.core.Flowable;
import io.reactivex.rxjava3.schedulers.Schedulers;
import java.util.List;

public final class ParallelRoute {

  public static Workflow create() {
    // Processes a single item.
    FunctionNode<String, String> workerNode =
        FunctionNodes.of("worker_node", String.class, String.class, (ctx, item) -> "done " + item);

    // Runs workerNode in parallel for each item in the input list.
    FunctionNode<List<String>, List<String>> parallelSupervisor =
        FunctionNodes.builder(
                new TypeReference<List<String>>() {}, new TypeReference<List<String>>() {})
            .name("parallel_supervisor")
            .rerunOnResume(true)
            .body(
                (ctx, items) ->
                    Flowable.range(0, items.size())
                        .concatMapEager(
                            i ->
                                ctx.runNode(
                                        workerNode,
                                        items.get(i),
                                        RunNodeConfig.builder()
                                            .useSubBranch(true)
                                            .runId("item-" + i)
                                            .build())
                                    .subscribeOn(Schedulers.io())
                                    .toFlowable())
                        .map(Object::toString)
                        .toList()
                        .blockingGet())
            .build();

    return Workflow.builder()
        .name("root_agent")
        .edges(new Edge(Start.INSTANCE, parallelSupervisor))
        .build();
  }

  private ParallelRoute() {}
}
```

Tip: prefer the built-in parallel worker

To run one node over every element of a list input, use `ParallelWorkers.parallelNode(workerNode, 4)` (or `ParallelWorkers.parallelNode(workerNode)` for unbounded concurrency). It handles fan-out, sub-branches, and deterministic run IDs automatically. On resume, only failed or interrupted workers re-execute in both approaches.

## Human input

Dynamic workflows in ADK can also include human input or human in the loop (HITL) steps.

You build human input into workflows by yielding a ***RequestInput*** from a node, which pauses the workflow and waits for user input. The following code example shows how to build a human input node and include it in a workflow:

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

Important: Parent nodes with `ctx.run_node`

Parent nodes in dynamic workflows that call `ctx.run_node` must set `rerun_on_resume=True` to handle interruptions properly.

The leaf node returns a `RequestInput` to pause the workflow, and keeps the default `rerunOnResume: false` so the reply becomes its output. The orchestrator that calls it must set `rerunOnResume: true`:

```typescript
import { node, NodeContext, RequestInput, Workflow } from '@google/adk';

/**
 * Pauses the workflow and waits for user input.
 *
 * `rerunOnResume: false` (the default, spelled out here because it is the
 * point) is what makes this a one-liner: the reply is handed to the node as
 * its output instead of the body running a second time to collect it.
 */
const getUserApproval = node(
  () => new RequestInput({ message: 'Please approve this request (Yes/No)' }),
  { name: 'get_user_approval', rerunOnResume: false },
);

/** The orchestrator calling the interactive step. */
const handleProcess = node(
  async (ctx: NodeContext, nodeInput: unknown) => {
    const approval = await ctx.runNode(getUserApproval, nodeInput);

    if (approval.interruptIds.length > 0) {
      return undefined;
    }

    const userResponse = String(approval.output ?? '')
      .trim()
      .toLowerCase();

    if (userResponse === 'yes') {
      return 'Approved';
    }
    return 'Denied';
  },
  { name: 'handle_process', rerunOnResume: true },
);

export const rootAgent = new Workflow({
  name: 'root_agent',
  edges: [['START', handleProcess]],
});
```

Important: check `interruptIds` before deciding

The `ctx.runNode()` method does **not** throw an error when a child node interrupts. It returns normally, with the `interruptIds` property of the result populated and the `output` property still `undefined`. Check `interruptIds` before you use the result. An orchestrator that skips this check treats the missing output as an answer and continues with a value the user never supplied.

In Go, use `workflow.NewEmittingFunctionNode` with `workflow.ResumeOrRequestInput` to implement the re-entry HITL pattern. On the first pass `ResumeOrRequestInput` emits a `session.RequestInput` event and returns `ErrNodeInterrupted`, pausing the workflow. After the human replies, the node is re-run from the top (`RerunOnResume: &true`) and `ResumeOrRequestInput` returns the human's reply directly:

```go
// newHITLWorkflow demonstrates the re-entry HITL pattern using
// workflow.ResumeOrRequestInput. On the first pass the node emits a
// RequestInput event and returns ErrNodeInterrupted (pausing the workflow).
// After the human replies, the same node is re-run from the top
// (RerunOnResume=&true) and ResumeOrRequestInput returns the human's reply.
//
// In Python this is equivalent to:
//
//  @node(rerun_on_resume=True)
//  async def get_user_approval(ctx, node_input):
//      yield RequestInput(message="Please approve this request (Yes/No)")
//
//  @node(rerun_on_resume=True)
//  async def handle_process(ctx, node_input):
//      user_response = await ctx.run_node(get_user_approval)
//      if user_response.lower() == "yes":
//          return "Approved"
//      return "Denied"
func newHITLWorkflow() (agent.Agent, error) {
    rerun := true

    // approvalNode pauses on the first pass to ask the user for a Yes/No
    // approval, then resolves their decision on resume.
    // workflow.ResumeOrRequestInput handles both phases.
    approvalNode := workflow.NewEmittingFunctionNode[any, any]("get_user_approval",
        func(nc agent.Context, _ any, emit func(*session.Event) error) (any, error) {
            // ResumeOrRequestInput: on first pass, emits the prompt and
            // returns ErrNodeInterrupted. On re-run after the human replies,
            // it returns the reply payload directly.
            reply, err := workflow.ResumeOrRequestInput(nc, emit, session.RequestInput{
                InterruptID: "user_approval",
                Message:     "Please approve this request (Yes/No)",
            })
            if err != nil {
                return nil, err
            }

            response, _ := reply.(string)
            if response == "" {
                response = "No"
            }
            if response == "yes" || response == "Yes" {
                return "Approved", nil
            }
            return "Denied", nil
        },
        workflow.NodeConfig{RerunOnResume: &rerun},
    )

    return workflowagent.New(workflowagent.Config{
        Name:        "hitl_workflow",
        Description: "Pauses for user approval before completing a task.",
        Edges:       workflow.Chain(workflow.Start, approvalNode),
    })
}
```

Call `requestInput()` inside a leaf node to pause the workflow and wait for user input. With `rerunOnResume = false` (the default), the user's answer becomes the leaf node's output directly. The parent orchestrator sets `rerunOnResume = true` so it re-runs on resume and receives the user's reply from `context.runNode()`:

```kotlin
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.requestInput
import com.google.adk.kt.workflow.workflow

// Pauses the workflow and waits for user input. With rerunOnResume = false
// (the default), the user's answer becomes this node's output directly.
val getUserApproval =
    node<Any?, String>(name = "get_user_approval", rerunOnResume = false) { _, _ ->
        requestInput(message = "Please approve this request (Yes/No)")
    }

// The orchestrator calling the interactive step.
val handleProcess =
    node<Any?, String>(name = "handle_process", rerunOnResume = true) { context, _ ->
        val userResponse = (context.runNode(getUserApproval) as? String).orEmpty().trim()

        if (userResponse.equals("yes", ignoreCase = true)) {
            "Approved"
        } else {
            "Denied"
        }
    }

val rootAgent =
    workflow("root_agent") {
        Start then handleProcess
    }
```

Important: Do not catch `Throwable` around `context.runNode()`

Parent nodes calling `context.runNode()` must set `rerunOnResume = true`. When a child node pauses for input, `context.runNode()` throws an internal `Throwable` (not an `Exception`) so the workflow engine pauses the parent and replays the child's output on resume. Do not wrap `context.runNode()` or `requestInput()` in `runCatching` or `catch (t: Throwable)`.

In Java, call `FunctionNodes.requestInput(...)` from a leaf `FunctionNode` to pause the workflow and wait for user input. Leave `rerunOnResume(false)` (the default) on the leaf node so the user's reply becomes its output on resume, and set `rerunOnResume(true)` on the orchestrator that calls it:

```java
import com.google.adk.workflow.Edge;
import com.google.adk.workflow.FunctionNode;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Start;
import com.google.adk.workflow.Workflow;

public final class HumanInput {

  public static Workflow create() {
    // Pauses the workflow and waits for user input. Because rerunOnResume is false
    // (the default), the user's reply becomes this node's output directly on resume.
    FunctionNode<Object, String> getUserApproval =
        FunctionNodes.builder(Object.class, String.class)
            .name("get_user_approval")
            .rerunOnResume(false)
            .body(
                (ctx, nodeInput) ->
                    FunctionNodes.requestInput(
                        "user_approval", "Please approve this request (Yes/No)"))
            .build();

    // The orchestrator calling the interactive step must set rerunOnResume(true).
    FunctionNode<Object, String> handleProcess =
        FunctionNodes.builder(Object.class, String.class)
            .name("handle_process")
            .rerunOnResume(true)
            .body(
                (ctx, nodeInput) -> {
                  Object response = ctx.runNode(getUserApproval).blockingGet();
                  if ("yes".equalsIgnoreCase(String.valueOf(response).trim())) {
                    return "Approved";
                  }
                  return "Denied";
                })
            .build();

    return Workflow.builder()
        .name("root_agent")
        .edges(new Edge(Start.INSTANCE, handleProcess))
        .build();
  }

  private HumanInput() {}
}
```

Important: Parent nodes with `ctx.runNode`

Parent nodes in dynamic workflows that call `ctx.runNode` must set `rerunOnResume(true)` to handle interruptions properly. When a child pauses for input, `ctx.runNode()` signals an internal `Error` so the parent pauses as well. Don't catch `Throwable` or add an Rx error handler, such as `onErrorReturnItem`, around `ctx.runNode()`: either stops the pause, and the parent continues without the answer.

## Advanced features

Dynamic workflows offer some advanced features designed to handle more complex development scenarios. These capabilities allow for finer control over execution and better integration with existing technical infrastructure.

### Execution IDs

The ADK framework generates a deterministic identifier (ID) for child node executions based on the parent ID and a counter. ADK workflows use deterministic IDs for each scheduled node to identify previous results. These IDs are generated based on the order of dynamic node schedules, and are used for checkpointing and to re-run tasks in the correct order in the case of a resumed or re-run workflow.

#### Custom execution IDs

In some rare cases, you may need to have stable identifiers, such as when processing a reorderable list. In general, you should avoid this due to the impacts to workflow task retries and process resumes. Specifically, these IDs are used to check node states and skip execution if a node was already run. If you provide custom IDs, make sure they are deterministic for workflow re-runs and logically remain the same for the input.

Warning: Custom execution IDs

Avoid creating custom execution IDs. Since execution IDs are used to determine the execution order of nodes, custom execution IDs can cause problems when the system attempts to re-run those nodes in your workflow.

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

By default, auto-generated run IDs are sequential integers starting from `"1"` (represented as strings). Custom `run_id` values must contain at least one non-numeric character to avoid collisions with these auto-generated IDs.

Pass a `runId` as a trailing option to `ctx.runNode()`. The ID must contain at least one non-numeric character so it does not collide with the auto-generated sequential IDs:

```typescript
import { node, NodeContext, Workflow } from '@google/adk';

interface Order {
  orderId: string;
  cartItems: string[];
}

/** Stands in for loading orders from a database. */
async function getOrders(): Promise<Order[]> {
  return [
    { orderId: 'a91', cartItems: ['keyboard', 'mouse'] },
    { orderId: 'b02', cartItems: ['monitor'] },
    { orderId: 'c73', cartItems: ['dock', 'cable', 'hub'] },
  ];
}

const processOrder = node(
  (_ctx: NodeContext, order: Order) =>
    `order ${order.orderId}: ${order.cartItems.length} item(s) shipped`,
  { name: 'process_order' },
);

const processAllOrders = node(
  async (ctx: NodeContext) => {
    const orders = await getOrders();

    const processTasks = orders.map((order) =>
      ctx.runNode(processOrder, order, { runId: `order-${order.orderId}` }),
    );

    const results = await Promise.all(processTasks);
    return results.map((result) => result.output).join('\n');
  },
  { name: 'process_all_orders', rerunOnResume: true },
);

export const rootAgent = new Workflow({
  name: 'root_agent',
  edges: [['START', processAllOrders]],
});
```

In Go, pass `workflow.WithRunID("order-x")` as a trailing option to `workflow.RunNode`. The ID must contain at least one non-numeric character to avoid collision with the auto-generated sequential counter IDs:

```go
// newCustomIDWorkflow demonstrates supplying stable custom run IDs via
// workflow.WithRunID — equivalent to Python's:
//
//  task = ctx.run_node(process_order, order, run_id=f"order-{order.order_id}")
//
// Custom run IDs must contain at least one non-numeric character to avoid
// collision with auto-generated sequential integer IDs.
func newCustomIDWorkflow() (agent.Agent, error) {
    processOrderNode := workflow.NewFunctionNode("process_order",
        func(_ agent.Context, orderID string) (string, error) {
            return fmt.Sprintf("processed order %s", orderID), nil
        },
        workflow.NodeConfig{},
    )

    orders := []string{"ord-001", "ord-002", "ord-003"}

    processAllOrders := workflow.NewDynamicNode[any, []string]("process_all_orders",
        func(ctx agent.Context, _ any, _ func(*session.Event) error) ([]string, error) {
            results := make([]string, 0, len(orders))
            for _, orderID := range orders {
                // WithRunID supplies a stable, deterministic identifier for
                // each child invocation. IDs must contain at least one
                // non-numeric character to avoid collision with the
                // auto-generated sequential counter IDs.
                result, err := workflow.RunNode[string](
                    ctx,
                    processOrderNode,
                    orderID,
                    workflow.WithRunID(fmt.Sprintf("order-%s", orderID)),
                )
                if err != nil {
                    return nil, fmt.Errorf("process order %s: %w", orderID, err)
                }
                results = append(results, result)
            }
            return results, nil
        },
        workflow.NodeConfig{},
    )

    return workflowagent.New(workflowagent.Config{
        Name:        "custom_id_workflow",
        Description: "Processes orders with stable per-order execution IDs.",
        Edges:       workflow.Chain(workflow.Start, processAllOrders),
    })
}
```

Pass a `runId` argument to `context.runNode()`. The ID must contain at least one non-digit character and must not contain `'/'`, `'@'`, or `'.'`, so it cannot collide with auto-generated sequential IDs or corrupt node paths:

````kotlin
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.workflow
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope

// Stands in for loading orders from your own data source.
suspend fun getOrders(): List<Map> =
listOf(
mapOf("order_id" to "a91", "cart_items" to listOf("keyboard", "mouse")),
mapOf("order_id" to "b02", "cart_items" to listOf("monitor")),
mapOf("order_id" to "c73", "cart_items" to listOf("dock", "cable", "hub")),
)

// Processes a single order.
val processOrder =
node<Map, String>(name = "process_order") { _, order ->
"processed ${order["order_id"]}"
}

val processAllOrders =
node<Any?, List>(name = "process_all_orders", rerunOnResume = true) { context, _ ->
val orders = getOrders()

```text
    coroutineScope {
        orders
            .map { order ->
                val orderId = order["order_id"] as String
                // Pass runId to supply a stable custom identifier. Custom run IDs
                // must contain at least one non-digit character (and no '/', '@',
                // or '.') to avoid colliding with auto-generated numeric IDs.
                async {
                    context.runNode(
                        processOrder,
                        nodeInput = order,
                        runId = "order-$orderId",
                    ) as String
                }
            }
            .awaitAll()
    }
}
````

val rootAgent = workflow("root_agent") { Start then processAllOrders }

In Java, pass a `RunNodeConfig` with `.runId(...)` as the third argument to `ctx.runNode()`. The custom `runId` must contain at least one non-digit character (to avoid colliding with auto-generated sequential IDs) and must not contain `/`, `@`, or `.`:

```java
import com.fasterxml.jackson.core.type.TypeReference;
import com.google.adk.workflow.Edge;
import com.google.adk.workflow.FunctionNode;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.RunNodeConfig;
import com.google.adk.workflow.Start;
import com.google.adk.workflow.Workflow;
import io.reactivex.rxjava3.core.Flowable;
import io.reactivex.rxjava3.schedulers.Schedulers;
import java.util.List;

public final class CustomRunIds {

  public record Product(String sku, int quantity) {}

  public record Order(String orderId, List<Product> cartItems) {}

  /** Stands in for fetching orders from your own data source. */
  private static List<Order> getOrders() {
    return List.of(
        new Order("a91", List.of(new Product("keyboard", 1), new Product("mouse", 1))),
        new Order("b02", List.of(new Product("monitor", 1))),
        new Order("c73", List.of(new Product("dock", 1), new Product("cable", 2))));
  }

  public static Workflow create() {
    // Processes a single order.
    FunctionNode<Order, String> processOrder =
        FunctionNodes.of(
            "process_order",
            Order.class,
            String.class,
            (ctx, order) -> "processed " + order.orderId());

    FunctionNode<Void, List<String>> processAllOrders =
        FunctionNodes.builder(Void.class, new TypeReference<List<String>>() {})
            .name("process_all_orders")
            .rerunOnResume(true)
            .body(
                (ctx, unused) -> {
                  List<Order> orders = getOrders();
                  return Flowable.fromIterable(orders)
                      .concatMapEager(
                          order ->
                              // Supply a custom runId via RunNodeConfig.
                              // Custom runIds must contain at least one non-digit character
                              // and must not contain '/', '@', or '.'.
                              ctx.runNode(
                                      processOrder,
                                      order,
                                      RunNodeConfig.builder()
                                          .runId("order-" + order.orderId())
                                          .build())
                                  .subscribeOn(Schedulers.io())
                                  .toFlowable())
                      .map(Object::toString)
                      .toList()
                      .blockingGet();
                })
            .build();

    return Workflow.builder()
        .name("root_agent")
        .edges(new Edge(Start.INSTANCE, processAllOrders))
        .build();
  }

  private CustomRunIds() {}
}
```
