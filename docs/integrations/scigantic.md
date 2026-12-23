---
catalog_title: Scigantic
catalog_description: Find public scientific datasets and get code to load them
catalog_icon: /integrations/assets/scigantic.png
catalog_tags: ["data", "mcp"]
---

# Scigantic MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [Scigantic MCP server](https://github.com/Scigantic/scigantic-mcp) connects
your ADK agent to [Scigantic](https://scigantic.com/), a catalog of more than
8,000 public scientific datasets in genomics, single-cell biology, structural
biology and cryo-EM, neuroscience, chemistry, earth science and other fields.
For each dataset the agent can read its license and storage location, see its
file layout and columns, and get code that loads it, so it can check whether a
dataset fits a task before downloading anything.

The server is hosted at `https://api.scigantic.com/mcp/catalog` over streamable
HTTP. It is read-only and needs no account or API key.

## Use cases

- **Find data for an analysis**: Search the catalog in plain language, such as
  "protein-ligand binding affinity benchmark" or "EEG motor imagery", and get
  ranked datasets with a short summary of each.

- **Check a dataset before using it**: Read a dataset's license, DOI and storage
  location, and its schema card: file formats, columns, sample rows and
  the dataset's own README or data dictionary.

- **Load the data**: Get copy-paste code that reads the dataset from its public
  storage, or a worked starter notebook.

- **Go from a paper to its data**: Look up an arXiv paper by ID or title and get
  the datasets it uses.

## Prerequisites

- A working [ADK installation](/get-started/installation/) with MCP support
- No API key. The Scigantic catalog endpoint is public.

ADK's MCP tools depend on the MCP SDK, which is an optional install:

=== "Python"

    ```bash
    pip install "google-adk[mcp]"
    ```

=== "TypeScript"

    ```bash
    npm install @google/adk @modelcontextprotocol/sdk
    ```

## Use with agent

=== "Python"

    ```python
    from google.adk.agents import Agent
    from google.adk.tools.mcp_tool import McpToolset
    from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

    root_agent = Agent(
        model="gemini-flash-latest",
        name="scigantic_agent",
        instruction=(
            "You help researchers find public scientific datasets. Use the "
            "Scigantic tools to search the catalog, check a dataset's license "
            "and file layout, and give code to load it."
        ),
        tools=[
            McpToolset(
                connection_params=StreamableHTTPConnectionParams(
                    url="https://api.scigantic.com/mcp/catalog",
                ),
            )
        ],
    )
    ```

=== "TypeScript"

    ```typescript
    import { LlmAgent, MCPToolset } from "@google/adk";

    const rootAgent = new LlmAgent({
        model: "gemini-flash-latest",
        name: "scigantic_agent",
        instruction:
            "You help researchers find public scientific datasets. Use the " +
            "Scigantic tools to search the catalog, check a dataset's license " +
            "and file layout, and give code to load it.",
        tools: [
            new MCPToolset({
                type: "StreamableHTTPConnectionParams",
                url: "https://api.scigantic.com/mcp/catalog",
            }),
        ],
    });

    export { rootAgent };
    ```

Then ask the agent questions such as:

- "Find a public protein-ligand binding affinity benchmark and tell me its
  license."
- "What files are in the SEA-AD single-cell dataset, and how do I load them in
  Python?"
- "Which datasets does the paper 'Attention Is All You Need' use?"

## Available tools

Tool | Description
---- | -----------
`search_archives` | Search the catalog by natural-language query and return ranked datasets
`get_archive` | Get a dataset's metadata: description, license, author, DOI and storage location
`get_schema_card` | Get a dataset's schema card: file format, columns, sample rows and its README or data dictionary
`list_archive_files` | List a sample of the files in a dataset's storage
`get_data_access` | Get the storage location and code to load a dataset in your own environment
`get_sample_notebook` | Get a pre-executed starter notebook that loads and explores the dataset
`lookup_paper` | Look up an arXiv paper by ID or title and return the datasets it uses
`search` | Search the catalog and return results as a list of IDs, titles and URLs
`fetch` | Fetch one dataset by ID with its description, storage location and schema card

## Additional resources

- [Scigantic MCP server repository](https://github.com/Scigantic/scigantic-mcp)
- [Scigantic MCP server guide](https://scigantic.com/blog/scigantic-mcp-server)
- [Scigantic developer docs](https://scigantic.com/developers)
- [Scigantic homepage](https://scigantic.com/)
