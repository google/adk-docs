# Discovery Engine Search tool for ADK

Supported in ADKPython v1.16.0Preview

The `DiscoveryEngineSearchTool` class connects your Agent Development Kit (ADK) agent to the Google Cloud Discovery Engine Search API (v1beta) so the agent can query enterprise data stores and search engines. Unlike server-side grounding with [`VertexAiSearchTool`](/integrations/agent-search/), `DiscoveryEngineSearchTool` runs as a standard ADK `FunctionTool`: you can combine it with other tools in the same agent, it works with any model that supports function calling, and it supports both unstructured chunk retrieval and structured document retrieval.

Preview

The Discovery Engine Search tool is a preview release. It may have limitations and is not recommended for production use.

## Use cases

- **Multi-tool enterprise search**: Combine enterprise search with function tools, Model Context Protocol (MCP) tools, or other multi-tool-compatible tools in a single agent without triggering the single-tool-per-agent grounding limit on Gemini models before 3.0.
- **Structured and unstructured data stores**: Search both unstructured document collections for chunk excerpts and structured data stores for document fields, using automatic mode detection or explicit `SearchResultMode` selection.
- **Multiple data stores in one agent**: Register multiple `DiscoveryEngineSearchTool` instances with custom `name` and `description` values so the model can choose which knowledge base to search.

## Prerequisites

