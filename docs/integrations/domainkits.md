---
catalog_title: DomainKits
catalog_description: Search newly registered domains, WHOIS, DNS and nameservers
catalog_icon: /integrations/assets/domainkits.png
catalog_tags: ["data", "mcp"]
---

# DomainKits MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

The [DomainKits MCP server](https://domainkits.com/mcp) connects your ADK agent
to [DomainKits](https://domainkits.com), a domain search and intelligence
service. Your agent can search newly registered domains, list the domains on a
nameserver, look up WHOIS and DNS records, and check availability using natural
language, for example "Find domains registered in the last 30 days that contain
paypal".

The hosted server runs at `https://api.domainkits.com/v1/mcp` over streamable
HTTP, so there is no server to install.

## Use cases

- **Brand protection**: Search newly registered domains that contain your brand
  name, and check which typosquat variants of your domain are registered.

- **Threat investigation**: Start from a suspicious domain, read its WHOIS and
  DNS records, then list other domains on the same nameserver.

- **Domain name research**: Check availability and price, and search expired,
  deleted and aged domains.

- **Trend research**: Look up keyword search volume and registration trends by
  TLD.

## Prerequisites

- Install ADK with the MCP extra: `pip install "google-adk[mcp]"`
- For higher limits, create a
  [DomainKits account](https://domainkits.com/register) and copy your API key

The server also accepts connections without an API key, with usage limits.

## Use with agent

=== "Python"

    === "Remote MCP Server"

        ```python
        from google.adk.agents import Agent
        from google.adk.tools.mcp_tool import McpToolset
        from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

        root_agent = Agent(
            model="gemini-flash-latest",
            name="domainkits_agent",
            instruction="Help users research domain names",
            tools=[
                McpToolset(
                    connection_params=StreamableHTTPConnectionParams(
                        url="https://api.domainkits.com/v1/mcp",
                        timeout=30,
                    ),
                )
            ],
        )
        ```

## Available tools

### Search

Tool | Description
---- | -----------
`nrds` | Search domains registered in the last 60 days by keyword
`ns_reverse` | List the domains on a nameserver, filtered by TLD, keyword or length
`active` | Search more than 360 million registered domains
`expired` | Search domains that are expired, in redemption or pending delete
`deleted` | Search domains that were deleted after expiring
`aged` | Search registered domains with 5 to 20+ years of history

### Lookup

Tool | Description
---- | -----------
`whois` | Registrar, dates, status and nameservers of a domain
`dns` | A, AAAA, MX, NS, TXT, CNAME and SOA records
`ip_lookup` | Network operator and location of an IP address or domain
`available` | Availability and price of one domain
`bulk_available` | Registration status of up to 50 domains

### Research

Tool | Description
---- | -----------
`typosquat` | Generate typosquat variants and check which are registered
`domain_changes` | Status changes of premium .com domains over 7 days
`tld_trends` | Registration trends of a gTLD over time
`keywords_trends` | Keyword registration statistics
`keyword_data` | Search volume, CPC and competition of a keyword
`backlink_summary` | Backlink profile of a domain

The server also provides tools for comparing TLDs, pricing, registrar details
and saved preferences.

## Configuration

To use your account's limits, send your API key in the `X-API-Key` header:

```python
connection_params=StreamableHTTPConnectionParams(
    url="https://api.domainkits.com/v1/mcp",
    headers={"X-API-Key": "YOUR_DOMAINKITS_API_KEY"},
    timeout=30,
)
```

## Additional resources

- [DomainKits MCP server](https://domainkits.com/mcp)
- [DomainKits API documentation](https://domainkits.com/dev/api-docs)
