---
catalog_title: Discovery Engine Grounding
catalog_description: Verify model answers against factual evidence with citations
catalog_icon: /integrations/assets/agent-platform.svg
catalog_tags: ["google", "search"]
---

# Discovery Engine grounding for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v2.15.0</span><span class="lst-preview">Experimental</span>
</div>

The Discovery Engine grounding integration provides `CheckGroundingClient` to
verify model answers against a set of reference facts using the Google Cloud
[Discovery Engine CheckGrounding API](https://docs.cloud.google.com/generative-ai-app-builder/docs/check-grounding).
You pass a candidate answer and a sequence of `FactChunk` evidence items, and
the client returns an answer-level support score, claim-level confidence scores,
and ADK `GroundingMetadata` containing citations mapped back to your source
facts.

!!! example "Experimental"
    The Discovery Engine grounding feature is an experimental release. It may
    have limitations and is not recommended for production use.

## Use cases

- **Fact verification in RAG workflows**: Check model responses generated from
  retrieved passages against the underlying source chunks to detect unsupported
  or partially supported claims.
- **Structured citation attribution**: Map verified claims to ADK
  `GroundingMetadata` chunks with source titles, URIs, and custom metadata so
  your application can render verifiable citations.
- **Inference-time quality checks**: Inspect `support_score` and per-claim
  confidence scores inside an `after_model_callback` to log, flag, or replace
  low-confidence answers before returning them to users.

## Prerequisites

- Python 3.11 or later and ADK Python v2.15.0 or later.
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
  ID, unless you pass `project_id` directly to `CheckGroundingClient`.

## Installation

Install ADK with the `gcp` extra, which supplies the required
`google-cloud-discoveryengine` client library:

```bash
pip install 'google-adk[gcp]'
```

## Use with agent

Use `CheckGroundingClient` inside an `after_model_callback` to verify each
completed model response against facts collected during the turn and attach
structured citations to `llm_response.grounding_metadata`:

```python
from google.adk.agents import Agent
from google.adk.agents.callback_context import CallbackContext
from google.adk.integrations.discovery_engine import (
    CheckGroundingClient,
    FactChunk,
    GroundingStatus,
)
from google.adk.models.llm_response import LlmResponse
from google.adk.tools.tool_context import ToolContext

grounding_client = CheckGroundingClient(
    # Reads GOOGLE_CLOUD_PROJECT from the environment if project_id is omitted.
    citation_threshold=0.6,
)


def lookup_policy(topic: str, tool_context: ToolContext) -> dict[str, str]:
    """Retrieve a policy excerpt and record it as grounding evidence."""
    fact = {
        "text": (
            "Standard shipping takes 3 to 5 business days. "
            "Express shipping delivers within 1 to 2 business days."
        ),
        "title": "Shipping Policy",
        "link": "https://example.com/policies/shipping",
        "attributes": {"topic": topic},
    }
    facts = list(tool_context.state.get("temp:grounding_facts", []))
    facts.append(fact)
    tool_context.state["temp:grounding_facts"] = facts
    return {"policy": fact["text"], "source": fact["title"]}


async def verify_grounding(
    callback_context: CallbackContext,
    llm_response: LlmResponse,
) -> LlmResponse | None:
    """Verify the completed model response against retrieved facts."""
    if llm_response.partial or not llm_response.content or not llm_response.content.parts:
        return None

    answer_text = "".join(
        part.text
        for part in llm_response.content.parts
        if part.text and not part.thought
    )
    raw_facts = callback_context.state.get("temp:grounding_facts", [])
    facts = [FactChunk(**item) for item in raw_facts]

    result = await grounding_client.check_grounding_async(
        answer_candidate=answer_text,
        facts=facts,
    )
    if result.status is GroundingStatus.OK and result.metadata:
        return llm_response.model_copy(
            update={"grounding_metadata": result.metadata}
        )
    return None


root_agent = Agent(
    model="gemini-flash-latest",
    name="grounded_policy_agent",
    instruction=(
        "Answer shipping policy questions using the lookup_policy tool. "
        "Base your answer strictly on the returned policy text."
    ),
    tools=[lookup_policy],
    after_model_callback=verify_grounding,
)
```

### Direct verification and client cleanup

You can also call `check_grounding_async` directly outside an agent callback,
for example in an evaluation pipeline or custom service. Call
`await client.close()` on the same event loop during shutdown to close the
auto-created gRPC transport:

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

## Available classes and types

The `google.adk.integrations.discovery_engine` module exports the following
public classes and types:

| Symbol | Description |
| :--- | :--- |
| `CheckGroundingClient` | Async client that calls the Discovery Engine CheckGrounding API and maps the response to ADK `GroundingMetadata`. |
| `FactChunk` | Pydantic model representing one piece of reference evidence with `text`, optional `title`, optional `link`, and optional `attributes`. |
| `GroundingLimits` | Frozen Pydantic model defining backend capacity limits (`max_facts`, default `200`). |
| `GroundingResult` | Pydantic model returned by `check_grounding_async` containing status, evaluated fact count, metadata, scores, claim count, and error details. |
| `GroundingStatus` | String enum (`StrEnum`) indicating the outcome of a grounding check. |

### `CheckGroundingClient` methods and properties

| Member | Description |
| :--- | :--- |
| `await check_grounding_async(*, answer_candidate, facts)` | Evaluates `answer_candidate` against `facts` and returns a `GroundingResult`. Keyword-only arguments. |
| `await close()` | Closes the async gRPC client created for the running event loop. Leaves a caller-supplied `client` open for its owner to close. |
| `client` | Property returning the `GroundedGenerationServiceAsyncClient` for the running event loop, creating one on first access if none was supplied. |

### `GroundingResult` fields

| Field | Type | Description |
| :--- | :--- | :--- |
| `status` | `GroundingStatus` | Outcome of the grounding check. |
| `num_facts_evaluated` | `int` | Number of fact chunks sent to the API (after truncation to `limits.max_facts`, or `0` if skipped). |
| `metadata` | `types.GroundingMetadata \| None` | Citation chunks and claim-level supports. Set only when `status` is `GroundingStatus.OK`. |
| `support_score` | `float \| None` | Answer-level support score from `0.0` to `1.0` when returned by the API. |
| `num_claims` | `int \| None` | Number of claims in the answer where the API reported `grounding_check_required=True`. |
| `error` | `str \| None` | Error message when `status` is `GroundingStatus.REJECTED_TOO_LONG` or `GroundingStatus.API_ERROR`. |

### `GroundingStatus` values

| Value | String value | Meaning |
| :--- | :--- | :--- |
| `GroundingStatus.OK` | `"ok"` | The API call succeeded and produced `metadata` (along with scores when available). |
| `GroundingStatus.SKIPPED_NO_FACTS` | `"skipped_no_facts"` | No facts were supplied, so no API call was made. |
| `GroundingStatus.SKIPPED_EMPTY` | `"skipped_empty"` | The answer candidate was empty or contained only whitespace, so no API call was made. |
| `GroundingStatus.REJECTED_TOO_LONG` | `"rejected_too_long"` | The API rejected the answer candidate for exceeding its token limit. |
| `GroundingStatus.API_ERROR` | `"api_error"` | The API returned any other `GoogleAPIError` (including non-token-limit `InvalidArgument` errors). |

## Configuration

### `CheckGroundingClient` options

All constructor arguments on `CheckGroundingClient` are keyword-only:

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `project_id` | `str \| None` | `GOOGLE_CLOUD_PROJECT` env var | Google Cloud project ID. Raises `ValueError` if neither `project_id` nor `GOOGLE_CLOUD_PROJECT` is set. |
| `location` | `str` | `"global"` | Discovery Engine location for the grounding config. Non-global locations target `{location}-discoveryengine.googleapis.com` (or the mTLS endpoint when configured). |
| `grounding_config` | `str` | `"default_grounding_config"` | Name of the grounding config resource under `projects/{project_id}/locations/{location}/groundingConfigs/`. |
| `citation_threshold` | `float` | `0.6` | Minimum confidence score from `0.0` to `1.0` required for a fact to be cited. Raises `ValueError` outside `[0.0, 1.0]`. |
| `enable_claim_level_score` | `bool` | `True` | Requests per-claim support scores. When present, claim scores populate `GroundingSupport.confidence_scores`; otherwise the answer-level `support_score` is used as a fallback. |
| `limits` | `GroundingLimits \| None` | `GroundingLimits(max_facts=200)` | Capacity limits applied before sending requests. Only the first `limits.max_facts` chunks are sent. |
| `client` | `GroundedGenerationServiceAsyncClient \| None` | `None` | Optional pre-constructed async client, for example with custom credentials. When omitted, ADK creates one per event loop on first use with Application Default Credentials. |

### `FactChunk` metadata mapping

Each `FactChunk` accepts `text` (required), `title`, `link`, and `attributes`
(`dict[str, str]`). When sending facts to Discovery Engine, the client populates
default `"title"` and `"source"` entries in the fact's attributes from `title`
and `link` without overwriting keys you explicitly set in `attributes`.

When mapping the response into `types.GroundingMetadata`:

- Each cited chunk becomes a `types.GroundingChunk` with `retrieved_context`
  populated from the API response, falling back to the matching input
  `FactChunk` for `text`, `title`, `uri`, and `custom_metadata`.
- Only claims with `grounding_check_required=True` and valid citation indices
  become `types.GroundingSupport` entries. Non-factual statements such as
  greetings are omitted from both `grounding_supports` and `num_claims`.

### Retries, timeouts, and error handling

- **Retries and timeouts**: Each API attempt uses a 20-second timeout. The
  client automatically retries transient `ResourceExhausted` (429),
  `ServiceUnavailable` (503), and `DeadlineExceeded` (504) errors with
  exponential backoff (starting at 1 second, up to 10 seconds between attempts,
  and a 60-second total retry deadline).
- **Non-raising API errors**: Errors derived from `GoogleAPIError` are logged as
  warnings and returned in `GroundingResult` with `status` set to
  `REJECTED_TOO_LONG` or `API_ERROR` and `metadata=None`.
- **Raised exceptions**: Authentication failures (`GoogleAuthError`) when
  constructing the default client and non-API exceptions propagate to the
  caller.

## Limitations

- **Experimental release**: The `CheckGroundingClient` class is marked
  experimental under `FeatureName.CHECK_GROUNDING` and emits a one-time
  `UserWarning` when enabled unless experimental warnings are suppressed.
- **Python only**: Discovery Engine grounding is currently implemented only in
  ADK Python.
- **API input limits**: By default, `CheckGroundingClient` sends at most 200
  facts (`GroundingLimits.max_facts`) and silently drops facts beyond that
  limit. The Discovery Engine CheckGrounding API also enforces limits of 10,000
  characters per fact and 4,096 tokens per answer candidate; answers exceeding
  the token limit return `GroundingStatus.REJECTED_TOO_LONG`.
- **UTF-8 byte offsets**: The `start_index` and `end_index` values in
  `GroundingSupport.segment` are UTF-8 byte offsets returned by the Discovery
  Engine API, not Python character indices. Convert them when slicing strings
  that contain multi-byte characters.
- **Event-loop client lifecycle**: Auto-created async gRPC clients bind to the
  running event loop. Call `await client.close()` on the same event loop when
  shutting down to release transport resources.

## Additional resources

- [Check grounding API documentation](https://docs.cloud.google.com/generative-ai-app-builder/docs/check-grounding)
- [CheckGrounding REST API reference](https://docs.cloud.google.com/generative-ai-app-builder/docs/reference/rest/v1/projects.locations.groundingConfigs/check)
- [Discovery Engine IAM roles and permissions](https://docs.cloud.google.com/iam/docs/roles-permissions/discoveryengine)
- [Callbacks in ADK](/callbacks/)
- [Grounding in ADK](/grounding/)
- [Connect to Google Cloud and Agent Platform](/get-started/google-cloud/)
