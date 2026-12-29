# Set up ADK and build a first agent

Install Agents CLI, then follow its workflow skill to build an Agent
Development Kit (ADK) agent with the user.

## 1. Install Agents CLI

Skip to step 2 if the `google-agents-cli-*` skills are already loaded.

Tell the user what setup does: it installs the `agents-cli` command and 7
skills into every coding agent on this machine, and checks for existing model
credentials (Google Cloud or a Gemini API key). Ask whether to run it as is,
with `--dry-run` to print the commands first, or with `--workspace` to keep the
skills in this project, and wait for the answer.
Details: https://google.github.io/agents-cli/guide/security/

```shell
uvx google-agents-cli setup
```

If `uvx` is missing, ask the user before you install uv:
https://docs.astral.sh/uv/getting-started/installation/

## 2. Follow the workflow skill

Read the `google-agents-cli-workflow` `SKILL.md` (printed on the last line of
`setup`, or already loaded if you skipped step 1) and follow it in this
session. When it points to another `google-agents-cli-*` skill, read that
skill's `SKILL.md` from the same directory.

- Build with ADK.
- Include the ADK language as one of the choices you ask the user: Python, Go,
  or experimental Agents CLI templates for TypeScript, Java, or Kotlin.
