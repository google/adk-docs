---
catalog_title: Load Web Page
catalog_description: Fetch a public URL and extract its readable text content
catalog_icon: /integrations/assets/adk.png
catalog_tags: ["google"]
---

# Load Web Page tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v0.1.0</span><span class="lst-typescript">TypeScript v1.5.0</span>
</div>

The Load Web Page tool fetches a single public HTTP or HTTPS web page and
returns its readable plain text. It strips HTML markup and short noise lines,
letting your agent read articles, documentation pages, or reference URLs
provided by a user or discovered during a workflow. Because the tool runs as a
standard function tool in your application, it works with any model supported by
ADK and applies built-in URL validation checks to help mitigate server-side
request forgery (SSRF).

## Use cases

- **Page summarization**: Fetch an article, blog post, or documentation URL and
  summarize its key points for the user.
- **Reference lookup**: Read a specific release note, specification, or FAQ page
  so the agent answers questions from current page text.
- **Multi-step web research**: Pair URL fetching with a search tool so the agent
  can locate relevant links and then read individual pages in detail.

## Prerequisites

- A supported runtime: Python 3.11 or later, or Node.js for TypeScript (the
  TypeScript tool relies on Node.js networking modules and is not included in
  browser builds).
- Model credentials configured for ADK, such as a Gemini API key
  (`GOOGLE_API_KEY`) or Google Cloud Vertex AI credentials.

## Installation

=== "Python"

    The `load_web_page` function requires `beautifulsoup4` and `lxml`, which are
    not installed with the base `google-adk` package. Install ADK with the
    `extensions` extra:

    ```bash
    pip install "google-adk[extensions]"
    ```

    If you prefer not to install the full `extensions` extra, you can install
    the parser packages directly alongside `google-adk`:

    ```bash
    pip install google-adk beautifulsoup4 lxml
    ```

=== "TypeScript"

    The Load Web Page tool is included in the core `@google/adk` package with no
    additional dependencies:

    ```bash
    npm install @google/adk
    ```

## Use with agent

Attach the tool to an agent's `tools` list so the model can fetch public URLs on
demand.

=== "Python"

    Import `load_web_page` from `google.adk.tools.load_web_page`. This function
    is not re-exported from the top-level `google.adk.tools` package. Passing
    the function directly in `tools` wraps it automatically as a `FunctionTool`.

    ```python
    from google.adk.agents import Agent
    from google.adk.tools.load_web_page import load_web_page

    root_agent = Agent(
        model="gemini-flash-latest",
        name="web_reader_agent",
        instruction=(
            "You are a helpful assistant that reads public web pages. "
            "Use the load_web_page tool to fetch a URL and answer questions "
            "based on its text."
        ),
        tools=[load_web_page],
    )
    ```

=== "TypeScript"

    Import the pre-configured `LOAD_WEB_PAGE` `FunctionTool` from `@google/adk`
    and add it to your `LlmAgent`.

    ```typescript
    import { LlmAgent, LOAD_WEB_PAGE } from "@google/adk";

    const rootAgent = new LlmAgent({
      model: "gemini-flash-latest",
      name: "web_reader_agent",
      instruction:
        "You are a helpful assistant that reads public web pages. " +
        "Use the load_web_page tool to fetch a URL and answer questions " +
        "based on its text.",
      tools: [LOAD_WEB_PAGE],
    });

    export { rootAgent };
    ```

### Call directly or set a custom timeout

You can also call the underlying fetch function directly in application code. In
TypeScript, you can pass `LoadWebPageOptions` to customize the request timeout
or wrap `loadWebPage` in a custom `FunctionTool` for an agent.

=== "Python"

    ```python
    from google.adk.tools.load_web_page import load_web_page

    page_text = load_web_page("https://example.com")
    print(page_text)
    ```

=== "TypeScript"

    Call `loadWebPage` directly in an async function with a custom timeout:

    ```typescript
    import { loadWebPage } from "@google/adk";

    async function fetchSummarySource() {
      const pageText = await loadWebPage("https://example.com", {
        timeoutMs: 10_000,
      });
      console.log(pageText);
    }

    fetchSummarySource();
    ```

    To use a custom timeout with an agent, wrap `loadWebPage` in a
    `FunctionTool`:

    ```typescript
    import { FunctionTool, LlmAgent, loadWebPage } from "@google/adk";
    import { z } from "zod";

    const customLoadWebPage = new FunctionTool({
      name: "load_web_page",
      description:
        "Fetches the content at the given URL and returns the readable text extracted from the page.",
      parameters: z.object({
        url: z.string().describe("The URL to fetch and extract text from."),
      }),
      execute: ({ url }) => loadWebPage(url, { timeoutMs: 10_000 }),
    });

    const rootAgent = new LlmAgent({
      model: "gemini-flash-latest",
      name: "web_reader_agent",
      instruction: "Fetch public web pages and summarize them for the user.",
      tools: [customLoadWebPage],
    });

    export { rootAgent };
    ```

## Available tools

