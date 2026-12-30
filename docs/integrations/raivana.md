---
catalog_title: Raivana
catalog_description: Refuse tool calls that would leak private data
catalog_icon: /integrations/assets/raivana.png
catalog_tags: ["mcp"]
---

# Raivana plugin for ADK

[Raivana](https://github.com/michaelcgood/raivana) is an ADK plugin that tracks session state and refuses tool calls that would complete the "lethal trifecta": once a session has both read private data and ingested untrusted input, egress tool calls (anything that can send data out, including MCP toolsets) are refused with a structured error. It is local and offline, and it fails closed.

## Installation

```bash
pip install "raivana[adk]"
```

## Usage

```python
from google.adk.agents import Agent
from google.adk.apps import App
from raivana.adk_plugin import RaivanaPlugin

agent = Agent(name="assistant", model="gemini-2.5-flash", tools=[...])
app = App(name="assistant", root_agent=agent, plugins=[RaivanaPlugin()])
```

No further wiring is needed: classification is by tool name and argument shape, and both legs of the trifecta are detected from tool results. When a call is refused, the model sees `{"error": "raivana: egress refused ..."}` and the decision is written to the plugin's audit log.

## Learn more

See the [Raivana ADK documentation](https://github.com/michaelcgood/raivana/blob/main/docs/adk.md) for the full reference.
