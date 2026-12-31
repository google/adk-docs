---
catalog_title: Environment Toolset
catalog_description: Create local and custom compute environments for files, scripts, and code execution
catalog_icon: /integrations/assets/adk.png
catalog_tags: ["code", "google"]
---

# Environment Toolsets for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v1.29.0</span><span class="lst-kotlin">Kotlin v1.4.0</span>
</div>

Some types of tasks, particularly coding and file operations, require an agent
to interact with a compute environment that can run code and operate on files
that persist across multiple agent requests. The ***EnvironmentToolset*** class
for ADK allows agents to interact with an environment to perform file operations
and execute shell commands. The Environment Toolset is designed as a general
framework for configuring and using local or remote execution environments with
ADK agents. ADK provides a [***LocalEnvironment***](#local-environment)
implementation for local execution. For remote E2B sandboxes, see
[E2B sandbox for ADK](/integrations/e2b-sandbox/).

!!! example "Experimental in Kotlin"
    The Environment Toolset feature is experimental in ADK Kotlin. This feature
    may change in future releases and is not recommended for production use.

## Get started

Enable local environment interactions by adding the ***EnvironmentToolset***
with a ***LocalEnvironment*** instance to your agent's tools.

=== "Python"

    ```python
    from google.adk import Agent
    from google.adk.environment import LocalEnvironment
    from google.adk.tools.environment import EnvironmentToolset

    root_agent = Agent(
        model="gemini-flash-latest",
        name="my_agent",
        instruction="""
        You are a helpful AI assistant that can use the local environment
        to execute commands and file I/O. Follow the rules of the
        environment and the user's instructions.
        """,
        tools=[
            EnvironmentToolset(
                environment=LocalEnvironment(),
            ),
        ],
    )
    ```

=== "Kotlin"

    ```kotlin
    import com.google.adk.kt.agents.Instruction
    import com.google.adk.kt.agents.LlmAgent
    import com.google.adk.kt.annotations.ExperimentalEnvironmentApi
    import com.google.adk.kt.environment.LocalEnvironment
    import com.google.adk.kt.models.Gemini
    import com.google.adk.kt.tools.environment.EnvironmentToolset

    @OptIn(ExperimentalEnvironmentApi::class)
    val rootAgent =
        LlmAgent(
            model = Gemini(name = "gemini-flash-latest"),
            name = "my_agent",
            instruction =
                Instruction(
                    """
                    You are a helpful AI assistant that can use the local environment
                    to execute commands and file I/O. Follow the rules of the
                    environment and the user's instructions.
                    """.trimIndent(),
                ),
            toolsets =
                listOf(
                    EnvironmentToolset(
                        environment = LocalEnvironment(),
                    ),
                ),
        )
    ```

For full implementation details, see the following code examples:
- Python: [Local environment sample](https://github.com/google/adk-python/tree/main/contributing/samples/environment_and_skills/local_environment)
for Python,
- Kotlin: [LocalEnvironmentDemoAgent](https://github.com/google/adk-kotlin/blob/main/examples/src/main/kotlin/com/google/adk/kt/examples/environment/LocalEnvironmentDemoAgent.kt)

### Try with agent

You can interact with an agent configured with the Environment Toolset by
providing prompts that require file operations and command execution. Try the
following prompt in an interactive session with an agent:

```none
Write a Python file named hello.py to the working directory
that prints 'Hello from ADK!'. Then read the file to verify
its contents, and finally execute it using a command.
```

Based on these instructions, the agent performs the following operations:

-   Write File: The agent writes a `hello.py` file with the content "Hello
    from ADK!".
-   Read File: The agent reads the `hello.py` file and verifies its content.
-   Execute: The agent runs the `hello.py` file and returns the output.

## LocalEnvironment {#local-environment}

The ***LocalEnvironment*** class is an environment implementation provided by
ADK for use with ***Environment Toolset***. This environment provides the
following capabilities:

-   **Local Execution:** Run shell commands and scripts directly on the
    local machine using Python asyncio subprocesses.
-   **File Operations:** Create, read, and modify files within a specified
    working directory.
-   **Customization:** Configure custom environment variables and working
    directories for the agent's workspace.
-   **Framework Compatibility:** Works with both ADK 1.0 and ADK 2.0
    framework versions, including graph-based workflows.

### Configuration options

The ***LocalEnvironment*** class supports the following parameters:

-   **working_dir**: (optional) The directory where the agent will perform
    file operations and execute commands. Setting a working directory means
    that any generated files are still accessible after the agent runs. For
    more details, see [File persistence](#file-persistence).
-   **env_vars**: (optional) A dictionary of environment variables to be set
    for the execution context.
-   **max_output chars**: (optional) A parameter to use with `EnvironmentToolset` to limit the maximum number of characters returned from file reads or command executions. This helps prevent large file contents or command outputs from exceeding the agent's context window limit.

The following code sample shows how to set these options for a
***LocalEnvironment*** object:

=== "Python"

    ```python
    local_environment=LocalEnvironment(
        working_dir="/tmp/my_agent_workspace",
        env_vars={"PORT": "8080", "LOG_LEVEL": "DEBUG"},
    )
    ```

=== "Kotlin"

    ```kotlin
    @OptIn(ExperimentalEnvironmentApi::class)
    val localEnvironment =
        LocalEnvironment(
            workingDir = "/tmp/my_agent_workspace",
            envVars = mapOf("PORT" to "8080", "LOG_LEVEL" to "DEBUG"),
        )
    ```

### File operations

The ***LocalEnvironment*** implementation includes the following tools an
agent can run within a local compute environment:

-   ***ReadFile***: Read an existing text file based on agent instructions. It supports reading specific line ranges (start_line, end_line) to manage context window limits.
-   ***EditFile***: Perform surgical text replacements in an existing file. It requires an exact old_string that appears exactly once in the file, replacing it with a new_string.
-   ***WriteFile***: Create or overwrite a text file based on agent instructions. Use this for new files or full rewrites.
-   ***Execute***: Execute terminal commands, including running installers,
    shell scripts, and program code, based on agent instructions. It is recommended to use ReadFile instead of shell commands (like cat, head, tail) for file reading.

!!! danger "Danger: Potential data loss, code execution"

    Executing terminal commands in a local environment can cause loss
    of data and impact the execution of code and applications in that
    environment. Exercise caution and consider implementing human
    permission checks before allowing agents to change files and execute
    commands.

### File persistence {#file-persistence}

Files and file output generated with the ***LocalEnvironment*** are placed in a
temporary directory by default. That directory is removed when an agent is shut
down, for example, when exiting an ADK Web session. However, if you set a
***working directory*** for the environment, any files written there *are not
removed* after the agent shuts down.

**Tip:** If you want more control over how files are persisted between agent
sessions, use [***Artifacts***](/artifacts/) and the Artifact
Service to upload and download files to the environment.

## Custom environments

The ***EnvironmentToolset*** architecture is designed to be extensible so you
can build your own custom environments, including remote environments. We
encourage you to build execution environments for use with this feature using
the
[BaseEnvironment](https://github.com/google/adk-python/blob/main/src/google/adk/environment/_base_environment.py)
class. You can review the code for the
[LocalEnvironment](https://github.com/google/adk-python/blob/main/src/google/adk/environment/_local_environment.py)
implementation to help you get started.
