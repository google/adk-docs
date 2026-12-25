---
catalog_title: KaiCalls
catalog_description: Phone businesses, ask a question, and return what they said
catalog_icon: /integrations/assets/kaicalls.png
catalog_tags: ["connectors"]
---

# KaiCalls plugin for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

The [`kaicalls` Python package](https://github.com/KaiCalls/kaicalls-python)
gives your ADK agent a tool that phones a business in the US or Canada. Your
agent passes a phone number and a question. [KaiCalls](https://www.kaicalls.com/)
places the call, talks to whoever picks up, and returns a written summary of
what they said.

## Use cases

- **Stock and price checks**: Ask local suppliers whether a part is in stock and
  what it costs, then compare the answers.

- **Hours and availability**: Confirm holiday hours, wait times, or open
  appointment slots that are not listed online.

- **Order and service status**: Ask a shop whether a repair or an order is ready.

## Prerequisites

- Python 3.10 or later
- A [KaiCalls API key](https://www.kaicalls.com/docs/api/quickstart) with the
  `calls:write` and `calls:read` scopes
- The ID of the KaiCalls assistant that places the calls, which the
  [quickstart](https://www.kaicalls.com/docs/api/quickstart) shows how to find

Calls cost $0.22 a minute, billed by the second. New accounts start with $5 of
call credit and do not need a card.

## Installation

```bash
pip install "kaicalls[google-adk]"
```

## Use with agent

Set your credentials as environment variables:

```bash
export KAICALLS_API_KEY="YOUR_KAICALLS_API_KEY"
export KAICALLS_AGENT_ID="YOUR_KAICALLS_AGENT_ID"
```

Then add the phone tools to your agent:

```python
from google.adk.agents import Agent
from kaicalls.google_adk import phone_tools

root_agent = Agent(
    model="gemini-flash-latest",
    name="phone_agent",
    instruction=(
        "Help users get answers from businesses by phone. "
        "Report what the business said."
    ),
    tools=phone_tools(require_confirmation=True),
)
```

This agent places real calls to real businesses. With `require_confirmation=True`,
ADK pauses before each call so that a person can approve the number and the
question. For supported session services, see
[Known limitations](/tools-custom/confirmation/#known-limitations).

## Available tools

Tool | Description
---- | -----------
`call_business` | Phone a business, ask a question, and return what they said
`check_call` | Get the result of a call that was still in progress

A call can take several minutes. If it is still in progress after
`wait_timeout` seconds, the agent receives a call ID to use with `check_call`
and is told not to call the business again. If the business is outside calling hours
(8 AM to 9 PM local time), the call is scheduled and the agent is told when it
goes out.

## Configuration

The `phone_tools()` function accepts these arguments:

Argument | Description | Default
-------- | ----------- | -------
`agent_id` | ID of the KaiCalls assistant that places the calls | `KAICALLS_AGENT_ID` environment variable
`api_key` | Your KaiCalls API key | `KAICALLS_API_KEY` environment variable
`require_confirmation` | Pause for approval before each call | `False`
`wait_timeout` | Seconds to wait for a call to finish | `600`

## Additional resources

- [kaicalls on PyPI](https://pypi.org/project/kaicalls/)
- [kaicalls-python on GitHub](https://github.com/KaiCalls/kaicalls-python)
- [KaiCalls API documentation](https://www.kaicalls.com/docs/api)
