# Use classifier models with ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v2.13.0</span><span class="lst-go">Go v2.7.0</span><span class="lst-java">Java v1.15.0</span><span class="lst-kotlin">Kotlin v1.6.0</span><span class="lst-preview">Experimental</span>
</div>

Classifier models in Agent Development Kit (ADK)
let you ask an AI model typed questions about an input and receive
structured probability distributions instead of free-form text. Use
`LlmClassifier` to wrap any AI model that supports JSON structured output,
constraining its responses to the labels, boolean probabilities, or score levels
that you define. You can also connect a classifier directly to a graph workflow
with a classifier node to route execution based on the returned label or
probability threshold.

Using classifier models helps you structure agent decision logic for common
tasks:

-   **Triage incoming requests:** Classify a support ticket into predefined team
    labels and route it straight to the matching specialist agent.
-   **Gate risky tool calls:** Evaluate a structured tool payload with a true or
    false question before executing sensitive actions, using a probability
    threshold to decide when to flag the call or ask for confirmation.
-   **Prioritize work at scale:** Rate an input across ordered urgency or
    severity levels to compute a numeric score for downstream logic.

!!! warning "Do not use classifiers as sole safeguard"

    Adversarial input can influence classifier models' answers. 
    Do not rely on classifier models as your sole safeguard to
    prevent execution of destructive or security-sensitive actions.
    For more details, see [Limitations](#limitations).

!!! example "Experimental"

    The classifier models feature is an experimental release. It may have
    [limitations](#limitations) and is not recommended for production use.

## Get started

The following examples create an `LlmClassifier` backed by a non-classifier model and
ask a single `Choice` question about a support ticket. The keys in the questions
map are names that you choose, and the response uses the same keys to return
each answer.

=== "Python"

    ```python
    import asyncio
    from google.adk.labs.classifiers import Choice, LlmClassifier

    async def main():
        classifier = LlmClassifier(model="gemini-flash-latest")

        response = await classifier.classify(
            input="I was charged twice for my subscription this month.",
            questions={
                "team": Choice(
                    instructions="Which team should handle this support ticket?",
                    criteria={
                        "billing": "Invoices, refunds, or subscription charges",
                        "technical": "Bugs, errors, outages, or API problems",
                    },
                ),
            },
        )

        answer = response.answers["team"]
        print(answer.choice)         # "billing"
        print(answer.probabilities)  # for example, {"billing": 0.97, "technical": 0.03}

    asyncio.run(main())
    ```

=== "Go"

    ```go
    package main

    import (
    	"context"
    	"fmt"
    	"log"

    	"google.golang.org/adk/v2/exp/classifier"
    	"google.golang.org/adk/v2/model/gemini"
    	"google.golang.org/genai"
    )

    func main() {
    	ctx := context.Background()

    	llm, err := gemini.NewModel(ctx, "gemini-flash-latest", &genai.ClientConfig{})
    	if err != nil {
    		log.Fatalf("create model: %v", err)
    	}

    	c, err := classifier.NewLLM(classifier.LLMConfig{Model: llm})
    	if err != nil {
    		log.Fatalf("create classifier: %v", err)
    	}

    	resp, err := c.Classify(
    		ctx,
    		"I was charged twice for my subscription this month.",
    		map[string]classifier.Question{
    			"team": classifier.Choice{
    				Instructions: "Which team should handle this support ticket?",
    				Criteria: map[string]any{
    					"billing":   "Invoices, refunds, or subscription charges",
    					"technical": "Bugs, errors, outages, or API problems",
    				},
    			},
    		},
    	)
    	if err != nil {
    		log.Fatalf("classify: %v", err)
    	}

    	answer := resp.Answers["team"].(classifier.ChoiceAnswer)
    	fmt.Println(answer.Choice)        // billing
    	fmt.Println(answer.Probabilities) // for example, map[billing:0.97 technical:0.03]
    }
    ```

=== "Java"

    ```java
    import com.google.adk.classifiers.Answer;
    import com.google.adk.classifiers.ClassifierRequest;
    import com.google.adk.classifiers.ClassifierResponse;
    import com.google.adk.classifiers.LlmClassifier;
    import com.google.adk.classifiers.Question;
    import java.util.Map;

    LlmClassifier classifier =
        LlmClassifier.builder().model("gemini-flash-latest").build();

    Question.Choice teamQuestion =
        Question.Choice.builder()
            .instructions("Which team should handle this support ticket?")
            .criterion("billing", "Invoices, refunds, or subscription charges")
            .criterion("technical", "Bugs, errors, outages, or API problems")
            .build();

    ClassifierRequest request =
        new ClassifierRequest(
            "I was charged twice for my subscription this month.",
            Map.of("team", teamQuestion));

    ClassifierResponse response = classifier.classify(request).blockingGet();
    Answer.ChoiceAnswer answer = (Answer.ChoiceAnswer) response.answers().get("team");
    System.out.println(answer.choice());        // billing
    System.out.println(answer.probabilities()); // for example, {billing=0.97, technical=0.03}
    ```

=== "Kotlin"

    ```kotlin
    @file:OptIn(ExperimentalClassifierApi::class)

    import com.google.adk.kt.annotations.ExperimentalClassifierApi
    import com.google.adk.kt.classifiers.Choice
    import com.google.adk.kt.classifiers.ChoiceAnswer
    import com.google.adk.kt.classifiers.ClassifierRequest
    import com.google.adk.kt.classifiers.LlmClassifier
    import com.google.adk.kt.models.Gemini

    suspend fun classifyTicket() {
      val classifier = LlmClassifier(model = Gemini(name = "gemini-flash-latest"))

      val response =
        classifier.classify(
          ClassifierRequest(
            text = "I was charged twice for my subscription this month.",
            questions =
              mapOf(
                "team" to
                  Choice(
                    instructions = "Which team should handle this support ticket?",
                    criteria =
                      mapOf(
                        "billing" to "Invoices, refunds, or subscription charges",
                        "technical" to "Bugs, errors, outages, or API problems",
                      ),
                  ),
              ),
          )
        )

      val answer = response.answers["team"] as ChoiceAnswer
      println(answer.choice)        // billing
      println(answer.probabilities) // for example, {billing=0.97, technical=0.03}
    }
    ```

## Ask typed questions

Each call to `classify` sends your input and all questions in a single
non-streaming request, using a generated JSON response schema to constrain the
model to the labels or levels you define. You can pass plain text, JSON objects
or arrays, or model content objects, including images when the underlying model
supports them.

The following table summarizes the three question types and how `LlmClassifier`
computes each answer:

| Question type | Answer type | How `LlmClassifier` computes the answer |
| :--- | :--- | :--- |
| `Choice` | `ChoiceAnswer` | Clamps negative values to `0`, normalizes probabilities to sum to `1`, and sets the chosen label to the one with the largest probability. Requires at least two labels. |
| `Binary` | `BinaryAnswer` | Returns the model's probability of `true` directly and validates that it lies in `[0, 1]`. |
| `Score` | `ScoreAnswer` | Clamps negative values to `0`, normalizes level probabilities to sum to `1`, and computes the expected score as the probability-weighted sum of levels starting at `0`. Requires at least two levels. |

If the model returns malformed output, omits a question or option, or runs out
of output tokens, `LlmClassifier` fails rather than guessing a label. Some
dedicated decision models can return a refusal answer for an individual declined
question while still answering the remaining questions in the same call.

### Choose question types and batch calls

Consider these implementation choices when designing classification requests:

-   **Match the question type to your decision:** Use `Choice` when an input
    belongs to one of several mutually exclusive categories, `Binary` when you
    need a yes-or-no check with a tunable cutoff, and `Score` when you need a
    continuous rating across an ordered rubric. Write clear criteria descriptions
    so the model distinguishes adjacent labels clearly.
-   **Ask multiple questions in one call:** Combine independent questions about
    the same input into a single `classify` request so the model processes the
    input once instead of handling separate requests for each question.
-   **Send structured payloads directly:** When classifying tool arguments or
    database records, pass a map, list, or JSON structure directly instead of
    formatting custom prose.

The following examples ask a `Choice`, a `Score`, and a `Binary` question in one
call:

=== "Python"

    ```python
    import asyncio
    from google.adk.labs.classifiers import Binary, Choice, LlmClassifier, Score

    async def main():
        classifier = LlmClassifier(model="gemini-flash-latest")

        response = await classifier.classify(
            input="Production checkout has been returning 500 errors for 20 minutes!",
            questions={
                "team": Choice(
                    criteria={
                        "billing": "Charges and refunds",
                        "technical": "Bugs and outages",
                    },
                ),
                "urgency": Score(
                    instructions="How urgent is this ticket?",
                    criteria=[
                        "Can wait",
                        "Needs an answer today",
                        "Production is down",
                    ],
                ),
                "angry": Binary(instructions="Is the customer angry?"),
            },
        )

        team = response.answers["team"].choice           # "technical"
        urgency = response.answers["urgency"].score      # for example, 1.9
        angry = response.answers["angry"].probability    # for example, 0.85

    asyncio.run(main())
    ```

=== "Go"

    ```go
    resp, err := c.Classify(
    	ctx,
    	"Production checkout has been returning 500 errors for 20 minutes!",
    	map[string]classifier.Question{
    		"team": classifier.Choice{
    			Criteria: map[string]any{
    				"billing":   "Charges and refunds",
    				"technical": "Bugs and outages",
    			},
    		},
    		"urgency": classifier.Score{
    			Instructions: "How urgent is this ticket?",
    			Criteria: []any{
    				"Can wait",
    				"Needs an answer today",
    				"Production is down",
    			},
    		},
    		"angry": classifier.Binary{
    			Instructions: "Is the customer angry?",
    		},
    	},
    )
    if err != nil {
    	log.Fatalf("classify: %v", err)
    }

    team := resp.Answers["team"].(classifier.ChoiceAnswer).Choice
    urgency := resp.Answers["urgency"].(classifier.ScoreAnswer).Score
    angry := resp.Answers["angry"].(classifier.BinaryAnswer).Probability
    fmt.Printf("team=%s urgency=%.2f angry=%.2f\n", team, urgency, angry)
    ```

=== "Java"

    ```java
    import com.google.adk.classifiers.Answer;
    import com.google.adk.classifiers.ClassifierRequest;
    import com.google.adk.classifiers.ClassifierResponse;
    import com.google.adk.classifiers.Question;
    import java.util.Map;

    ClassifierRequest request =
        new ClassifierRequest(
            "Production checkout has been returning 500 errors for 20 minutes!",
            Map.of(
                "team",
                Question.Choice.builder()
                    .criterion("billing", "Charges and refunds")
                    .criterion("technical", "Bugs and outages")
                    .build(),
                "urgency",
                Question.Score.builder()
                    .instructions("How urgent is this ticket?")
                    .criteria(
                        "Can wait",
                        "Needs an answer today",
                        "Production is down")
                    .build(),
                "angry",
                Question.Binary.builder()
                    .instructions("Is the customer angry?")
                    .build()));

    ClassifierResponse response = classifier.classify(request).blockingGet();
    String team = ((Answer.ChoiceAnswer) response.answers().get("team")).choice();
    double urgency = ((Answer.ScoreAnswer) response.answers().get("urgency")).score();
    double angry = ((Answer.BinaryAnswer) response.answers().get("angry")).probability();
    ```

=== "Kotlin"

    ```kotlin
    import com.google.adk.kt.classifiers.Binary
    import com.google.adk.kt.classifiers.BinaryAnswer
    import com.google.adk.kt.classifiers.Choice
    import com.google.adk.kt.classifiers.ChoiceAnswer
    import com.google.adk.kt.classifiers.ClassifierRequest
    import com.google.adk.kt.classifiers.Score
    import com.google.adk.kt.classifiers.ScoreAnswer

    val response =
      classifier.classify(
        ClassifierRequest(
          text = "Production checkout has been returning 500 errors for 20 minutes!",
          questions =
            mapOf(
              "team" to
                Choice(
                  instructions = null,
                  criteria =
                    mapOf(
                      "billing" to "Charges and refunds",
                      "technical" to "Bugs and outages",
                    ),
                ),
              "urgency" to
                Score(
                  instructions = "How urgent is this ticket?",
                  criteria = listOf("Can wait", "Needs an answer today", "Production is down"),
                ),
              "angry" to Binary(instructions = "Is the customer angry?"),
            ),
        )
      )

    val team = (response.answers["team"] as ChoiceAnswer).choice
    val urgency = (response.answers["urgency"] as ScoreAnswer).score
    val angry = (response.answers["angry"] as BinaryAnswer).probability
    ```

## Route workflows with classifier nodes

A classifier node, named `ClassifierNode` in Python, Java, and Kotlin and
`classifier.Node` in Go, lets you branch a [graph workflow](/graphs/routes/)
directly on a classifier's answer. Instead of building an LLM agent that emits a
label and a second function node that converts the label into a route, you place
one classifier node in your graph.

Key behaviors to plan around when adding classifier nodes to a workflow:

-   **Pass-through output:** A classifier node emits its unchanged input as its
    output while attaching the selected route. Downstream agents or functions
    receive the original input data rather than the classification label.
-   **Build-time graph validation:** For a classifier node with a single
    routing question, ADK checks that every outgoing route matches a label in
    the `Choice` question or a boolean `true` or `false` route for a `Binary`
    question. ADK also rejects workflows where a possible answer has no matching
    edge unless you provide a default fallback route or an unconditional edge.
    In Python, custom routing can instead use
    [multiple questions and declared routes](#ask-multiple-questions-in-a-classifier-node).
-   **Binary thresholds and saved answers:** For a `Binary` question, the node
    routes to `true` when the probability is at or above the configured
    threshold, which defaults to `0.5`. Raise the threshold when false positives
    are costly, such as paging an on-call engineer, and lower it when missing a
    positive case is costly, such as flagging content for review. Set an answer
    key to store the full answer map in session state so downstream nodes can
    read the exact probabilities.

The following examples build a two-stage support triage workflow: a `Choice`
node routes tickets to billing, technical, or a default general handler, and
technical tickets pass to a chained `Binary` node with a `0.7` threshold that
saves its answer in session state:

=== "Python"

    ```python
    from google.adk import Agent, Context, Event, Workflow
    from google.adk.labs.classifiers import (
        Binary,
        Choice,
        ClassifierNode,
        LlmClassifier,
    )
    from google.adk.workflow import DEFAULT_ROUTE

    classifier = LlmClassifier(model="gemini-flash-latest")

    triage = ClassifierNode(
        name="triage",
        classifier=classifier,
        question=Choice(
            instructions="Which team should handle this support ticket?",
            criteria={
                "billing": "Invoices, refunds, or subscription charges",
                "technical": "Bugs, errors, outages, or API problems",
                "general": "Product questions and anything else",
            },
        ),
    )

    is_urgent = ClassifierNode(
        name="is_urgent",
        classifier=classifier,
        question=Binary(
            instructions="Does this ticket describe a production outage?",
        ),
        threshold=0.7,
        answer_key="urgency_answer",
    )

    billing_agent = Agent(
        name="billing_agent",
        model="gemini-flash-latest",
        instruction="You are a billing specialist.",
    )
    general_agent = Agent(
        name="general_agent",
        model="gemini-flash-latest",
        instruction="You answer general product questions.",
    )

    def page_oncall(node_input: str, ctx: Context):
        probability = ctx.state["urgency_answer"]["probability"]
        yield Event(message=f"Paged on-call (urgency {probability:.0%}): {node_input}")

    def eng_queue(node_input: str):
        yield Event(message=f"Filed in engineering queue: {node_input}")

    root_agent = Workflow(
        name="support_triage",
        edges=[
            ("START", triage),
            (
                triage,
                {
                    "billing": billing_agent,
                    "technical": is_urgent,
                    DEFAULT_ROUTE: general_agent,
                },
            ),
            (is_urgent, {True: page_oncall, False: eng_queue}),
        ],
    )
    ```

=== "Go"

    In ADK Go, use `workflow.StringRoute` for `Choice` labels,
    `workflow.BoolRoute` for `Binary` answers, and `workflow.Default` for a
    fallback branch. Using `workflow.StringRoute("true")` on a `Binary` node
    fails validation during `workflowagent.New`:

    ```go
    import (
    	"fmt"

    	"google.golang.org/adk/v2/agent"
    	"google.golang.org/adk/v2/agent/llmagent"
    	"google.golang.org/adk/v2/agent/workflowagent"
    	"google.golang.org/adk/v2/exp/classifier"
    	"google.golang.org/adk/v2/workflow"
    )

    triage, err := classifier.NewNode(classifier.NodeConfig{
    	Name:       "triage",
    	Classifier: c,
    	Question: classifier.Choice{
    		Instructions: "Which team should handle this support ticket?",
    		Criteria: map[string]any{
    			"billing":   "Invoices, refunds, or subscription charges",
    			"technical": "Bugs, errors, outages, or API problems",
    			"general":   "Product questions and anything else",
    		},
    	},
    })
    if err != nil {
    	return nil, err
    }

    threshold := 0.7
    isUrgent, err := classifier.NewNode(classifier.NodeConfig{
    	Name:       "is_urgent",
    	Classifier: c,
    	Question: classifier.Binary{
    		Instructions: "Does this ticket describe a production outage?",
    	},
    	Threshold: &threshold,
    	AnswerKey: "urgency_answer",
    })
    if err != nil {
    	return nil, err
    }

    billingAgent, err := llmagent.New(llmagent.Config{
    	Name:        "billing_agent",
    	Model:       llm,
    	Instruction: "You are a billing specialist.",
    })
    if err != nil {
    	return nil, err
    }
    billingNode, err := workflow.NewAgentNode(billingAgent, workflow.NodeConfig{})
    if err != nil {
    	return nil, err
    }

    generalAgent, err := llmagent.New(llmagent.Config{
    	Name:        "general_agent",
    	Model:       llm,
    	Instruction: "You answer general product questions.",
    })
    if err != nil {
    	return nil, err
    }
    generalNode, err := workflow.NewAgentNode(generalAgent, workflow.NodeConfig{})
    if err != nil {
    	return nil, err
    }

    pageOncall := workflow.NewFunctionNode("page_oncall",
    	func(ctx agent.Context, ticket string) (string, error) {
    		val, err := ctx.State().Get("urgency_answer")
    		if err != nil {
    			return "", err
    		}
    		prob := val.(map[string]any)["probability"].(float64)
    		return fmt.Sprintf("Paged on-call (urgency %.0f%%): %s", prob*100, ticket), nil
    	},
    	workflow.NodeConfig{},
    )
    engQueue := workflow.NewFunctionNode("eng_queue",
    	func(_ agent.Context, ticket string) (string, error) {
    		return "Filed in engineering queue: " + ticket, nil
    	},
    	workflow.NodeConfig{},
    )

    edges := workflow.Concat(
    	workflow.Chain(workflow.Start, triage),
    	[]workflow.Edge{
    		{From: triage, To: billingNode, Route: workflow.StringRoute("billing")},
    		{From: triage, To: isUrgent, Route: workflow.StringRoute("technical")},
    		{From: triage, To: generalNode, Route: workflow.Default},
    		{From: isUrgent, To: pageOncall, Route: workflow.BoolRoute(true)},
    		{From: isUrgent, To: engQueue, Route: workflow.BoolRoute(false)},
    	},
    )

    rootAgent, err := workflowagent.New(workflowagent.Config{
    	Name:  "support_triage",
    	Edges: edges,
    })
    ```

=== "Java"

    In ADK Java, wire classifier nodes with `Workflow.builder().edges(...)`. Use
    `r.on("label")` for `Choice` labels, `r.on(true)` and `r.on(false)` for
    `Binary` answers, and `r.otherwise(...)` for a fallback route:

    ```java
    import com.google.adk.agents.LlmAgent;
    import com.google.adk.classifiers.Classifier;
    import com.google.adk.classifiers.ClassifierNode;
    import com.google.adk.classifiers.LlmClassifier;
    import com.google.adk.classifiers.Question;
    import com.google.adk.workflow.FunctionNodes;
    import com.google.adk.workflow.Node;
    import com.google.adk.workflow.Workflow;
    import java.util.Map;

    Classifier classifier = LlmClassifier.builder().model("gemini-flash-latest").build();

    ClassifierNode triage =
        ClassifierNode.builder()
            .name("triage")
            .classifier(classifier)
            .question(
                Question.Choice.builder()
                    .instructions("Which team should handle this support ticket?")
                    .criterion("billing", "Invoices, refunds, or subscription charges")
                    .criterion("technical", "Bugs, errors, outages, or API problems")
                    .criterion("general", "Product questions and anything else")
                    .build())
            .build();

    ClassifierNode isUrgent =
        ClassifierNode.builder()
            .name("is_urgent")
            .classifier(classifier)
            .question(
                Question.Binary.builder()
                    .instructions("Does this ticket describe a production outage?")
                    .build())
            .threshold(0.7)
            .answerKey("urgency_answer")
            .build();

    LlmAgent billingAgent =
        LlmAgent.builder()
            .name("billing_agent")
            .model("gemini-flash-latest")
            .instruction("You are a billing specialist.")
            .build();

    LlmAgent generalAgent =
        LlmAgent.builder()
            .name("general_agent")
            .model("gemini-flash-latest")
            .instruction("You answer general product questions.")
            .build();

    Node pageOncall =
        FunctionNodes.of(
            "page_oncall",
            String.class,
            String.class,
            (ctx, ticket) -> {
              Map<?, ?> answer = (Map<?, ?>) ctx.state().get("urgency_answer");
              double prob = ((Number) answer.get("probability")).doubleValue();
              return String.format("Paged on-call (urgency %.0f%%): %s", prob * 100, ticket);
            });

    Node engQueue =
        FunctionNodes.of(
            "eng_queue",
            String.class,
            String.class,
            (ctx, ticket) -> "Filed in engineering queue: " + ticket);

    Workflow supportTriage =
        Workflow.builder()
            .name("support_triage")
            .edges(g -> {
              g.fromStart()
                  .then(triage)
                  .route(r -> {
                    r.on("billing").then(billingAgent);
                    r.on("technical").then(isUrgent);
                    r.otherwise(generalAgent);
                  });
              g.from(isUrgent)
                  .route(r -> {
                    r.on(true).then(pageOncall);
                    r.on(false).then(engQueue);
                  });
            })
            .build();
    ```

=== "Kotlin"

    In ADK Kotlin, connect classifier nodes inside a `workflow` builder. Use
    string keys for `Choice` labels, boolean keys `on(true)` and `on(false)` for
    `Binary` answers, and `otherwise(...)` for a fallback branch:

    ```kotlin
    @file:OptIn(ExperimentalClassifierApi::class)

    import com.google.adk.kt.agents.Instruction
    import com.google.adk.kt.agents.LlmAgent
    import com.google.adk.kt.annotations.ExperimentalClassifierApi
    import com.google.adk.kt.classifiers.Binary
    import com.google.adk.kt.classifiers.Choice
    import com.google.adk.kt.classifiers.ClassifierNode
    import com.google.adk.kt.classifiers.LlmClassifier
    import com.google.adk.kt.models.Gemini
    import com.google.adk.kt.workflow.Start
    import com.google.adk.kt.workflow.node
    import com.google.adk.kt.workflow.workflow

    val model = Gemini(name = "gemini-flash-latest")
    val classifier = LlmClassifier(model = model)

    val triage =
      ClassifierNode(
        name = "triage",
        classifier = classifier,
        question =
          Choice(
            instructions = "Which team should handle this support ticket?",
            criteria =
              mapOf(
                "billing" to "Invoices, refunds, or subscription charges",
                "technical" to "Bugs, errors, outages, or API problems",
                "general" to "Product questions and anything else",
              ),
          ),
      )

    val isUrgent =
      ClassifierNode(
        name = "is_urgent",
        classifier = classifier,
        question = Binary(instructions = "Does this ticket describe a production outage?"),
        threshold = 0.7,
        answerKey = "urgency_answer",
      )

    val billingAgent =
      LlmAgent(
        name = "billing_agent",
        model = model,
        instruction = Instruction("You are a billing specialist."),
      )

    val generalAgent =
      LlmAgent(
        name = "general_agent",
        model = model,
        instruction = Instruction("You answer general product questions."),
      )

    val pageOncall =
      node<String, String>("page_oncall") { ctx, ticket ->
        val answer = ctx.state["urgency_answer"] as Map<*, *>
        val prob = (answer["probability"] as Number).toDouble()
        "Paged on-call (urgency ${(prob * 100).toInt()}%): $ticket"
      }

    val engQueue =
      node<String, String>("eng_queue") { _, ticket ->
        "Filed in engineering queue: $ticket"
      }

    val supportTriage =
      workflow("support_triage") {
        chain(Start, triage).route {
          "billing" then billingAgent
          "technical" then isUrgent
          otherwise(generalAgent)
        }
        isUrgent.route {
          on(true) then pageOncall
          on(false) then engQueue
        }
      }
    ```

## Configuration options

Option names follow each language's naming convention: `snake_case` in Python,
`PascalCase` in Go, and `camelCase` in Java and Kotlin.

### LLM classifier options

Configure `LlmClassifier` with the following options:

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `model` | Model name or model instance | Required | Model that answers classification questions. Must support JSON structured output schemas. Go and Kotlin require a constructed model instance; Python and Java also accept a registered model name. |
| `generate_content_config` | `GenerateContentConfig` or null | `None` / `null` | Additional generation parameters such as temperature, output token limits, or thinking settings. Must not set system instructions or response schemas. In Go, also do not set tools, tool config, or a non-JSON response MIME type. |

### Classifier node options

Configure a classifier node with the following options, in addition to standard
base workflow node options such as description, retry policy, timeout, and
schemas:

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `name` | String | Required | Unique identifier for the node within the workflow graph. |
| `classifier` | Classifier instance | Required | Any classifier implementation that answers the node's question. |
| `question` | `Choice` or `Binary` | Required unless Python `questions` is set | Single question whose answer selects the outgoing route. A single `Score` question cannot select a route. |
| `threshold` | Number in `[0, 1]` | `0.5` | Probability cutoff at or above which a `Binary` question routes to `true`. Setting this option on a `Choice` question fails validation. |
| `answer_key` | String or null | `None` / `null` | Session state key under which the node stores the full serialized answer map. When omitted, the node does not modify session state. |

#### Ask multiple questions in a classifier node

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v2.17.0</span>
</div>

Set `questions` instead of `question` to classify the input against multiple
named questions in a single classifier call. For example, you can classify a
support ticket's department and urgency together, route by department, and
read the urgency probability from session state in a downstream node.

```python
from google.adk import Event, Workflow
from google.adk.labs.classifiers import Binary, Choice, ClassifierNode, LlmClassifier

classifier = LlmClassifier(model="gemini-flash-latest")
questions = {
    "department": Choice(
        instructions="Which team should handle this ticket?",
        criteria={"billing": "Payment questions", "technical": "Product bugs"},
    ),
    "urgent": Binary(instructions="Does this ticket describe an outage?"),
}

triage = ClassifierNode(
    name="triage",
    classifier=classifier,
    questions=questions,
    route_question="department",
    answer_key="ticket_answers",
)

def billing(node_input: str):
    yield Event(message=f"Billing: {node_input}")

def technical(node_input: str):
    yield Event(message=f"Technical: {node_input}")

root_agent = Workflow(
    name="ticket_workflow",
    edges=[("START", triage), (triage, {"billing": billing, "technical": technical})],
)
```

The workflow routes the original input to the chosen department. The full
serialized answers are available under `ticket_answers` in session state;
for example, `ctx.state["ticket_answers"]["urgent"]["probability"]` gives the
urgency probability when the classifier returns a binary answer.

| Option | Description |
| :--- | :--- |
| `questions` | A non-empty mapping of names to questions, or a sync or async callable that receives read-only node context and returns that mapping. Set exactly one of `question` and `questions`. |
| `route_question` | The name of a `Choice` or `Binary` question that selects the route. A `Score` question may be included in the batch but cannot select a route directly. |
| `route_fn` | A sync or async callable accepting a classifier response and read-only node context, returning one route, a list of routes, or `None` for a default or unrouted edge. Set at most one of `route_question` and `route_fn`. |
| `routes` | For `route_fn` or a `route_question` with a callable `questions` provider, optionally declare the set of possible routes. With named outgoing edges, you must declare routes or provide a default or unrouted edge so graph validation can account for every route. A declared set constrains the routes emitted at runtime. |

When using a binary `route_question`, `threshold` applies just as it does to a
single binary question. If you omit both `route_question` and `route_fn`, the
node emits no route; use an unrouted edge for the next node and `answer_key` to
save the answers by question name. The pass-through output is unchanged.

## Advanced applications

This section provides details for advanced uses of classifier models, including
swapping classifiers, structuring inputs, and tuning generation output.

### Swap classifier implementations

Since `LlmClassifier` implements the shared classifier interface, named
`BaseClassifier` in Python and `Classifier` in Go, Java, and Kotlin, you can
start with any LLM you already have configured and later swap to a dedicated
decision model or your own custom classifier implementation without changing
downstream code or workflow nodes. Dedicated decision models return
classification answers without generating free-form text; built-in dedicated
decision model implementations vary by language SDK, or you can implement the
shared classifier interface directly. For example, the
[Gemini Decisions API classifier](/agents/models/classifiers/gemini-decisions/)
and the
[TypeSafe Jev classifier model](/agents/models/classifiers/typesafe-jev/)
are dedicated decision models available for use with ADK agents.

### Classify structured inputs and tune generation settings

Use structured JSON inputs to classify tool calls, records, or multi-turn
histories. Since classifiers are stateless, include earlier conversation turns
in the input, for example as a list of `{"role": ..., "text": ...}` objects,
when a judgment depends on prior messages.

When classifying many questions at once, pass a generation configuration to
raise output token limits or adjust sampling parameters such as temperature. On
thinking models, thinking tokens count toward the output token limit, so
lowering the thinking budget also helps prevent truncated answers. Do not set
system instructions or response schemas in the generation config, because
`LlmClassifier` builds them from your questions and rejects configs that specify
them.

=== "Python"

    ```python
    import asyncio
    from google.adk.labs.classifiers import Binary, LlmClassifier
    from google.genai import types

    async def main():
        classifier = LlmClassifier(
            model="gemini-flash-latest",
            generate_content_config=types.GenerateContentConfig(
                temperature=0.0,
                max_output_tokens=256,
            ),
        )

        response = await classifier.classify(
            input={"tool": "run_sql", "args": {"query": "DELETE FROM customers"}},
            questions={
                "risky": Binary(
                    instructions="Would this tool call delete or modify data?",
                ),
            },
        )

    asyncio.run(main())
    ```

=== "Go"

    ```go
    temp := float32(0.0)
    c, err := classifier.NewLLM(classifier.LLMConfig{
    	Model: llm,
    	GenerateContentConfig: &genai.GenerateContentConfig{
    		Temperature:     &temp,
    		MaxOutputTokens: 256,
    	},
    })
    if err != nil {
    	log.Fatalf("create classifier: %v", err)
    }

    resp, err := c.Classify(
    	ctx,
    	map[string]any{
    		"tool": "run_sql",
    		"args": map[string]any{"query": "DELETE FROM customers"},
    	},
    	map[string]classifier.Question{
    		"risky": classifier.Binary{
    			Instructions: "Would this tool call delete or modify data?",
    		},
    	},
    )
    ```

=== "Java"

    ```java
    import com.google.adk.classifiers.ClassifierContent;
    import com.google.adk.classifiers.ClassifierRequest;
    import com.google.adk.classifiers.LlmClassifier;
    import com.google.adk.classifiers.Question;
    import com.google.genai.types.GenerateContentConfig;
    import java.util.Map;

    LlmClassifier classifier =
        LlmClassifier.builder()
            .model("gemini-flash-latest")
            .generateContentConfig(
                GenerateContentConfig.builder()
                    .temperature(0.0f)
                    .maxOutputTokens(256)
                    .build())
            .build();

    ClassifierContent payload =
        ClassifierContent.parse(
            "{\"tool\":\"run_sql\",\"args\":{\"query\":\"DELETE FROM customers\"}}");

    ClassifierRequest request =
        new ClassifierRequest(
            payload,
            Map.of(
                "risky",
                Question.Binary.builder()
                    .instructions("Would this tool call delete or modify data?")
                    .build()));

    var response = classifier.classify(request).blockingGet();
    ```

=== "Kotlin"

    ```kotlin
    import com.google.adk.kt.classifiers.Binary
    import com.google.adk.kt.classifiers.ClassifierContent
    import com.google.adk.kt.classifiers.ClassifierRequest
    import com.google.adk.kt.classifiers.LlmClassifier
    import com.google.adk.kt.models.Gemini
    import com.google.adk.kt.types.GenerateContentConfig

    val classifier =
      LlmClassifier(
        model = Gemini(name = "gemini-flash-latest"),
        generateContentConfig =
          GenerateContentConfig(
            temperature = 0.0f,
            maxOutputTokens = 256,
          ),
      )

    val payload =
      ClassifierContent.parse(
        """{"tool":"run_sql","args":{"query":"DELETE FROM customers"}}"""
      )

    val response =
      classifier.classify(
        ClassifierRequest(
          input = payload,
          questions =
            mapOf(
              "risky" to Binary(instructions = "Would this tool call delete or modify data?"),
            ),
        )
      )
    ```

## Limitations

-   **Stated probabilities:** The `LlmClassifier` class reports probabilities
    generated by the language model rather than calibrated frequencies or token
    log-probabilities, which can be overconfident. Validate your thresholds
    against an evaluation dataset before relying on them.
-   **Full model turn per call:** Each `LlmClassifier` call makes a full model
    request, including generated prompt instructions and response schemas, so
    its latency and token usage are comparable to other non-streaming calls to
    the same model. Dedicated decision models can answer classification
    questions without generating free-form text.
-   **Prompt injection risk:** Although `LlmClassifier` instructs the model to
    treat the input strictly as data, adversarial input can still influence the
    model's answer. Do not use a classifier as the sole safeguard for
    destructive or security-sensitive actions.
-   **Structured JSON output required:** Underlying models that do not support
    JSON response schemas fail or produce output that `LlmClassifier` rejects.
-   **Discrete routes:** A single routing question must be a `Choice` or
    `Binary` question. To route on a numeric scale, use a `Choice` with labeled
    ranges, or call `classify` directly inside a custom function node. In
    Python, you can also include a `Score` in `questions` and use
    `route_fn` to convert its answer into a discrete route.
-   **Experimental API stability:** Classifier APIs are experimental and may
    change between releases. Check the language tabs in
    [Get started](#get-started) for experimental package paths or opt-in
    annotations.

## Next steps

-   [Gemini Decisions API classifier for ADK](/agents/models/classifiers/gemini-decisions/)
-   [TypeSafe Jev classifier model for ADK](/agents/models/classifiers/typesafe-jev/)
-   [Build graph routes for agent workflows](/graphs/routes/)
-   [AI Models for ADK agents](/agents/models/)
-   [Data handling with workflow nodes and agents](/graphs/data-handling/)