| Tool | Parameter | Description |
| :--- | :--- | :--- |
| `load_web_page` | `url` (`string`) | Fetches a public HTTP or HTTPS URL and returns the extracted plain text from the page. |

## Configuration

The TypeScript `loadWebPage` function accepts an optional `LoadWebPageOptions`
object:

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `timeoutMs` | `number` | `30000` | Request timeout in milliseconds (30 seconds by default). |

In Python, `load_web_page(url: str) -> str` exposes only the `url` argument so
the timeout stays out of the model's function-calling schema. It uses a built-in
30-second socket timeout, a 60-second total body-read deadline, and a 10 MiB
streamed response size limit.

## Request validation and extraction behavior

Because a model can supply untrusted URLs, the Load Web Page tool applies URL
validation checks to help mitigate server-side request forgery (SSRF) and
normalizes output before returning it to the agent.

!!! note "Defense in depth"

    The built-in URL and IP checks are application-level controls, not a full
    network sandbox. In production or restricted environments, combine this tool
    with network-level egress policies, and treat fetched web page text as
    untrusted input to your agent.

- **Allowed schemes**: Accepts only `http` and `https` URLs. Other schemes such
  as `file://` are rejected before any network call.
- **Host and IP filtering**: Blocks `localhost` and `*.localhost` hostnames,
  resolves hostnames via DNS, and rejects any non-global IPv4 or IPv6 address.
  Blocked ranges include loopback, private networks, link-local addresses
  (including cloud metadata endpoints such as `169.254.169.254`), shared address
  space (`100.64.0.0/10`), multicast, reserved ranges, and IPv6 addresses that
  embed non-global IPv4 targets (IPv4-mapped, IPv4-compatible, 6to4, and NAT64).
  Python also blocks `metadata`, `metadata.goog`, `*.local`, `*.internal`, and
  `*.metadata.goog` hostnames lexically, and pins direct connections to the
  vetted IP address while preserving the `Host` header and TLS hostname checks.
- **No redirects**: Disables automatic HTTP redirect following. Any non-200 HTTP
  response, including `301` or `302` redirects, returns the failure string.
- **Text extraction**: Strips HTML tags and returns lines with more than three
  words to filter out navigation links and short labels. In Python, the tool
  parses HTML with BeautifulSoup and `lxml` (starting in ADK Python v2.15.0,
  characters in unspaced scripts such as Chinese, Japanese, and Thai are counted
  individually so pages in those languages are retained). In TypeScript, the
  tool removes `<script>`, `<style>`, and comment blocks, strips remaining tags,
  and decodes common HTML entities.
- **Uniform failure response**: Returns `"Failed to fetch url: <url>"` instead
  of raising an exception for blocked hosts, unsupported schemes, non-200
  statuses, timeouts, oversized responses, or network errors. This lets the
  agent recover cleanly without revealing which check rejected the URL. Note
  that in Python, missing `beautifulsoup4` or `lxml` dependencies still raise an
  `ImportError`.

## Limitations

- **Static HTML only**: Fetches the raw HTTP response without executing
  JavaScript. Client-side rendered pages may return incomplete or empty text.
- **No redirects or authentication**: Does not follow HTTP `3xx` redirects or
  send custom authentication headers or cookies. URLs that redirect (for
  example, from `http://` to `https://`, or shortened URLs) or require login
  return `"Failed to fetch url: <url>"`.
- **Short lines removed**: Lines with three or fewer words, such as brief
  headings, menu labels, or short table cells, are filtered out of the returned
  text.
- **Public network targets only**: Cannot reach local development servers,
  loopback addresses, or internal network hosts.
- **TypeScript runtime considerations**: Global `fetch` performs its own DNS
  resolution at connect time, leaving a residual DNS-rebinding window between
  the pre-flight DNS check and the HTTP connection. TypeScript also does not
  enforce a response body size cap and is available only in Node.js environments.
- **Python proxy considerations**: When `HTTP_PROXY` or `HTTPS_PROXY` is set,
  the proxy resolves hostnames remotely so connection IP pinning does not apply.
  ADK still screens blocked hostnames and locally resolvable private addresses,
  but egress control for proxy-only hostnames depends on the proxy's own egress
  policy.

## Additional resources

- [Google Search tool for ADK](/integrations/google-search/)
- [Enterprise Web Search tool for ADK](/integrations/enterprise-web-search/)
- [Configure ADK agents as MCP servers](/tools-custom/mcp-tools/agent-as-server/) (includes an example exposing `load_web_page` over MCP)
- [Custom function tools](/tools-custom/function-tools/)
- [Python API reference: `google.adk.tools.load_web_page`](/api-reference/python/google-adk.html#google-adk-tools-load-web-page-module)
- [TypeScript API reference: `LOAD_WEB_PAGE`](/api-reference/typescript/variables/LOAD_WEB_PAGE.html)
- [Python source (`load_web_page.py`)](https://github.com/google/adk-python/blob/main/src/google/adk/tools/load_web_page.py)
- [TypeScript source (`load_web_page.ts`)](https://github.com/google/adk-js/blob/main/core/src/tools/load_web_page.ts)
