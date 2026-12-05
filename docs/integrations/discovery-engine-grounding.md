---
catalog_title: Discovery Engine Grounding
catalog_description: Verify model answers against factual evidence and attach citations
catalog_icon: /integrations/assets/agent-platform.svg
catalog_tags: ["google", "search"]
---

# Discovery Engine grounding plugin for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v2.16.0</span><span class="lst-preview">Experimental</span>
</div>

The Discovery Engine grounding integration verifies final model responses
against reference facts and attaches structured citations to each response using
the Google Cloud
[Discovery Engine CheckGrounding API](https://docs.cloud.google.com/generative-ai-app-builder/docs/check-grounding).
The integration ships with two components:

- **`GroundingPlugin`**: A `BasePlugin` subclass (introduced in ADK Python
  v2.16.0) that manages facts across global, session, and turn scopes, checks
  final text responses in `after_model_callback`, and attaches citations to
  `llm_response.grounding_metadata`.
- **`CheckGroundingClient`**: An async client (introduced in ADK Python v2.15.0)
  that calls the Discovery Engine CheckGrounding API and maps the response onto
  ADK `GroundingMetadata`.

!!! example "Experimental"
    The Discovery Engine grounding feature is an experimental release. It may
    have limitations and is not recommended for production use.

## Use cases

- **Fact verification in RAG workflows**: Check model responses generated from
  retrieved documents against the underlying passages to detect unsupported or
  partially supported claims.
- **Structured citation attribution**: Attach ADK `GroundingMetadata` chunks and
  per-claim supports with source titles, URIs, and custom metadata so your
  application can display verifiable citations.
- **Inference-time policy enforcement**: Inspect `support_score` and claim
  counts in an `on_result` hook to log metrics, flag weak answers, or replace
  unsupported responses before returning them to users.

## Prerequisites

- Python 3.11 or later.
- ADK Python v2.16.0 or later for `GroundingPlugin` (`CheckGroundingClient`
  alone is available starting in v2.15.0).
- A [Google Cloud project](https://docs.cloud.google.com/resource-manager/docs/creating-managing-projects)
  with the Discovery Engine API (`discoveryengine.googleapis.com`) enabled.
- IAM permission `discoveryengine.groundingConfigs.check` on the target project,
  included in the predefined
  [Discovery Engine Viewer](https://docs.cloud.google.com/iam/docs/roles-permissions/discoveryengine)
  (`roles/discoveryengine.viewer`) role.
- Credentials configured through
  [Application Default Credentials](https://docs.cloud.google.com/docs/authentication/provide-credentials-adc)
  (`gcloud auth application-default login`), or a pre-configured
  `GroundedGenerationServiceAsyncClient`.
- Environment variable `GOOGLE_CLOUD_PROJECT` set to your Google Cloud project
  ID, unless you pass `project_id` to `CheckGroundingClient`.

## Installation

Install ADK with the `gcp` extra, which supplies the required
`google-cloud-discoveryengine` client library:

```bash
pip install 'google-adk[gcp]'
```

## Use with agent

Create a `GroundingPlugin`, register facts from your tools as they retrieve
evidence, and attach the plugin to an `App`:

```python
from google.adk.agents import Agent
from google.adk.apps import App
from google.adk.integrations.discovery_engine import Fact
from google.adk.integrations.discovery_engine import GroundingPlugin
from google.adk.tools.tool_context import ToolContext

grounding_plugin = GroundingPlugin()


def lookup_policy(topic: str, tool_context: ToolContext) -> str:
    """Look up a company policy and register it as grounding evidence."""
    text = (
        "Standard shipping takes 3 to 5 business days. "
        "Express shipping delivers within 1 to 2 business days."
    )
    grounding_plugin.register_fact(
        Fact(
            text=text,
            title="Shipping Policy",
            link="https://example.com/policies/shipping",
            attributes={"topic": topic},
        ),
        context=tool_context,
    )
    return text


root_agent = Agent(
    model="gemini-flash-latest",
    name="grounded_policy_agent",
    instruction=(
        "Answer shipping policy questions using the lookup_policy tool. "
        "Base your answer strictly on the returned policy text."
    ),
    tools=[lookup_policy],
)

app = App(
    name="grounded_policy_app",
    root_agent=root_agent,
    plugins=[grounding_plugin],
)
```

For every final text response (skipping streamed partial chunks, tool-call
responses, empty responses, and model thought parts), `GroundingPlugin` verifies
the response against all facts in scope and attaches citations to
`llm_response.grounding_metadata`. Any existing grounding metadata attached by
the model is preserved, with the check's citations appended after it.

By default, `GroundingPlugin` constructs a `CheckGroundingClient` using
`GOOGLE_CLOUD_PROJECT` and Application Default Credentials. Pass a configured
`CheckGroundingClient` through `client=` to customize the project, location,
grounding config, or citation threshold.

### Manage fact scopes

You can provide facts at three scopes depending on how long they apply:

| Source | Checked against | Stored in |
| :--- | :--- | :--- |
| `facts=` in `GroundingPlugin(...)` | Every response in every session | Plugin memory |
| `FactScope.SESSION` (default for `register_fact`) | Responses in one session | Session state, one entry per fact |
| `FactScope.TURN` | Responses in one invocation | Temporary (`temp:`) session state, one entry per fact |

When running a check, `GroundingPlugin` prioritizes turn facts first, then
session facts, then constructor facts, deduplicating identical chunks and
stopping at `limits.max_facts`. Each `Fact` longer than `limits.max_fact_chars`
is automatically split at paragraph, line, sentence, or word boundaries. If a
`Fact` omits `id`, ADK derives a content hash from its text, title, link, and
attributes so registering the same fact twice replaces rather than duplicates
it.

Use `FactScope.TURN` for time-sensitive data such as live inventory:

```python
from google.adk.integrations.discovery_engine import Fact
from google.adk.integrations.discovery_engine import FactScope
from google.adk.tools.tool_context import ToolContext


def check_inventory(sku: str, tool_context: ToolContext) -> str:
    """Check current stock and ground only the current turn against it."""
    text = f"SKU {sku} has 2 units in stock."
    grounding_plugin.register_fact(
        Fact(text=text, title="Inventory"),
        scope=FactScope.TURN,
        context=tool_context,
    )
    return text
```

Use `delete_fact(fact_id, context=...)` to remove a fact from both session and
turn scopes, or `clear_facts(scope, context=...)` to clear an entire scope.
Facts passed to the `GroundingPlugin` constructor cannot be deleted.

### Enforce policies with `on_result`

Pass an `on_result` hook to inspect every `GroundingResult` (including skipped
and failed checks) and optionally replace the model response. Return `None` to
keep the response with its attached citations, or return a replacement
`LlmResponse`:

```python
from google.adk.agents.callback_context import CallbackContext
from google.adk.integrations.discovery_engine import (
    CheckGroundingClient,
    GroundingPlugin,
    GroundingResult,
)
from google.adk.models.llm_response import LlmResponse
from google.genai import types


def enforce_grounding(
    *,
    callback_context: CallbackContext,
    llm_response: LlmResponse,
    grounding_result: GroundingResult,
) -> LlmResponse | None:
    score = grounding_result.support_score
    if grounding_result.num_claims and score is not None and score < 0.5:
        return LlmResponse(
            content=types.Content(
                role="model",
                parts=[types.Part(text="I could not verify that answer.")],
            )
        )
    return None


grounding_plugin = GroundingPlugin(
    client=CheckGroundingClient(
        project_id="my-gcp-project",
        location="global",
        citation_threshold=0.6,
    ),
    on_result=enforce_grounding,
)
```

Returning a replacement `LlmResponse` skips subsequent plugins and agent
`after_model_callback` hooks.

### Standalone verification and custom backends

You can call `CheckGroundingClient.check_grounding_async` directly outside an
agent (for example, in an evaluation pipeline). Call `await client.close()` on
the same event loop during shutdown to release the auto-created gRPC transport:

```python
import asyncio
from google.adk.integrations.discovery_engine import (
    CheckGroundingClient,
    FactChunk,
    GroundingStatus,
)


async def main() -> None:
    client = CheckGroundingClient(
        project_id="my-gcp-project",
        location="global",
        citation_threshold=0.6,
    )
    try:
        result = await client.check_grounding_async(
            answer_candidate="Water boils at 100 degrees Celsius at sea level.",
            facts=[
                FactChunk(
                    text="At standard atmospheric pressure, water boils at 100 degrees Celsius.",
                    title="Physics Reference",
                    link="https://example.com/physics/boiling-point",
                    attributes={"section": "thermodynamics"},
                )
            ],
        )
        if result.status is GroundingStatus.OK:
            print(f"Support score: {result.support_score}")
            print(f"Claims checked: {result.num_claims}")
            if result.metadata and result.metadata.grounding_chunks:
                for chunk in result.metadata.grounding_chunks:
                    ctx = chunk.retrieved_context
                    if ctx:
                        print(f"Cited: {ctx.title} ({ctx.uri})")
        else:
            print(f"Grounding status: {result.status} ({result.error})")
    finally:
        await client.close()


asyncio.run(main())
```

To plug in an alternative verification backend with `GroundingPlugin`, pass any
object implementing the `GroundingClient` protocol (`limits` property,
`async check_grounding_async(*, answer_candidate, facts) -> GroundingResult`,
and `async close()`). A client you pass to `GroundingPlugin(client=...)` is
left open when the runner closes so you can share it across runners; close it
yourself during application shutdown.

## Available classes and types

The `google.adk.integrations.discovery_engine` module exports the following
public classes, protocols, and types:

| Symbol | Since | Description |
| :--- | :--- | :--- |
| `GroundingPlugin` | v2.16.0 | `BasePlugin` subclass that tracks scoped facts, verifies final responses in `after_model_callback`, and attaches `GroundingMetadata`. |
| `CheckGroundingClient` | v2.15.0 | Async client for the Discovery Engine CheckGrounding API that maps API responses onto ADK `GroundingMetadata`. |
| `GroundingClient` | v2.16.0 | Protocol defining the backend interface (`limits`, `check_grounding_async`, `close`) accepted by `GroundingPlugin`. |
| `OnResult` | v2.16.0 | Protocol for the `on_result` callback invoked after every grounding check. |
| `Fact` | v2.16.0 | Pydantic model for evidence registered with `GroundingPlugin`. Supports arbitrary text length (split into chunks automatically) and optional `id`, `title`, `link`, and `attributes`. |
| `FactChunk` | v2.15.0 | Pydantic model representing one evidence chunk sent to a `GroundingClient` (`text`, optional `title`, `link`, and `attributes`). |
| `FactScope` | v2.16.0 | String enum (`SESSION`, `TURN`) controlling the lifetime of facts registered with `register_fact`. |
| `GroundingLimits` | v2.15.0 | Frozen Pydantic model defining backend capacity limits (`max_facts`, default `200`; `max_fact_chars`, default `10000` in v2.16.0+). |
| `GroundingResult` | v2.15.0 | Pydantic model returned by `check_grounding_async` with `status`, `num_facts_evaluated`, `metadata`, `support_score`, `num_claims`, and `error`. |
| `GroundingStatus` | v2.15.0 | String enum (`OK`, `SKIPPED_NO_FACTS`, `SKIPPED_EMPTY`, `REJECTED_TOO_LONG`, `API_ERROR`) reporting the outcome of a grounding check. |

### `GroundingPlugin` methods

| Method | Description |
| :--- | :--- |
| `register_fact(fact, *, context, scope=FactScope.SESSION)` | Stores a `Fact` in session or turn state for the context's session or invocation. Raises `ValueError` if splitting the fact exceeds `limits.max_facts`. |
| `delete_fact(fact_id, *, context)` | Deletes the fact with `fact_id` from both session and turn scopes in `context`. Returns `True` if a fact was deleted. |
| `clear_facts(scope, *, context)` | Deletes all facts in the specified `FactScope` for `context`. |
| `await close()` | Closes the default `CheckGroundingClient` created by the plugin. Leaves a caller-supplied `client` open. |

### `CheckGroundingClient` methods and properties

| Member | Description |
| :--- | :--- |
| `await check_grounding_async(*, answer_candidate, facts)` | Evaluates `answer_candidate` against `facts` and returns a `GroundingResult`. Keyword-only arguments. |
| `await close()` | Closes the async gRPC client created for the running event loop. Leaves a caller-supplied `client` open for its owner to close. |
| `client` | Property returning the `GroundedGenerationServiceAsyncClient` for the running event loop, creating one on first access if none was supplied. |
| `limits` | Property returning the configured `GroundingLimits` (available in v2.16.0+). |

### `GroundingResult` fields and `GroundingStatus` values

| `GroundingResult` field | Type | Description |
| :--- | :--- | :--- |
| `status` | `GroundingStatus` | Outcome of the check (`"ok"`, `"skipped_no_facts"`, `"skipped_empty"`, `"rejected_too_long"`, or `"api_error"`). |
| `num_facts_evaluated` | `int` | Number of fact chunks sent to the backend (`0` when skipped). |
| `metadata` | `types.GroundingMetadata \| None` | Citation chunks and claim-level supports. Set only when `status` is `GroundingStatus.OK`. |
| `support_score` | `float \| None` | Answer-level support score from `0.0` to `1.0` when returned by the backend. |
| `num_claims` | `int \| None` | Number of claims in the answer where the API reported `grounding_check_required=True`. |
| `error` | `str \| None` | Error message when `status` is `GroundingStatus.REJECTED_TOO_LONG` or `GroundingStatus.API_ERROR`. |

## Configuration

### `GroundingPlugin` options

All constructor arguments on `GroundingPlugin` are keyword-only:

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `client` | `GroundingClient \| None` | `CheckGroundingClient()` | Grounding backend used for checks. Defaults to `CheckGroundingClient` using `GOOGLE_CLOUD_PROJECT`. |
| `facts` | `Sequence[Fact]` | `()` | Shared facts checked against every response across all sessions. Raises `ValueError` if total chunks exceed `limits.max_facts`. |
| `on_result` | `OnResult \| None` | `None` | Optional sync or async hook called after every grounding check with `callback_context`, `llm_response`, and `grounding_result`. |
| `agent_names` | `Set[str] \| None` | `None` | Optional set of agent names whose responses are checked. `None` checks every agent, including sub-agents and `AgentTool` agents. |
| `name` | `str` | `"grounding_plugin"` | Name of the plugin instance. |

### `CheckGroundingClient` options

All constructor arguments on `CheckGroundingClient` are keyword-only:

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `project_id` | `str \| None` | `GOOGLE_CLOUD_PROJECT` env var | Google Cloud project ID. Raises `ValueError` if neither `project_id` nor `GOOGLE_CLOUD_PROJECT` is set. |
| `location` | `str` | `"global"` | Discovery Engine location for the grounding config. Regional locations target `{location}-discoveryengine.googleapis.com` (with mTLS support when configured). |
| `grounding_config` | `str` | `"default_grounding_config"` | Name of the grounding config resource under `projects/{project_id}/locations/{location}/groundingConfigs/`. |
| `citation_threshold` | `float` | `0.6` | Minimum confidence score from `0.0` to `1.0` required for a fact to be cited. Raises `ValueError` outside `[0.0, 1.0]`. |
| `enable_claim_level_score` | `bool` | `True` | Requests per-claim support scores. Claim scores populate `GroundingSupport.confidence_scores`, falling back to `support_score` when omitted. |
| `limits` | `GroundingLimits \| None` | `GroundingLimits()` | Capacity limits (`max_facts=200`, `max_fact_chars=10000`). Only the first `limits.max_facts` chunks are sent per check. |
| `client` | `GroundedGenerationServiceAsyncClient \| None` | `None` | Optional pre-constructed async client, for example with custom credentials. When omitted, ADK creates one per event loop on first use with Application Default Credentials. |

### Metadata mapping, retries, and error handling

- **Fact metadata**: When sending a `FactChunk`, `CheckGroundingClient` sets
  default `"title"` and `"source"` attributes from `title` and `link` without
  overwriting keys already present in `attributes`. Cited chunks map back into
  `GroundingChunk.retrieved_context`, and claims requiring a check become
  `GroundingSupport` entries with per-part byte offsets when routed through
  `GroundingPlugin`.
- **Retries and timeouts**: The `CheckGroundingClient` class applies per-attempt
  timeouts and automatically retries transient rate-limit and service
  availability errors with bounded exponential backoff.
- **Error handling**: In `CheckGroundingClient`, `GoogleAPIError` failures are
  logged as warnings and returned in `GroundingResult` with `REJECTED_TOO_LONG`
  or `API_ERROR` and `metadata=None`, while missing credentials
  (`GoogleAuthError`) and non-API exceptions propagate. Inside
  `GroundingPlugin`, all client exceptions are caught, logged as warnings, and
  reported as `GroundingStatus.API_ERROR` to `on_result` so verification errors
  never fail an agent turn.

## Limitations

- **Experimental release**: Both `GroundingPlugin` and `CheckGroundingClient`
  are experimental and their APIs may change between releases. First use emits a
  one-time `UserWarning` (which you can filter using Python's `warnings`
  module), and construction raises `RuntimeError` if the experimental feature
  flag is disabled.
- **Python only**: Discovery Engine grounding is currently implemented only in
  ADK Python.
- **API input limits**: The Discovery Engine CheckGrounding API supports up to
  200 fact chunks per request, up to 10,000 characters per chunk, and up to
  4,096 tokens per answer candidate. Answers exceeding the token limit return
  `GroundingStatus.REJECTED_TOO_LONG`.
- **Structured output**: Responses constrained by `output_schema` are structured
  data rather than prose and are not suited for claim-level grounding. When
  combined with tools, ADK returns structured output through a
  `set_model_response` function call, which `GroundingPlugin` skips.
- **Sub-agents and `AgentTool`**: By default, `AgentTool` propagates parent
  plugins to the wrapped agent, so each sub-agent response runs its own
  grounding check. Pass `agent_names={"your_agent"}` to restrict checks to
  specific agents. Turn facts (`FactScope.TURN`) registered inside an
  `AgentTool` apply only to that wrapped agent because `temp:` state does not
  propagate back to the caller; use `FactScope.SESSION` when the parent agent
  also needs those facts.
- **Tools with `propagate_grounding_metadata=True`**: When an agent uses a tool
  that sets `propagate_grounding_metadata=True` (such as
  `GoogleSearchAgentTool`), ADK replaces `llm_response.grounding_metadata` with
  that tool's metadata after `GroundingPlugin` runs. Read the grounding check's
  citations inside `on_result` in that configuration.
- **UTF-8 byte offsets**: The `start_index` and `end_index` values in
  `GroundingSupport.segment` are UTF-8 byte offsets from the Discovery Engine
  API, not Python character indices. Convert offsets when slicing strings with
  multi-byte characters.

## Additional resources

- [Check grounding API documentation](https://docs.cloud.google.com/generative-ai-app-builder/docs/check-grounding)
- [CheckGrounding REST API reference](https://docs.cloud.google.com/generative-ai-app-builder/docs/reference/rest/v1/projects.locations.groundingConfigs/check)
- [Discovery Engine IAM roles and permissions](https://docs.cloud.google.com/iam/docs/roles-permissions/discoveryengine)
- [GroundingPlugin unit guide (ADK Python)](https://github.com/google/adk-python/blob/v2.16.0/docs/guides/integrations/discovery_engine/grounding_plugin/index.md)
- [Plugins in ADK](/plugins/)
- [Callbacks in ADK](/callbacks/)
- [Grounding in ADK](/grounding/)
- [Connect to Google Cloud and Agent Platform](/get-started/google-cloud/)
