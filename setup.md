# Set up ADK and build a first agent

Install Agents CLI, then follow its workflow skill to build an Agent
Development Kit (ADK) agent with the user.

## 1. Install Agents CLI

Skip to step 2 if the `google-agents-cli-*` skills are already loaded.

Tell the user what setup does: it installs the `agents-cli` command and 7
skills into every coding agent on this machine, and checks for existing model
credentials (Google Cloud or a Gemini API key). Ask whether to run it as is or
with `--workspace` to keep the skills in this project, and wait for the answer.
Details: https://google.github.io/agents-cli/guide/security/

```shell
uvx google-agents-cli setup
```

If `uvx` is missing, ask the user before you install uv:
https://docs.astral.sh/uv/getting-started/installation/

## 2. Follow the workflow skill

Read the `SKILL.md` that setup prints on its last line and follow it in this
session. When it points to another `google-agents-cli-*` skill, read that
skill's `SKILL.md` from the same directory.

- Build with ADK only; do not offer other frameworks or framework extensions.
- Include the ADK language as one of the choices you ask the user: Python
  (recommended), Go, or experimental TypeScript, Java, or Kotlin.
- Before running the agent, ask how the user wants to authenticate to models
  (for example, a Gemini API key from Google AI Studio at
  https://aistudio.google.com/app/apikey, Google Cloud, or another model
  provider ADK supports). Google Cloud is only needed when deploying.
