# Use Gemini Decisions API with ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v2.16.0</span><span class="lst-preview">Experimental</span>
</div>

Agent applications often need to make fast, structured decisions from a fixed
set of outcomes, such as routing a support ticket to the right team, gating a
risky tool call before it modifies data, or scoring how urgent a customer
request is. Using a generative model for these checks adds latency and output
token cost.

The Gemini Decisions API classifier lets your ADK agents evaluate one or more
typed questions about an input in a single request and return calibrated
probabilities without generating output tokens. Because it implements the
ADK classifier interface (`BaseClassifier`), you can call it directly, use it
in a workflow routing node (`ClassifierNode`), or run it inside a tool callback
and swap classifiers without changing the surrounding code.

!!! example "Experimental:"

    The Gemini Decisions API classifier feature is an experimental release. It
    may have limitations, its interface may change between releases, and it is
    not recommended for production use. ADK logs a warning that the
    `CLASSIFIER` experimental feature is enabled when you use it.

## Get started

Set your Gemini API key in the environment before running a classifier:

```bash
export GOOGLE_API_KEY="your-api-key"
```

The Gemini Decisions API classifier calls the Gemini Developer API over
`httpx`, which ADK already includes, so you do not need to install extra
packages. Create an instance of `GeminiDecisionsClassifier` and pass your input
and a dictionary of typed questions to `classify()`, as shown in the following
example:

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
        print(f'Confidence: {answer.confidence:.2f}')


    asyncio.run(main())
    ```

The keys in `questions` are names that you choose, and the classifier returns
results in `response.answers` under those same names. For a `Choice` question,
the keys in `criteria` are the labels the model can select. Every question
requires `instructions`, because the Decisions model does not see the question
names.

## Design questions and evaluate answers

When you call `classify()`, the classifier converts your input and questions
into a single `POST /v1beta/decisions` request to `gemini-decision-1` and
validates every returned answer against its question schema. The Decisions API
evaluates all questions in one forward pass and returns calibrated probability
distributions instead of generated text.

Three design decisions determine how reliably the classifier behaves in your
agent application: choosing the right question type, handling safety refusals
and errors, and choosing where to place the classifier in your architecture.

### Choose the right question type

ADK provides three typed question classes in `google.adk.labs.classifiers`.
Pick the type that matches the decision your application needs to make:

| Question type | Answer type | When to use it | Key answer fields |
| :--- | :--- | :--- | :--- |
| `Choice` | `ChoiceAnswer` | Pick one label from 2 or more mutually exclusive categories. | `choice` (most likely label), `probabilities` (map of every label to its probability), `confidence` |
| `Binary` | `BinaryAnswer` | Estimate the probability that a yes/no statement is true. Sent to the Decisions API as type `noul`. | `probability` (probability the statement is true, between `0.01` and `0.99`), `confidence` |
| `Score` | `ScoreAnswer` | Place the input on an ordered rubric of 2 or more levels starting at `0`. | `score` (probability-weighted expected level), `probabilities` (map of integer level index to probability), `confidence` |

Every answer also includes a `confidence` value between `0` and `1` that
represents the probability of the winning outcome: the chosen label for
`Choice`, the most likely level for `Score`, or `max(p, 1 - p)` for `Binary`.
Use `confidence` or `probability` thresholds to decide when to act
automatically and when to fall back or escalate to a human reviewer.

Follow these guidelines when authoring questions:

*   **Provide clear `instructions` on every question:** Unlike other ADK
    classifiers where instructions can be optional, `GeminiDecisionsClassifier`
    requires `instructions` on every question and raises a `ValueError` if any
    question omits them.
*   **Describe each criterion concisely:** For `Choice`, map each label to a
    short description of when it applies (or `None` if the label is
    self-explanatory). For `Binary`, use the optional `criteria` field to define
    what counts as true. For `Score`, pass an ordered list of descriptions, one
    per level starting at `0`.
*   **Pass structured data when helpful:** Both `input` and question
    `instructions` or `criteria` accept plain text or JSON-serializable
    mappings and sequences, which the classifier serializes as JSON text before
    sending the request.

### Handle refusals and errors

When input safety filters block a request—either through an HTTP 400 response
with a block error code (such as `safety`, `prohibited_content`, `blocklist`,
`image_safety`, `jailbreak`, `model_armor`, or `content_blocked`) or through a
`prompt_feedback` block reason—the classifier returns a `RefusalAnswer` for
every question instead of raising an exception.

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
    elif isinstance(answer, ChoiceAnswer) and answer.confidence >= 0.8:
      route_to_team(answer.choice)
    else:
      # Low confidence; request manual triage.
      route_to_human()
    ```

