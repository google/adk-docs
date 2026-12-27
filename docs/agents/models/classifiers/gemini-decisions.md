# Use Gemini Decisions API with ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v2.16.0</span><span class="lst-preview">Experimental</span>
</div>

Agent applications built with Agent Development Kit (ADK) often need to make
structured decisions from a fixed set of outcomes, such as routing a support
ticket to the right team, checking a tool call before it modifies data, or
scoring how urgent a customer request is. Instead of prompting a generative
model to produce text for these checks, you can use a dedicated decision model.

The Gemini Decisions API classifier lets your agents evaluate one
or more typed questions about an input in a single request and return calibrated
probabilities without generating output tokens. Since it implements the
`BaseClassifier` interface, you can call it directly, use it with
`ClassifierNode` in a workflow, or run it inside a tool callback and swap
classifiers without changing the surrounding code.

!!! warning "Do not use classifiers as sole safeguard"

    Probabilistic classification is not a reliable security boundary. For
    destructive or security-sensitive operations, pair classifier checks with
    deterministic authorization controls or human confirmation.

!!! example "Experimental"

    The Gemini Decisions API classifier feature is an experimental
    release. It may have limitations, its interface may change between releases,
    and it is not recommended for production use.

## Get started

To use the Gemini Developer API, set your Gemini API key in the environment
before running a classifier:

```bash
export GOOGLE_API_KEY="your-api-key"
```

You do not need to install additional packages beyond `google-adk`. Create an
instance of `GeminiDecisionsClassifier` and pass your input and typed questions
to `classify()`, as shown in the following example:

=== "Python"

    ```python
    import asyncio

    from google.adk.labs.classifiers import Choice
    from google.adk.labs.classifiers import ChoiceAnswer
    from google.adk.labs.classifiers import GeminiDecisionsClassifier
    from google.adk.labs.classifiers import RefusalAnswer


    async def main() -> None:
      classifier = GeminiDecisionsClassifier()

      response = await classifier.classify(
          input='I was charged twice for my subscription this month.',
          questions={
              'team': Choice(
                  instructions='Which team should handle this support ticket?',
                  criteria={
                      'billing': 'Invoices, refunds, or subscription charges',
                      'technical': 'Bugs, errors, outages, or API problems',
                  },
              ),
          },
      )

      answer = response.answers['team']
      if isinstance(answer, RefusalAnswer):
        print('The input was blocked; escalate for human review.')
      elif isinstance(answer, ChoiceAnswer):
        print(f'Choice: {answer.choice}')
        print(f'Probabilities: {answer.probabilities}')
        print(f'Confidence: {answer.confidence}')


    asyncio.run(main())
    ```

The keys in `questions` are names that you choose, and the classifier returns
results in `response.answers` under those same names. For a `Choice` question,
the keys in `criteria` are the labels the model can select. Every question
requires `instructions`, because the Decisions model does not see the question
names.

### Use Vertex AI

