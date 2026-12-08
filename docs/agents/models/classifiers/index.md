# Use classifier models with ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v2.13.0</span><span class="lst-go">Go v2.7.0</span><span class="lst-java">Java v1.15.0</span><span class="lst-kotlin">Kotlin v1.6.0</span><span class="lst-preview">Experimental</span>
</div>

Classifier models in Agent Development Kit (ADK) let you ask an AI model typed
questions about an input and receive structured probability distributions instead
of free-form text. Use `LlmClassifier` to wrap any AI model that supports JSON
structured output, constraining its responses to the labels, boolean
probabilities, or score levels that you define. You can also connect a
classifier directly to a graph workflow with a classifier node to route
execution based on the returned label or probability threshold.

Using classifier models helps you structure agent decision logic for common
tasks:

-   **Triage incoming requests:** Classify a support ticket into predefined team
    labels and route it straight to the matching specialist agent.
-   **Gate risky tool calls:** Evaluate a structured tool payload with a true or
    false question before executing sensitive actions, using a probability
    threshold to decide when to flag the call or ask for confirmation.
-   **Prioritize work on a scale:** Rate an input across ordered urgency or
    severity levels to compute a numeric score for downstream logic.

!!! example "Experimental"

    The classifier models feature is an experimental release. It may have
    limitations and is not recommended for production use.

## Get started

The following examples create an `LlmClassifier` backed by a Gemini model and
ask a single `Choice` question about a support ticket. The keys in the questions
map are names that you choose, and the response uses the same keys to return
each answer.

Before you run these examples, configure your Gemini credentials as described in
[Google Gemini models for ADK agents](/agents/models/google-gemini/#gemini-model-authentication).

=== "Python"

    In ADK Python, import classifier classes from `google.adk.labs.classifiers`.
    Pass a registered model name or a `BaseLlm` instance to `LlmClassifier`:

    ```python
    from google.adk.labs.classifiers import Choice, LlmClassifier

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
    print(answer.probabilities)  # e.g. {"billing": 0.97, "technical": 0.03}
    ```

=== "Go"

    In ADK Go, import `google.golang.org/adk/v2/exp/classifier` and pass a
    constructed `model.LLM` to `classifier.NewLLM`:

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
    	fmt.Println(answer.Probabilities) // e.g. map[billing:0.97 technical:0.03]
    }
    ```

=== "Java"

    In ADK Java, import classifier types from `com.google.adk.classifiers`.
    Use `LlmClassifier.builder()` with a registered model name or a `BaseLlm`
    instance, and call `classify` with a `ClassifierRequest`:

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
    System.out.println(answer.probabilities()); // e.g. {billing=0.97, technical=0.03}
    ```