For invalid inputs, transport failures, or unexpected responses, `classify()`
raises an exception rather than returning an untrusted answer:

*   **`ValueError` before sending a request:** Raised if `questions` is empty,
    no API key is configured, a question omits `instructions`, a multimodal
    `types.Content` input contains an unsupported part (such as a function
    call), or a media part omits its MIME type.
*   **`RuntimeError` on API errors:** Raised when the Decisions API returns an
    HTTP error other than a blocked-input code. The error message includes the
    HTTP status code and the start of the response body, which indicates if
    your request exceeded an API limit.
*   **`ValueError` on response mismatches:** Raised if the API omits an answer,
    returns the wrong answer type, chooses a label outside your question's
    options, or returns out-of-range scores or probabilities. Values within
    floating-point rounding error (`1e-6`) are clamped to the valid range.

### Place classifiers in workflows or callbacks

Use `GeminiDecisionsClassifier` directly when your application code needs a
standalone decision, or pass it to ADK components that accept `BaseClassifier`:

*   **Workflow routing:** Use `ClassifierNode` to branch a graph workflow on a
    `Choice` label or a `Binary` threshold without calling an LLM.
*   **Tool safety gates:** Call the classifier from a `before_tool_callback` to
    block or request user confirmation before risky tool calls execute.

Because both patterns depend on `BaseClassifier`, you can prototype or fall
back to another classifier (such as `LlmClassifier`) without rewriting your
routing or callback code.

## Advanced applications

The following patterns show how to batch multiple questions, classify
multimodal content, route graph workflows, gate risky tool calls, and include
conversation context.

### Ask multiple questions in one request

You can combine `Choice`, `Score`, and `Binary` questions in a single
`classify()` call. The Decisions API counts the input tokens once regardless of
how many questions you include, so batching questions about the same input
reduces latency and cost compared to making separate requests:

=== "Python"

    ```python
    from google.adk.labs.classifiers import Binary
    from google.adk.labs.classifiers import Choice
    from google.adk.labs.classifiers import GeminiDecisionsClassifier
    from google.adk.labs.classifiers import Score

    classifier = GeminiDecisionsClassifier()

    response = await classifier.classify(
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
inline data (`types.Part.from_bytes`) or file URIs (`types.Part.from_uri`) into
`image`, `audio`, `video`, or `document` blocks based on the MIME type prefix.
Thought parts (`thought=True`) are skipped automatically.

=== "Python"

    ```python
    from google.adk.labs.classifiers import Binary
    from google.adk.labs.classifiers import GeminiDecisionsClassifier
    from google.genai import types

    classifier = GeminiDecisionsClassifier()

    with open('earcup.jpg', 'rb') as f:
      image_bytes = f.read()

    response = await classifier.classify(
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

Always set `mime_type` to the actual media format. Inline bytes are encoded as
base64; file URIs can be Gemini Files API URIs or public or signed HTTPS URLs.

### Route a graph workflow with `ClassifierNode`

Pass a `GeminiDecisionsClassifier` to `ClassifierNode` to route a graph
workflow based on a `Choice` or `Binary` question. The node passes its input
through unchanged as its output so downstream nodes receive the original data,
and optionally saves the full answer dictionary to session state under
`answer_key`:

=== "Python"

    ```python
    from google.adk import Agent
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
    ```

For a complete runnable workflow with two chained classifier nodes, see the
[`classifier_node` sample](https://github.com/google/adk-python/tree/main/contributing/samples/workflows/classifier_node).

### Gate risky tool calls in a callback

You can call `GeminiDecisionsClassifier` inside a `before_tool_callback` to
evaluate each tool invocation before it runs. Pass the tool name and arguments
as a dictionary, and fail closed if the classifier returns a `RefusalAnswer` or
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

Because a blocked input returns a `RefusalAnswer` instead of a `BinaryAnswer`,
checking `not isinstance(answer, BinaryAnswer)` ensures the callback blocks the
call on a refusal as well. For a complete callback that also supports
human-in-the-loop confirmation, see the
[`classifier_tool_gate` sample](https://github.com/google/adk-python/tree/main/contributing/samples/hitl/classifier_tool_gate).

### Include earlier conversation turns

Classifiers are stateless and see only the `input` passed to each `classify()`
call. To classify a user message in the context of an ongoing conversation,
include the relevant earlier turns inside `input`—for example, as a list of
`{"role": ..., "text": ...}` dictionaries. Do not pass raw conversation history
containing thought or tool-call parts directly.

## Configuration options

Configure `GeminiDecisionsClassifier` using the following fields:

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `model` | `str` | `'gemini-decision-1'` | The Decisions model identifier. |
| `api_key` | `str \| None` | `None` | The Gemini API key. When unset, reads `GOOGLE_API_KEY`, then `GEMINI_API_KEY` on each call. |
| `base_url` | `str \| None` | `None` | The API base URL. Defaults to the base URL of `http_client` if set, then `https://generativelanguage.googleapis.com`. |
| `timeout` | `float \| None` | `None` | Seconds to wait for each request. Defaults to the timeout of `http_client`, or `30.0` seconds without one. |
| `http_client` | `httpx.AsyncClient \| None` | `None` | A custom `httpx.AsyncClient` for sending requests, such as one configured with a proxy or custom transport. |

Keep the following configuration behaviors in mind:

*   **Deferred API key lookup and redaction:** When you leave `api_key` unset,
    the classifier checks `GOOGLE_API_KEY` and then `GEMINI_API_KEY` on every
    `classify()` call rather than at construction time, so you can instantiate
    agents before secrets are loaded. The `api_key` field is excluded from
    `model_dump()` and `repr()` output.
*   **Connection reuse and mTLS:** When `http_client` is not provided, the
    classifier reuses one `httpx.AsyncClient` per event loop with a 30-second
    default timeout. If `GOOGLE_API_USE_CLIENT_CERTIFICATE` is configured, the
    default client presents the client certificate, routes to the
    `.mtls.googleapis.com` host, and rebuilds the client when the certificate
    rotates.
*   **Custom `http_client` ownership:** Pass your own `httpx.AsyncClient` to
    customize proxies, retries, timeouts, or TLS settings. The classifier uses
    a custom client as provided (including its mTLS configuration) and does not
    close it, so you must close the client when your application shuts down.
    The `http_client` field is excluded from `model_dump()` and `repr()`
    output.

=== "Python"

    ```python
    import httpx
    from google.adk.labs.classifiers import GeminiDecisionsClassifier

    client = httpx.AsyncClient(timeout=10.0)
    classifier = GeminiDecisionsClassifier(http_client=client)
    ```

## Limitations

The following limitations apply to `GeminiDecisionsClassifier`:

*   **Gemini Developer API only:** The Decisions API is served only by the
    Gemini Developer API, not by Vertex AI. You must supply a Gemini API key.
*   **Instructions are required:** Every question must specify `instructions`.
    Other ADK classifiers treat instructions as optional.
*   **Text-only instructions and criteria:** Multimodal content is supported
    only in `input`, not in question `instructions` or `criteria`.
*   **Supported media URIs only:** Pass media as inline data, a Gemini Files
    API URI, or a public or signed HTTPS URL. Cloud Storage (`gs://`) and
    YouTube URIs are not supported.
*   **API request limits:** At the time of writing, the Decisions API accepts
    1 to 1,000 questions per request, 2 to 255 options per `Choice` or levels
    per `Score`, and question names of 1 to 64 letters, digits, `_`, or `-`.
    Because limits can change, the classifier validates only that at least one
    question is present and surfaces API limit errors as `RuntimeError`.
*   **Thresholds require evaluation:** Probabilities returned by the Decisions
    API are calibrated, but the optimal cutoff depends on your questions and
    the cost of false positives or false negatives. Validate thresholds against
    an evaluation dataset before relying on them.
*   **Experimental status:** The `google.adk.labs.classifiers` package is
    experimental and its API may change between releases.

## Next steps

*   [Google Gemini models for ADK agents](/agents/models/google-gemini/) —
    Configure Gemini authentication and standard generative models in ADK.
*   [Graph routes](/graphs/routes/) — Learn how conditional routing works in
    ADK graph workflows.
*   [Types of callbacks](/callbacks/types-of-callbacks/) — Use
    `before_tool_callback` and other lifecycle hooks to control agent behavior.
*   [Action confirmations](/tools-custom/confirmation/) — Require user approval
    before running sensitive tools.