Starting with ADK Python v2.17.0, you can also call the Decisions API on
Vertex AI. Set up [Application Default Credentials (ADC)](https://cloud.google.com/docs/authentication/provide-credentials-adc)
for your Google Cloud project, and replace the classifier initialization in
the example above with the following:

=== "Python"

    ```python
    classifier = GeminiDecisionsClassifier(
        vertexai=True,
        project='my-project',
    )
    ```

Replace `my-project` with your Google Cloud project ID. No Gemini API key is
needed for Vertex AI; do not pass `api_key` together with `vertexai=True`.
The default location is `global`.

When `vertexai` is omitted, ADK selects Vertex AI only if
`GOOGLE_GENAI_USE_ENTERPRISE=true` (or the deprecated
`GOOGLE_GENAI_USE_VERTEXAI=true`) is set and no Gemini API key is configured.
An existing API key keeps the classifier on the Gemini Developer API. Set
`vertexai=True` explicitly to select Vertex AI regardless of those environment
variables.

## Design questions and evaluate answers

When you call `classify()`, the classifier sends your input and all questions to
the configured Decisions model in a single request and validates every returned
answer against its question schema. The Decisions API evaluates all questions in
a single request and returns calibrated probability distributions instead of
generated text. Three design decisions determine how reliably the classifier
behaves in your agent application: choosing the right question type, handling
safety refusals and errors, and choosing where to place the classifier in your
architecture.

### Choose the right question type

ADK Python provides three typed question classes in
`google.adk.labs.classifiers`. Pick the type that matches the decision your
application needs to make:

| Question type | Answer type | When to use it | Key answer fields |
| :--- | :--- | :--- | :--- |
| `Choice` | `ChoiceAnswer` | Pick one label from 2 or more mutually exclusive categories. | `choice` (most likely label), `probabilities` (map of every label to its probability), `confidence` |
| `Binary` | `BinaryAnswer` | Estimate the probability that a yes or no statement is true. | `probability` (probability the statement is true, from `0` to `1`), `confidence` |
| `Score` | `ScoreAnswer` | Place the input on an ordered rubric of 2 or more levels starting at `0`. | `score` (probability-weighted expected level), `probabilities` (map of integer level index to probability), `confidence` |

Every non-refusal answer (`ChoiceAnswer`, `BinaryAnswer`, and `ScoreAnswer`) also includes a `confidence` value between `0` and `1` that
represents the probability of the winning outcome: the chosen label for
`Choice`, the most likely level for `Score`, or `max(p, 1 - p)` for `Binary`.
Use `confidence` or `probability` thresholds to decide when to act
automatically and when to fall back or escalate to a human reviewer.

Follow these guidelines when authoring questions:

*   **Provide clear `instructions` on every question:** Unlike other classifiers
    in `google.adk.labs.classifiers` where instructions can be optional,
    `GeminiDecisionsClassifier` requires `instructions` on every question and
    raises a `ValueError` if any question omits them.
*   **Describe each criterion concisely:** For `Choice`, map each label to a
    short description of when it applies, or `None` if the label is
    self-explanatory. For `Binary`, use the optional `criteria` field to define
    what counts as true. For `Score`, pass an ordered list of descriptions, one
    per level starting at `0`.
*   **Pass structured data when helpful:** Both `input` and question
    `instructions` or `criteria` accept plain text or JSON objects and arrays,
    which the classifier serializes as JSON text before sending the request.

### Handle refusals and errors

When input safety filters block a request, the classifier returns a
`RefusalAnswer` for every question instead of raising an exception.
Check for `RefusalAnswer` before reading type-specific fields so your agent can
fail closed or route the request to a fallback path:

=== "Python"

    ```python
    from google.adk.labs.classifiers import ChoiceAnswer
    from google.adk.labs.classifiers import RefusalAnswer

    answer = response.answers['team']
    if isinstance(answer, RefusalAnswer):
      # Input was blocked by safety filters; escalate instead of proceeding.
      route_to_human()
    elif (
        isinstance(answer, ChoiceAnswer)
        and answer.confidence is not None
        and answer.confidence >= 0.8
    ):
      route_to_team(answer.choice)
    else:
      # Low confidence; request manual triage.
      route_to_human()
    ```

For invalid inputs, API failures, or mismatched responses, `classify()` raises
an exception rather than returning an untrusted answer:

*   **Invalid input or configuration:** The classifier raises `ValueError`
    before sending a request if the Gemini Developer API has no API key, Vertex AI
    has no project ID, `questions` is empty, a question omits `instructions`,
    or a multimodal input includes an unsupported part or a media part without
    a MIME type. Vertex AI credential discovery or refresh can also raise
    `google.auth.exceptions.GoogleAuthError`.
*   **API errors:** The classifier raises `RuntimeError` when the Decisions API
    returns an HTTP error other than a blocked-input code. The error message
    includes the HTTP status code and the start of the response body, which
    indicates when a request exceeds an API limit.
*   **Response mismatches:** The classifier raises `ValueError` if the API
    omits an answer, returns the wrong answer type, returns an unknown label,
    or returns out-of-range scores or probabilities.
*   **Transport errors and retries:** The `GeminiDecisionsClassifier` class has no
    built-in retry logic, and `httpx` network or timeout errors propagate
    directly rather than as `RuntimeError`.

### Place classifiers in workflows or callbacks

Use `GeminiDecisionsClassifier` directly when your application code needs a
standalone decision, or pass it to ADK Python components that accept
`BaseClassifier`:

*   **Workflow routing:** Use `ClassifierNode` to branch a graph workflow on a
    `Choice` label or a `Binary` threshold without calling an LLM.
*   **Tool safety gates:** Call the classifier from a `before_tool_callback` to
    block or request user confirmation before risky tool calls execute.

Since both patterns depend on `BaseClassifier`, you can prototype with or fall
back to another classifier such as `LlmClassifier` without rewriting your
routing or callback code.

## Advanced applications

The following patterns show how to batch multiple questions, classify
multimodal content, route graph workflows, gate risky tool calls, and include
conversation context.

### Ask multiple questions in one request

You can combine `Choice`, `Score`, and `Binary` questions in a single
`classify()` call. The classifier sends all questions together in one HTTP
request with the input included once, avoiding separate round trips for each
question:

=== "Python"

    ```python
    from google.adk.labs.classifiers import Binary
    from google.adk.labs.classifiers import Choice
    from google.adk.labs.classifiers import GeminiDecisionsClassifier
    from google.adk.labs.classifiers import Score

    classifier = GeminiDecisionsClassifier()


    async def triage_ticket(ticket_text: str):
      return await classifier.classify(
          input=ticket_text,
          questions={
              'team': Choice(
                  instructions='Which team should handle this ticket?',
                  criteria={
                      'billing': 'Charges and refunds',
                      'technical': 'Bugs and outages',
                  },
              ),
              'urgency': Score(
                  instructions='How urgent is this ticket?',
                  criteria=[
                      'Can wait',
                      'Needs an answer today',
                      'Production is down',
                  ],
              ),
              'angry': Binary(instructions='Is the customer angry?'),
          },
      )
    ```

### Classify images, audio, video, and documents

Pass a `types.Content` object as `input` to classify multimodal content
alongside text. The classifier converts text parts to text blocks and converts
inline data parts created with `types.Part.from_bytes` or file URI parts
created with `types.Part.from_uri` into `image`, `audio`, `video`, or
`document` blocks based on the MIME type prefix. The classifier skips thought
parts automatically.

=== "Python"

    ```python
    from google.adk.labs.classifiers import Binary
    from google.adk.labs.classifiers import GeminiDecisionsClassifier
    from google.genai import types

    classifier = GeminiDecisionsClassifier()


    async def check_return_photo(image_path: str):
      with open(image_path, 'rb') as f:
        image_bytes = f.read()

      return await classifier.classify(
          input=types.Content(
              role='user',
              parts=[
                  types.Part.from_text(
                      text='Customer photo for return request #8821.'
                  ),
                  types.Part.from_bytes(
                      data=image_bytes,
                      mime_type='image/jpeg',
                  ),
              ],
          ),
          questions={
              'damaged': Binary(
                  instructions=(
                      'Does the photo show physical damage to the device? '
                      'Ignore the packaging.'
                  ),
              ),
          },
      )
    ```

Always set `mime_type` to the actual media format. The classifier encodes inline
bytes as base64, and accepts Gemini Files API URIs or public or signed HTTPS
URLs for file URIs.

### Route a graph workflow with `ClassifierNode`

Pass a `GeminiDecisionsClassifier` to `ClassifierNode` to route a graph
workflow based on a `Choice` or `Binary` question. The node passes its input
through unchanged as its output so downstream nodes receive the original data,
optionally saves the full answer to session state under `answer_key`, and raises
`WorkflowDataError` if the classifier returns a `RefusalAnswer`:

=== "Python"

    ```python
    from google.adk import Agent
    from google.adk import Event
    from google.adk import Workflow
    from google.adk.labs.classifiers import Binary
    from google.adk.labs.classifiers import Choice
    from google.adk.labs.classifiers import ClassifierNode
    from google.adk.labs.classifiers import GeminiDecisionsClassifier

    classifier = GeminiDecisionsClassifier()

    triage = ClassifierNode(
        name='triage',
        classifier=classifier,
        question=Choice(
            instructions='Which team should handle this support ticket?',
            criteria={
                'billing': 'Invoices, refunds, or subscription charges',
                'technical': 'Bugs, errors, outages, or API problems',
            },
        ),
        answer_key='triage_answer',
    )

    is_urgent = ClassifierNode(
        name='is_urgent',
        classifier=classifier,
        question=Binary(
            instructions='Does this ticket report a production outage?',
        ),
        threshold=0.7,
        answer_key='urgency_answer',
    )

    billing_agent = Agent(
        name='billing_agent',
        instruction='Reply to this billing ticket.',
    )


    def page_oncall(node_input: str):
      yield Event(message=f'Paged the on-call engineer: {node_input}')


    def eng_queue(node_input: str):
      yield Event(message=f'Filed in the engineering queue: {node_input}')


    root_agent = Workflow(
        name='support_triage',
        edges=[
            ('START', triage),
            (triage, {'billing': billing_agent, 'technical': is_urgent}),
            (is_urgent, {True: page_oncall, False: eng_queue}),
        ],
    )
    ```

For a complete runnable workflow with two chained classifier nodes, see the
[`classifier_node` sample](https://github.com/google/adk-python/tree/main/contributing/samples/workflows/classifier_node).

### Gate risky tool calls in a callback

You can call `GeminiDecisionsClassifier` inside a `before_tool_callback` to
evaluate each tool invocation before it runs. Pass the tool name and arguments
as a JSON object, and fail closed if the classifier returns a `RefusalAnswer` or
a risk probability at or above your threshold:

=== "Python"

    ```python
    from typing import Any

    from google.adk.labs.classifiers import Binary
    from google.adk.labs.classifiers import BinaryAnswer
    from google.adk.labs.classifiers import GeminiDecisionsClassifier
    from google.adk.tools.base_tool import BaseTool
    from google.adk.tools.tool_context import ToolContext

    classifier = GeminiDecisionsClassifier()


    async def gate_risky_tools(
        tool: BaseTool,
        args: dict[str, Any],
        tool_context: ToolContext,
    ) -> dict[str, Any] | None:
      response = await classifier.classify(
          input={'tool': tool.name, 'args': args},
          questions={
              'risky': Binary(
                  instructions='Would this tool call delete or change data?',
              ),
          },
      )
      answer = response.answers['risky']
      if not isinstance(answer, BinaryAnswer) or answer.probability >= 0.5:
        return {
            'error': (
                f'The call to {tool.name} was blocked because it was classified '
                'as risky.'
            )
        }
      return None
    ```

Since a blocked input returns a `RefusalAnswer` instead of a `BinaryAnswer`,
checking `not isinstance(answer, BinaryAnswer)` blocks the call on a refusal as
well. For a complete callback that also supports human-in-the-loop confirmation,
see the
[`classifier_tool_gate` sample](https://github.com/google/adk-python/tree/main/contributing/samples/hitl/classifier_tool_gate).

### Include earlier conversation turns

Classifiers are stateless and see only the `input` passed to each `classify()`
call. To classify a user message in the context of an ongoing conversation,
include the relevant earlier turns inside `input` as structured JSON, such as a
list of `{"role": ..., "text": ...}` objects. Do not pass a list of
`types.Content` objects or parts containing tool calls, which the Decisions API
does not accept.

## Configuration options

Configure `GeminiDecisionsClassifier` using the following fields:

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `model` | `str` | `'gemini-decision-2'` (v2.17.0) | The Decisions model identifier. |
| `vertexai` | `bool \| None` | `None` | Select Vertex AI (`True`) or the Gemini Developer API (`False`). When unset, use the environment-based selection described above. |
| `api_key` | `str \| None` | `None` | Gemini Developer API only. When unset, reads `GOOGLE_API_KEY`, then `GEMINI_API_KEY` on each call. |
| `project` | `str \| None` | `None` | Vertex AI only. When unset, uses `GOOGLE_CLOUD_PROJECT`, the ADC project, or the project of the Google Cloud environment, in that order. |
| `location` | `str \| None` | `None` | Vertex AI only. Defaults to `global`. Does not read `GOOGLE_CLOUD_LOCATION`. |
| `credentials` | `google.auth.credentials.Credentials \| None` | `None` | Vertex AI only. Uses ADC when unset, loading credentials on the first request. |
| `api_version` | `str \| None` | `None` | Defaults to `v1beta` on the Gemini Developer API and `v1beta1` on Vertex AI. |
| `base_url` | `str \| None` | `None` | The API base URL. Defaults to the base URL of `http_client` if set, then the Gemini Developer API host or the Vertex AI host for the selected location. |
| `timeout` | `float \| None` | `None` | Seconds to wait for each request. Defaults to the timeout of `http_client`, or `30.0` seconds without one. |
| `http_client` | `httpx.AsyncClient \| None` | `None` | A custom `httpx.AsyncClient` for sending requests, such as one configured with a proxy or custom transport. |

Keep the following configuration behaviors in mind:

*   **Deferred API key lookup and exclusion:** When you leave `api_key` unset,
    the classifier checks `GOOGLE_API_KEY` and then `GEMINI_API_KEY` on every
    `classify()` call rather than at construction time, so you can instantiate
    agents before loading secrets. The classifier excludes `api_key` from
    `model_dump()` and `repr()` output.
*   **Connection reuse and custom `http_client`:** By default, the classifier
    reuses one `httpx.AsyncClient` per event loop with a 30-second timeout, and
    presents client certificates to `*.googleapis.com` hosts when
    `GOOGLE_API_USE_CLIENT_CERTIFICATE=true` and a default client certificate
    source is available. Pass your own `httpx.AsyncClient` to
    configure proxies, custom transports, or TLS settings. The classifier does
    not close a client you pass in, so close it when your application shuts
    down. The classifier excludes `http_client` from `model_dump()` and
    `repr()` output.

=== "Python"

    ```python
    import httpx
    from google.adk.labs.classifiers import GeminiDecisionsClassifier

    client = httpx.AsyncClient(timeout=10.0)
    classifier = GeminiDecisionsClassifier(http_client=client)
    ```

## Limitations

The following limitations apply to `GeminiDecisionsClassifier`:

*   **Instructions are required:** Every question must specify `instructions`.
    Other classifiers in `google.adk.labs.classifiers` treat instructions as
    optional.
*   **Text-only instructions and criteria:** The classifier accepts multimodal
    content only in `input`, not in question `instructions` or `criteria`.
*   **Supported media URIs only:** Pass media as inline data, a Gemini Files
    API URI, or a public or signed HTTPS URL. The Decisions API does not
    support Cloud Storage `gs://` or YouTube URIs.
*   **API request limits:** The Decisions API enforces request limits, such as
    questions per request, options per `Choice` or levels per `Score`, and 
    question name character limitations. Since the API enforces and can update
    these limits, the classifier
    validates only that at least one question is present and surfaces API limit
    errors as `RuntimeError`.
*   **Thresholds require evaluation:** Probabilities returned by the Decisions
    API are calibrated, but the optimal cutoff depends on your questions and
    the cost of false positives or false negatives. Validate thresholds against
    an evaluation dataset before relying on them.
*   **No tracing or usage metadata:** Classifiers do not emit OpenTelemetry
    spans, `adk web` traces, or token/usage metadata, and
    `ClassifierResponse.model_version` is `None` for `GeminiDecisionsClassifier`.

## Next steps

*   [Google Gemini models for ADK agents](/agents/models/google-gemini/):
    Configure Gemini authentication and standard generative models in ADK.
*   [Graph routes](/graphs/routes/): Learn how conditional routing works in
    ADK graph workflows.
*   [Types of callbacks](/callbacks/types-of-callbacks/): Use
    `before_tool_callback` and other lifecycle hooks to control agent behavior.
*   [Action confirmations](/tools-custom/confirmation/): Require user approval
    before running sensitive tools.
*   [Classifier models for ADK](/agents/models/classifiers/): Try other
    classifier models for your agents.  
