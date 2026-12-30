---
catalog_title: Apache Airflow
catalog_description: Run agents in scheduled data pipelines with connection-based tools
catalog_icon: /integrations/assets/apache-airflow.png
catalog_tags: ["data"]
---

# Apache Airflow plugin for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

The [Apache Airflow common AI provider](https://airflow.apache.org/docs/apache-airflow-providers-common-ai/stable/frameworks/adk.html)
lets you run ADK agents as Airflow tasks. The agent, runner and sessions stay plain ADK.
Airflow adds a toolset, `AirflowTools`, that gives the agent your warehouse, object
storage and other systems through Airflow connections, with Airflow's secret masker
applied to every tool result.

## Use cases

- **Scheduled agents**: Run an agent on a schedule, after an upstream task, or when
  an Airflow asset updates, with Airflow's retries, alerting and logs.
- **Governed data access**: Query databases and read object storage through
  connections your deployment already manages, limited to the tables, paths and
  methods you allow.
- **Agents inside pipelines**: Pass an agent's answer to downstream tasks as an
  XCom, so a failed write retries without running the agent again.

## Prerequisites

- Apache Airflow 3.0, 3.2, or 3.3 and later. ADK does not install alongside Airflow 3.1.
- An Airflow connection for the data the agent reads, such as a database whose hook
  is a `DbApiHook`.
- A Gemini API key in `GOOGLE_API_KEY` on the Airflow workers. See
  [Google Gemini models](/agents/models/google-gemini/).

## Installation

```bash
pip install "apache-airflow-providers-common-ai[sql]>=1.2.0" "google-adk>=2.9.1"
```

ADK requires `websockets` below 16, and the constraints files of Airflow 3.3 pin a
newer one. The [Airflow guide](https://airflow.apache.org/docs/apache-airflow-providers-common-ai/stable/frameworks/adk.html#installation)
shows how to install against a constraints file with that one pin changed.

## Use with agent

Build the agent inside the task, so connections are read when the task runs:

```python
import asyncio

from airflow.sdk import dag, task


@dag(schedule="@daily")
def adk_sql_analyst():
    @task(retries=2)
    def answer(question: str = "Which customer has the highest ARR?") -> str:
        from google.adk.agents import Agent
        from google.adk.runners import InMemoryRunner
        from google.genai import types

        from airflow.providers.common.ai.tools.adk import AirflowTools
        from airflow.providers.common.ai.toolsets.sql import SQLToolset

        root_agent = Agent(
            model="gemini-flash-latest",
            name="sql_analyst",
            instruction="Use list_tables, get_schema and query to answer the question.",
            tools=[AirflowTools(SQLToolset(db_conn_id="warehouse", allowed_tables=["customers"]))],
        )

        async def run() -> str:
            runner = InMemoryRunner(agent=root_agent, app_name="airflow")
            session = await runner.session_service.create_session(app_name="airflow", user_id="airflow")
            message = types.Content(role="user", parts=[types.Part(text=question)])
            result = ""
            async for event in runner.run_async(
                user_id="airflow", session_id=session.id, new_message=message
            ):
                if event.is_final_response() and event.content and event.content.parts:
                    result = "".join(part.text or "" for part in event.content.parts)
            return result

        return asyncio.run(run())

    answer()


adk_sql_analyst()
```

The task returns the agent's final answer as its XCom. Airflow does not checkpoint
an ADK agent: if the task fails and retries, the agent runs again from the prompt,
so model calls are made again and tools run again. Tools that change data need to be
safe to repeat.

## Available tools

Toolset | Tools the agent gets
------- | --------------------
`SQLToolset` | `list_tables`, `get_schema`, `query` and `check_query` against any database with a `DbApiHook`, read-only unless you allow writes
`ObjectStorageToolset` | `list_files`, `get_file_info` and `read_file` under one path in S3, GCS, Azure Blob Storage or any store `ObjectStoragePath` opens
`HookToolset` | The methods you list from any Airflow hook, one tool per method

## Additional resources

- [Airflow guide for ADK](https://airflow.apache.org/docs/apache-airflow-providers-common-ai/stable/frameworks/adk.html)
- [apache-airflow-providers-common-ai on PyPI](https://pypi.org/project/apache-airflow-providers-common-ai/)
- [Provider source on GitHub](https://github.com/apache/airflow/tree/main/providers/common/ai)
