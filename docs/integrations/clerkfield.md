---
catalog_title: Clerkfield
catalog_description: Verify U.S. businesses against state registries and search UCC liens
catalog_icon: /integrations/assets/clerkfield.png
catalog_tags: ["mcp"]
---

# Clerkfield MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [Clerkfield MCP server](https://github.com/bramontiventures/clerkfield-mcp)
connects your ADK agent to [Clerkfield](https://clerkfield.com/), which checks
U.S. businesses against the official Secretary of State registry of the state
where they were formed, and searches UCC lien filings by business or by lender.
Your agent can answer questions such as "Is Acme Holdings LLC registered and
active in Delaware?" or "Which lenders have filed UCC liens against this
company in Florida?".

Every answer comes from the state's own records and names its source and the
date of the data. The server is hosted at `https://clerkfield.com/mcp` over
streamable HTTP, so there is nothing to install: the agent connects to the
remote endpoint directly.

## Use cases

- **Know your business (KYB) checks**: Confirm that a business is registered and
  active, and get a pass, review or fail verdict with the reasons, plus the legal
  name, entity ID, formation date, addresses, registered agent and, where the
  state lists them, the officers. Pass the applicant's name to check whether it
  appears among the officers.

- **Lending and underwriting**: List the UCC financing statements filed against
  a business before funding it, with the secured parties, dates, status and
  collateral, to see who has already lent to it.

- **Lender research**: Search UCC filings by secured party to see which
  businesses a given lender has filed against, in the states that allow search
  by lender.

- **Follow a filing**: Open one UCC filing by its file number, with its
  continuations, amendments and terminations.

## Prerequisites

- A working [ADK installation](/get-started/installation/), with MCP support:
    - Python: `pip install "google-adk[mcp]"`
    - TypeScript: `npm install @google/adk @modelcontextprotocol/sdk`
- A Clerkfield API key: create a free account at
  [clerkfield.com/app](https://clerkfield.com/app#signup), open your profile and
  create a key

## Use with agent

The agent connects to the hosted Clerkfield MCP server over streamable HTTP and
authenticates with your API key in the `Authorization` header.

=== "Python"

    ```python
    from google.adk.agents import Agent
    from google.adk.tools.mcp_tool import McpToolset
    from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

    CLERKFIELD_API_KEY = "YOUR_CLERKFIELD_API_KEY"

    root_agent = Agent(
        model="gemini-flash-latest",
        name="clerkfield_agent",
        instruction=(
            "You help verify U.S. businesses. Use the Clerkfield tools to check a "
            "business against its state registry and to search UCC liens. Always "
            "give the state the business was formed in, and report the verdict, "
            "the reasons and the source of the data."
        ),
        tools=[
            McpToolset(
                connection_params=StreamableHTTPConnectionParams(
                    url="https://clerkfield.com/mcp",
                    headers={"Authorization": f"Bearer {CLERKFIELD_API_KEY}"},
                ),
            )
        ],
    )
    ```

=== "TypeScript"

    ```typescript
    import { LlmAgent, MCPToolset } from "@google/adk";

    const CLERKFIELD_API_KEY = "YOUR_CLERKFIELD_API_KEY";

    const rootAgent = new LlmAgent({
        model: "gemini-flash-latest",
        name: "clerkfield_agent",
        instruction:
            "You help verify U.S. businesses. Use the Clerkfield tools to check a " +
            "business against its state registry and to search UCC liens. Always " +
            "give the state the business was formed in, and report the verdict, " +
            "the reasons and the source of the data.",
        tools: [
            new MCPToolset({
                type: "StreamableHTTPConnectionParams",
                url: "https://clerkfield.com/mcp",
                transportOptions: {
                    requestInit: {
                        headers: {
                            Authorization: `Bearer ${CLERKFIELD_API_KEY}`,
                        },
                    },
                },
            }),
        ],
    });

    export { rootAgent };
    ```

## Available tools

Tool | Description
---- | -----------
`verify_business` | Check a business against the registry of the state it was formed in. Returns pass, review or fail with flags (name match, active status, months in business, whether the owner is listed) and the state's record. Optional UCC lien search and OFAC sanctions screening in the same call
`search_liens` | List UCC financing statements filed against a business (debtor) or by a lender (secured party), newest first, with a summary of active, lapsed and terminated filings
`get_lien_filing` | Open one UCC filing by its file number, with its continuations, amendments and terminations
`find_related_businesses` | Find companies that share a registered agent, an officer or an address with a business (Florida for now)
`get_coverage` | List which states each check covers, and what each state's free records leave out

## Notes

- **Coverage varies by state.** Business checks, lien search and search by lender
  are each available in a different set of states. Call `get_coverage`, or read
  [clerkfield.com/coverage](https://clerkfield.com/coverage), for the current
  list.
- **Some searches take longer.** Clerkfield reads some states' records when you
  search, so a call can take from a second to about a minute, depending on the
  state.

## Additional resources

- [Clerkfield MCP server repository](https://github.com/bramontiventures/clerkfield-mcp)
- [Clerkfield API documentation](https://clerkfield.com/docs)
- [Clerkfield homepage](https://clerkfield.com/)
- [Create a Clerkfield API key](https://clerkfield.com/app#signup)