- Python 3.11 or later with ADK Python installed (`v1.16.0` or later for basic usage; `v2.14.0` or later for all documented options, including `SearchResultMode` and `location` from `v1.28.0`, `name` and `description` from `v2.13.0`, dictionary `data_store_specs`, and the ADK 2.x `google-adk[gcp]` extra).
- A Google Cloud project with the Discovery Engine API enabled and an existing data store or search engine. See [Get started with custom search](https://cloud.google.com/generative-ai-app-builder/docs/try-enterprise-search) to create a data store and locate its resource ID.
- [Application Default Credentials (ADC)](https://cloud.google.com/docs/authentication/application-default-credentials) configured in your environment with permissions to call the Discovery Engine Search API, for example by running `gcloud auth application-default login` locally or attaching a service account in Google Cloud.
- Model credentials configured for your agent, such as a Gemini API key or Google Cloud credentials.

## Installation

Install ADK with the `gcp` extra, which includes the `google-cloud-discoveryengine` client library required by `DiscoveryEngineSearchTool`:

```bash
pip install "google-adk[gcp]"
```

## Use with agent

Instantiate `DiscoveryEngineSearchTool` with either a `data_store_id` or a `search_engine_id` and pass it in your agent's `tools` list.

```python
from google.adk.agents import Agent
from google.adk.tools import DiscoveryEngineSearchTool

DATA_STORE_ID = (
    "projects/YOUR_PROJECT_ID/locations/global/"
    "collections/default_collection/dataStores/YOUR_DATA_STORE_ID"
)

search_tool = DiscoveryEngineSearchTool(
    data_store_id=DATA_STORE_ID,
    max_results=5,
)

root_agent = Agent(
    model="gemini-flash-latest",
    name="discovery_engine_search_agent",
    instruction=(
        "Answer user questions using the discovery_engine_search tool to "
        "retrieve information from the internal knowledge base. Cite the "
        "title and URL of the returned results when available."
    ),
    tools=[search_tool],
)
```

### Choose a search result mode

Use `search_result_mode` with `SearchResultMode` to control how Discovery Engine returns results:

- **Auto-detect (`search_result_mode=None`, default)**: On the first search call, the tool tries `SearchResultMode.CHUNKS`. If the API rejects chunk mode because the data store or engine contains structured data, the tool automatically retries with `SearchResultMode.DOCUMENTS` and caches the detected mode for subsequent queries on that tool instance.
- **`SearchResultMode.CHUNKS`**: Returns document chunks with `title`, `url`, and `content` containing the chunk text. Works with unstructured data stores that have chunking enabled.
- **`SearchResultMode.DOCUMENTS`**: Returns document results with `title`, `url`, and `content`. For structured data stores, `content` contains the JSON-serialized remaining `struct_data` fields. For unstructured data stores, `content` contains extracted snippets, or extractive answers when the API returns no snippets. Required for structured data stores.

Setting `search_result_mode` explicitly avoids the initial probe round-trip on structured data stores:

```python
from google.adk.agents import Agent
from google.adk.tools import DiscoveryEngineSearchTool, SearchResultMode

DATA_STORE_ID = (
    "projects/YOUR_PROJECT_ID/locations/global/"
    "collections/default_collection/dataStores/YOUR_STRUCTURED_DATA_STORE_ID"
)

structured_search_tool = DiscoveryEngineSearchTool(
    data_store_id=DATA_STORE_ID,
    search_result_mode=SearchResultMode.DOCUMENTS,
    filter='category: ANY("engineering")',
    max_results=10,
)

root_agent = Agent(
    model="gemini-flash-latest",
    name="structured_search_agent",
    instruction=(
        "Search the engineering catalog with discovery_engine_search and "
        "answer user questions using the returned documents."
    ),
    tools=[structured_search_tool],
)
```

### Search an engine with data store specs and custom tool names

When searching a Discovery Engine search engine (`search_engine_id`), you can scope the query to specific data stores and per-store filters using `data_store_specs`. You can also set custom `name` and `description` values so an agent can use multiple `DiscoveryEngineSearchTool` instances side by side:

```python
from google.adk.agents import Agent
from google.adk.tools import DiscoveryEngineSearchTool
from google.genai import types

SEARCH_ENGINE_ID = (
    "projects/YOUR_PROJECT_ID/locations/eu/"
    "collections/default_collection/engines/YOUR_ENGINE_ID"
)
POLICY_DATA_STORE_ID = (
    "projects/YOUR_PROJECT_ID/locations/eu/"
    "collections/default_collection/dataStores/YOUR_POLICY_DATA_STORE_ID"
)

policy_search = DiscoveryEngineSearchTool(
    search_engine_id=SEARCH_ENGINE_ID,
    data_store_specs=[
        types.VertexAISearchDataStoreSpec(
            data_store=POLICY_DATA_STORE_ID,
            filter='status: ANY("active")',
        )
    ],
    name="search_company_policies",
    description="Search active company policy documents in the EU data store.",
)

root_agent = Agent(
    model="gemini-flash-latest",
    name="policy_assistant",
    instruction=(
        "Use search_company_policies to answer questions about active company "
        "policies."
    ),
    tools=[policy_search],
)
```

Because `SEARCH_ENGINE_ID` includes `/locations/eu/`, the tool automatically routes requests to the EU Discovery Engine API endpoint (`eu-discoveryengine.googleapis.com`).

## Selection guidance

Choose between `DiscoveryEngineSearchTool` and [`VertexAiSearchTool`](/integrations/agent-search/) based on how you want search to run:

- Use **`DiscoveryEngineSearchTool`** when you need to combine search with other tools in the same agent, use non-Gemini models, explicitly choose `SearchResultMode.CHUNKS` or `SearchResultMode.DOCUMENTS`, or customize the tool's name and description across multiple data stores.
- Use **`VertexAiSearchTool`** when you want Gemini server-side grounding with built-in `grounding_metadata` citations and attribution. When an agent has multiple tools or agent transfers, setting `bypass_multi_tools_limit=True` on `VertexAiSearchTool` automatically substitutes `DiscoveryEngineSearchTool`, which requires `google-adk[gcp]` and runs without `grounding_metadata`.

## Available tools

| Tool name                                          | Class                       | Description                                                                                                                                                                                                                                                  |
| -------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `discovery_engine_search` (overridable via `name`) | `DiscoveryEngineSearchTool` | Executes a `query: str` search against the configured Discovery Engine data store or search engine and returns `{"status": "success", "results": [{"title": "...", "url": "...", "content": "..."}, ...]}` or `{"status": "error", "error_message": "..."}`. |

The module also exports `SearchResultMode` (`CHUNKS`, `DOCUMENTS`), available from both `google.adk.tools` and `google.adk.tools.discovery_engine_search_tool`.

## Configuration

The `DiscoveryEngineSearchTool` constructor accepts the following parameters:

| Parameter            | Type                                              | Default | Description                                                                                                                                                                                                                                                                                               |
| -------------------- | ------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data_store_id`      | `str \| None`                                     | `None`  | Full Discovery Engine data store resource ID (`projects/{project}/locations/{location}/collections/{collection}/dataStores/{dataStore}`). Specify either `data_store_id` or `search_engine_id`, not both.                                                                                                 |
| `data_store_specs`   | `list[types.VertexAISearchDataStoreSpec] \| None` | `None`  | Specific data stores and optional per-store filters to search within an engine. Requires `search_engine_id`. You can also pass dictionaries that match the Discovery Engine `DataStoreSpec` shape.                                                                                                        |
| `search_engine_id`   | `str \| None`                                     | `None`  | Full Discovery Engine search engine resource ID (`projects/{project}/locations/{location}/collections/{collection}/engines/{engine}`). Specify either `search_engine_id` or `data_store_id`, not both.                                                                                                    |
| `filter`             | `str \| None`                                     | `None`  | Filter expression applied to the search request. See [Filter search for structured data](https://cloud.google.com/generative-ai-app-builder/docs/filter-search-metadata).                                                                                                                                 |
| `max_results`        | `int \| None`                                     | `None`  | Maximum number of results to return per search call, which maps to `page_size`.                                                                                                                                                                                                                           |
| `search_result_mode` | `SearchResultMode \| None`                        | `None`  | Keyword-only. Result format (`SearchResultMode.CHUNKS` or `SearchResultMode.DOCUMENTS`). When `None`, auto-detects by trying `CHUNKS` first and falling back to `DOCUMENTS` for structured data stores.                                                                                                   |
| `location`           | `str \| None`                                     | `None`  | Keyword-only. Optional API endpoint location override, such as `"global"`, `"us"`, or `"eu"`. When you omit this parameter, the tool infers the location from `data_store_id` or `search_engine_id` and defaults to `"global"`. Raises `ValueError` if it conflicts with the location in the resource ID. |
| `name`               | `str \| None`                                     | `None`  | Keyword-only. Custom tool name advertised to the model. Defaults to `"discovery_engine_search"`.                                                                                                                                                                                                          |
| `description`        | `str \| None`                                     | `None`  | Keyword-only. Custom tool description advertised to the model. Defaults to the `discovery_engine_search` docstring.                                                                                                                                                                                       |

## Limitations

- **No model `grounding_metadata`**: Because this tool runs as a client-side `FunctionTool` rather than Gemini server-side grounding, responses return search results in the tool output dictionary instead of populating `event.grounding_metadata`.
- **Default serving config and credentials**: The tool always queries the `default_config` serving configuration and authenticates using Application Default Credentials (resolved eagerly during tool instantiation, so missing credentials fail at startup) rather than per-user OAuth tokens.

## Additional resources

- [Agent Search tool for ADK](/integrations/agent-search/)
- [Grounding with Search for agents](/grounding/grounding_with_search/)
- [Limitations for ADK tools](/tools/limitations/#one-tool-one-agent)
- [Discovery Engine documentation](https://cloud.google.com/generative-ai-app-builder/docs/introduction)
- [Filter search metadata syntax](https://cloud.google.com/generative-ai-app-builder/docs/filter-search-metadata)
- [Discovery Engine locations](https://cloud.google.com/generative-ai-app-builder/docs/locations)