=== "Kotlin"

    In ADK Kotlin, opt in to `@ExperimentalClassifierApi` and import classifier
    types from `com.google.adk.kt.classifiers`. Pass a `Model` instance to
    `LlmClassifier`:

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
            input = "I was charged twice for my subscription this month.",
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
      println(answer.probabilities) // e.g. {billing=0.97, technical=0.03}
    }
    ```

## Ask typed questions

When you call `classify`, `LlmClassifier` executes four steps in a single
non-streaming model request:

1.  **Builds the system instruction:** Describes every question, its
    instructions, and its labels or levels, and instructs the model to treat the
    input only as data rather than instructions to follow.
2.  **Constrains the response schema:** Generates a JSON schema requiring a
    number between `0` and `1` for every option in a `Choice` or `Score`
    question and a single `probability` field for each `Binary` question.
3.  **Sends one model request:** Passes your input as the user message. Plain
    text goes as text, JSON objects and arrays serialize to JSON, and model
    content objects keep their parts so multimodal models can classify images or
    other supported media.
4.  **Parses and normalizes answers:** Validates the JSON response and builds
    one typed answer per question.

The following table summarizes the three question types and how `LlmClassifier`
computes each answer:

| Question type | Answer type | How `LlmClassifier` computes the answer |
| :--- | :--- | :--- |
| `Choice` | `ChoiceAnswer` | Clamps negative values to `0`, normalizes probabilities to sum to `1`, and sets the chosen label to the highest probability. Requires at least two labels. |
| `Binary` | `BinaryAnswer` | Returns the model's probability of `true` directly and validates that it lies in `[0, 1]`. |
| `Score` | `ScoreAnswer` | Clamps negative values to `0`, normalizes level probabilities to sum to `1`, and computes the expected score as the probability-weighted sum of levels starting at `0`. Requires at least two levels. |

When a model refuses to answer or returns malformed JSON, missing fields, or
probabilities outside valid bounds, `LlmClassifier` raises or returns an error
instead of guessing an answer. Some dedicated decision models can also return a
refusal answer for an individual declined question while still answering the
remaining questions in the same call.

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
    from google.adk.labs.classifiers import Binary, Choice, LlmClassifier, Score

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
    urgency = response.answers["urgency"].score      # e.g. 1.9
    angry = response.answers["angry"].probability    # e.g. 0.85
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
          input = "Production checkout has been returning 500 errors for 20 minutes!",
          questions =
            mapOf(
              "team" to
                Choice(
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

A classifier node (`ClassifierNode` in Python, Java, and Kotlin;
`classifier.Node` in Go) lets you branch a [graph workflow](/graphs/routes/)
directly on a classifier's answer. Instead of building an LLM agent that emits a
label and a second function node that converts the label into a route, you place
one classifier node in your graph.

Key behaviors to plan around when adding classifier nodes to a workflow:

-   **Pass-through output:** A classifier node emits its unchanged input as its
    output while attaching the selected route. Downstream agents or functions
    receive the original input data rather than the classification label.
-   **Build-time graph validation:** When you build a workflow that includes
    routed edges from a classifier node, ADK checks that every outgoing route
    matches a label in the `Choice` question or a boolean (`true`/`false`) for a
    `Binary` question. ADK also rejects workflows where a possible answer has no
    matching edge unless you provide a default fallback route or an
    unconditional edge.
-   **Binary thresholds and saved answers:** For a `Binary` question, the node
    routes to `true` when the probability is at or above the configured
    threshold (default `0.5`). Raise the threshold when false positives are
    costly (such as paging an on-call engineer), and lower it when missing a
    positive case is costly (such as flagging content for review). Set an answer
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
    		val, _ := ctx.Session().State().Get("urgency_answer")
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

    In ADK Kotlin, connect classifier nodes inside the `workflow` DSL. Use
    string keys for `Choice` labels, boolean keys (`on(true)` and `on(false)`)
    for `Binary` answers, and `otherwise(...)` for a fallback branch:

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

## Advanced applications

### Swap classifier implementations

Because `LlmClassifier` implements the shared classifier interface
(`BaseClassifier` in Python; `Classifier` in Go, Java, and Kotlin), you can
start with any LLM you already have configured and later swap to a dedicated
decision model or your own custom classifier implementation without changing
downstream code or workflow nodes. Dedicated decision models return
classification answers without generating free-form text.

### Classify structured inputs and tune generation settings

Use structured JSON inputs to classify tool calls, records, or multi-turn
histories. Because classifiers are stateless, include earlier conversation turns
in the input (for example, as a list of `{"role": ..., "text": ...}` objects)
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
    from google.adk.labs.classifiers import Binary, LlmClassifier
    from google.genai import types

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

## Configuration options

### `LlmClassifier` options

Configure `LlmClassifier` (`classifier.LLMConfig` in Go) with the following
options:

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `model` (`Model` in Go) | Model name or model instance (model instance required in Go and Kotlin) | Required | The model that answers classification questions. Must support JSON structured output schemas. |
| `generate_content_config` (`GenerateContentConfig` in Go; `generateContentConfig` in Java and Kotlin) | `GenerateContentConfig` or `None`/`null` | `None`/`null` | Additional generation parameters such as temperature, output token limits, or thinking settings. Must not set system instructions or response schemas (in Go, also must not set tools, tool config, or a non-JSON response MIME type). |

### Classifier node options

Configure `ClassifierNode` (`classifier.NodeConfig` in Go) with the following
options, in addition to standard base workflow node options such as description,
retry policy, timeout, and schemas:

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `name` (`Name` in Go) | `string` | Required | Unique identifier for the node within the workflow graph. |
| `classifier` (`Classifier` in Go) | Classifier instance | Required | Any classifier implementation (`BaseClassifier` in Python; `Classifier` in Go, Java, and Kotlin) that answers the node's question. |
| `question` (`Question` in Go) | `Choice` or `Binary` | Required | The single question whose answer selects the outgoing route. `Score` questions are rejected at construction time. |
| `threshold` (`Threshold` in Go) | Number in `[0, 1]` | `0.5` | Probability cutoff at or above which a `Binary` question routes to `true`. Setting this option on a `Choice` question fails validation. |
| `answer_key` (`AnswerKey` in Go; `answerKey` in Java and Kotlin) | `string` or `None`/`null` | `None`/`null` | Session state key under which the node stores the full serialized answer map. When omitted, the node does not modify session state. |

## Limitations

-   **Stated probabilities:** Probabilities returned by `LlmClassifier` are
    values generated by the language model rather than calibrated frequencies or
    token log-probabilities, and they can be overconfident. Validate your
    thresholds against an evaluation dataset before relying on them.
-   **Full model turn per call:** Each `LlmClassifier` call makes a full model
    request, so its latency and token usage match other non-streaming calls to
    the same model. Dedicated decision models can answer classification
    questions without generating free-form text.
-   **Prompt injection risk:** Although `LlmClassifier` instructs the model to
    treat the input strictly as data, adversarial input can still influence the
    model's answer. Do not use a classifier as the sole safeguard for
    destructive or security-sensitive actions.
-   **Structured JSON output required:** Underlying models that do not support
    JSON response schemas fail or produce output that `LlmClassifier` rejects.
-   **Single discrete question per classifier node:** Each classifier node asks
    exactly one `Choice` or `Binary` question. To route on a numeric scale, use
    a `Choice` question with labeled ranges, or call `classify` directly inside
    a custom function node.
-   **Experimental API stability:** Classifier APIs are experimental and may
    change between releases. In ADK Python, instantiating a classifier emits a
    `UserWarning` unless suppressed; in ADK Kotlin, usage requires opting in to
    `@ExperimentalClassifierApi`; in ADK Go, types live under `exp/classifier`;
    and in ADK Java, public types carry `@Experimental`.

## Next steps

-   [Build graph routes for agent workflows](/graphs/routes/)
-   [AI Models for ADK agents](/agents/models/)
-   [Data handling with workflow nodes and agents](/graphs/data-handling/)
