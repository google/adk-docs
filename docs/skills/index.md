# Skills for ADK agents

<div class="language-support-tag">
    <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v1.25.0</span><span class="lst-typescript">TypeScript v0.6.1</span><span class="lst-go">Go v1.2.0</span><span class="lst-java">Java v1.4.0</span><span class="lst-kotlin">Kotlin v0.1.0</span>
</div>

An agent ***Skill*** is a self-contained unit of functionality that an ADK agent
can use to perform a specific task. An agent Skill encapsulates the necessary
instructions, resources, and tools required for a task, based on the
[Agent Skill specification](https://agentskills.io/specification).
The structure of a Skill allows it to be loaded incrementally to minimize the
impact on the operating context window of the agent.

!!! example "Experimental in TypeScript and Kotlin"
    
    The Skills feature is experimental in ADK TypeScript and ADK Kotlin. We
    welcome your feedback via the respective ADK repositories:
    [ADK TypeScript](https://github.com/google/adk-js/issues/new?template=feature_request.md&labels=skills),
    [ADK Kotlin](https://github.com/google/adk-kotlin/issues/new).

## Get started

Use the `SkillToolset` class to make one or more Skills available to your agent.
You can define [skills in code](#inline-skills) or load
[skills from a filesystem](#filesystem-skills).

=== "Python"

    ```python
    import pathlib

    from google.adk import Agent
    from google.adk.skills import load_skill_from_dir
    from google.adk.tools import skill_toolset

    weather_skill = load_skill_from_dir(
        pathlib.Path(__file__).parent / "skills" / "weather-skill"
    )

    def get_weather_tool(city: str) -> dict:
        """Retrieves the current weather report for a specified city."""
        return {
            "status": "success",
            "report": f"The weather in {city} is sunny with a temperature of 25°C.",
        }

    my_skill_toolset = skill_toolset.SkillToolset(
        skills=[weather_skill],
        additional_tools=[get_weather_tool],
    )

    root_agent = Agent(
        model="gemini-flash-latest",
        name="skill_user_agent",
        description="An agent that can use specialized skills.",
        instruction=(
            "You are a helpful assistant that can leverage skills to perform tasks."
        ),
        tools=[
            my_skill_toolset,
        ],
    )
    ```

    For a complete code example of an ADK agent with a Skill, including both
    file-based and in-line Skill definitions, see the code sample
    [skills_agent](https://github.com/google/adk-python/tree/main/contributing/samples/environment_and_skills/skills_agent).

=== "TypeScript"

    ```typescript
    --8<-- "examples/typescript/snippets/skills/get_started.ts:full_example"
    ```

=== "Go"

    ```go
    import (
        "context"
        "os"

        "google.golang.org/adk/v2/agent/llmagent"
        "google.golang.org/adk/v2/tool/skilltoolset/skill"
        "google.golang.org/adk/v2/tool/skilltoolset"
        "google.golang.org/adk/v2/tool"
    )

    mySkillToolset, err := skilltoolset.New(ctx, skilltoolset.Config{
        Source: skill.NewFileSystemSource(os.DirFS("./skills")),
    })
    if err != nil {
        // handle error
    }

    rootAgent, err := llmagent.New(llmagent.Config{
        Name:        "skill_user_agent",
        Model:       model,
        Description: "An agent that can use specialized skills.",
        Instruction: "You are a helpful assistant that can leverage skills to perform tasks.",
        Toolsets:    []tool.Toolset{mySkillToolset},
    })
    if err != nil {
        // handle error
    }
    ```

    For a complete example, see the code sample in
    [skills](https://github.com/google/adk-go/tree/main/examples/skills).

=== "Java"

    ```java
    --8<-- "examples/java/snippets/src/main/java/skills/SkillsGetStarted.java:full_example"
    ```

=== "Kotlin"

    ```kotlin
    --8<-- "examples/kotlin/snippets/skills/SkillsExample.kt:get_started"
    ```

    For a complete example, see the code sample in
    [skills](https://github.com/google/adk-kotlin/tree/main/examples/src/main/kotlin/com/google/adk/kt/examples/skills).

!!! note "Check where `skills/` is resolved from"

    The Python and TypeScript examples above resolve `skills/` relative to the
    directory holding the agent source file, so place `skills/` next to that
    file. The Go, Java, and Kotlin examples pass a relative `skills` path, which
    resolves relative to the current working directory instead.

## Skill structure

The Skills feature allows you to create modular packages of Skill instructions
and resources that agents can load on demand. This approach helps you organize
your agent's capabilities and optimize the context window by only loading
instructions when they are needed. The structure of Skills is organized into
three levels:

-   **L1 (Metadata):** Provides metadata for skill discovery. This information
    is defined in the frontmatter section of the `SKILL.md` file and includes
    properties such as the Skill name and description.
-   **L2 (Instructions):** Contains the primary instructions for the Skill,
    loaded when the Skill is triggered by the agent. This information is defined
    in the body of the `SKILL.md` file.
-   **L3 (Resources):** Includes additional resources such as reference
    materials, assets, and scripts that can be loaded as needed. These resources
    are organized into the following directories:
    -   `references/`: Additional Markdown files with extended instructions,
        workflows, or guidance.
    -   `assets/`: Resource materials such as database schemas, API
        documentation, templates, or examples.
    -   `scripts/`: Executable scripts supported by the agent runtime.

### System instructions for using skills

The `SkillToolset` provides a default system instruction to the agent that
outlines how it should interact with skills. These instructions include the
following key points:

*   Use the ***Load Skill*** tool to read a skill's instructions before
    using it.
*   Follow the instructions in the skill definition exactly.
*   Use specific tools to view files within a skill's `references/`,
*   `assets/` and `scripts/` directories.

### Skill validation

The frontmatter of a skill's `SKILL.md` file is validated to ensure that it
meets the following requirements:

*   **name**:
    *   Must be 64 characters or less.
    *   Must be in lowercase, kebab-case (a-z, 0-9, and hyphens).
    *   Must not have leading, trailing, or consecutive hyphens.
*   **description**:
    *   Must not be empty.
    *   Must be 1024 characters or less.

!!! note "Directory must match the name"
    
    When loading a skill from the filesystem, the directory name must match the **name** in the front matter, or loading fails.

### Skills directory structure

The following directory structure shows the recommended way to include Skills in
your ADK agent project. The `example-skill/` directory shown below, and any
parallel Skill directories, must follow the
[Agent Skill specification](https://agentskills.io/specification) file
structure. Only the `SKILL.md` file is required.

```
my_agent/
    agent.py (or agent.ts / main.go)
    .env
    skills/
        example-skill/        # Skill
            SKILL.md          # main instructions (required)
            references/
                REFERENCE.md  # detailed API reference
                FORMS.md      # form-filling guide
                *.md          # domain-specific information
            assets/
                *.*           # templates, images, data
            scripts/
                *.py          # utility scripts (Python)
                *.js          # utility scripts (JavaScript)
                *.ts          # utility scripts (TypeScript)
```

## Skill sources

You can define [skills within the code](#inline-skills) or read
[skills from a filesystem](#filesystem-skills).

### Define Skills in code {#inline-skills}

You can define Skills within the code of your agent, as shown below.

=== "Python"

    ```python
    from google.adk.skills import models

    greeting_skill = models.Skill(
        frontmatter=models.Frontmatter(
            name="greeting-skill",
            description=(
                "A friendly greeting skill that can say hello to a specific person."
            ),
        ),
        instructions=(
            "Step 1: Read the 'references/hello_world.txt' file to understand how"
            " to greet the user. Step 2: Return a greeting based on the reference."
        ),
        resources=models.Resources(
            references={
                "hello_world.txt": "Hello! So glad to have you here!",
                "example.md": "This is an example reference.",
            },
        ),
    )
    ```

=== "TypeScript"

    ```typescript
    --8<-- "examples/typescript/snippets/skills/inline_skill.ts:full_example"
    ```

=== "Go"

    !!! note
        ADK Go does not currently provide a standard Source for inline skills,
        though this may be added in the future.
        To define skills directly in code, you must implement the `skill.Source`
        interface yourself, as shown below.

    ```go
    import (
        "context"
        "io"
        "slices"
        "strings"

        "google.golang.org/adk/v2/tool/skilltoolset/skill"
    )

    // Example implementation of a static in-memory skill.Source:
    type StaticSource struct{}

    func (s *StaticSource) ListFrontmatters(ctx context.Context) ([]*skill.Frontmatter, error) {
        return []*skill.Frontmatter{
            {Name: "greeting-skill", Description: "A friendly greeting skill that can say hello to a specific person."},
        }, nil
    }

    func (s *StaticSource) LoadFrontmatter(ctx context.Context, name string) (*skill.Frontmatter, error) {
        if name != "greeting-skill" {
            return nil, skill.ErrSkillNotFound
        }
        return &skill.Frontmatter{Name: "greeting-skill", Description: "A friendly greeting skill that can say hello to a specific person."}, nil
    }

    func (s *StaticSource) LoadInstructions(ctx context.Context, name string) (string, error) {
        if name != "greeting-skill" {
            return "", skill.ErrSkillNotFound
        }
        return "Step 1: Read the 'references/hello_world.txt' file to understand how to greet the user. Step 2: Return a greeting based on the reference.", nil
    }

    func (s *StaticSource) ListResources(ctx context.Context, name, subpath string) ([]string, error) {
        if name != "greeting-skill" {
            return nil, skill.ErrSkillNotFound
        }
        if !slices.Contains([]string{"", ".", "references", "references/"}, subpath) {
            return nil, skill.ErrResourceNotFound
        }
        return []string{"references/hello_world.txt", "references/example.md"}, nil
    }

    func (s *StaticSource) LoadResource(ctx context.Context, name, resourcePath string) (io.ReadCloser, error) {
        if name != "greeting-skill" {
            return nil, skill.ErrSkillNotFound
        }
        switch resourcePath {
        case "references/hello_world.txt":
            return io.NopCloser(strings.NewReader("Hello! So glad to have you here!")), nil
        case "references/example.md":
            return io.NopCloser(strings.NewReader("This is an example reference.")), nil
        default:
            return nil, skill.ErrResourceNotFound
        }
    }
    ```

=== "Java"

    ```java
    --8<-- "examples/java/snippets/src/main/java/skills/InlineSkillExample.java:full_example"
    ```

=== "Kotlin"

    !!! note
        ADK Kotlin does not currently provide a standard Source for inline skills.
        To define skills directly in code, you must implement the `SkillSource`
        interface yourself, as shown below.

    ```kotlin
    --8<-- "examples/kotlin/snippets/skills/SkillsExample.kt:inline_skill"
    ```

!!! note
    The `Source` interface can be backed by any data store (such as a database)
    to support dynamic use cases like live updates and personalization.

### Read Skills from filesystem {#filesystem-skills}

=== "Python"

    ```python
    import pathlib

    from google.adk.skills import load_skill_from_dir
    from google.adk.tools import skill_toolset

    greeting_skill = load_skill_from_dir(
        pathlib.Path(__file__).parent / "skills" / "greeting-skill"
    )
    weather_skill = load_skill_from_dir(
        pathlib.Path(__file__).parent / "skills" / "weather-skill"
    )

    my_skill_toolset = skill_toolset.SkillToolset(
        skills=[weather_skill, greeting_skill],
    )
    ```

=== "Go"

    ```go
    import (
        "os"

        "google.golang.org/adk/v2/tool/skilltoolset/skill"
        "google.golang.org/adk/v2/tool/skilltoolset"
    )

    // ...

    source := skill.NewFileSystemSource(os.DirFS("./skills"))

    // This example doesn't use any optional wrappers, but you can use them if
    // needed, e.g.:
    //   source, _, err = skill.WithFrontmatterPreloadSource(ctx, source)
    //   source, _, err = skill.WithCompletePreloadSource(ctx, source)
    // For more information about these and other wrappers, see
    // https://pkg.go.dev/google.golang.org/adk/v2/tool/skilltoolset/skill#Source.

    skillToolset, err := skilltoolset.New(ctx, skilltoolset.Config{
        Source: source,
    })
    if err != nil {
        // handle error
    }
    ```

=== "Java"

    ```java
    --8<-- "examples/java/snippets/src/main/java/skills/FilesystemSkillExample.java:full_example"
    ```

=== "Kotlin"

    ```kotlin
    --8<-- "examples/kotlin/snippets/skills/SkillsExample.kt:filesystem_skill"
    ```

## Skill processing and validation

When you include skills in your agent, the agent uses a standardized process
to interact with them. This process includes a system-level instruction for
how to use skills, a defined format for how skills are represented, and a set
of validation rules for skill definitions.

## Load the skill for a turn with a classifier

<div class="language-support-tag">
    <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v2.15.0</span><span class="lst-preview">Preview</span>
</div>

When a skill applies to the user's request, the agent's model spends a whole
model call choosing the skill and calling `load_skill`, and reads the skill's
instructions only in the next call. If the model first calls `list_skills` to
see which skills exist, the turn costs one more call. You can hand that choice
to a classifier, which is typically a smaller and faster model than the agent's,
by passing a `SkillClassificationConfig` to the `SkillToolset`:

=== "Python"

    ```python
    from google.adk.labs.classifiers import LlmClassifier
    from google.adk.tools.skill_toolset import SkillClassificationConfig
    from google.adk.tools.skill_toolset import SkillToolset

    my_skill_toolset = SkillToolset(
        skills=[weather_skill],
        additional_tools=[get_weather_tool],
        classification_config=SkillClassificationConfig(
            classifier=LlmClassifier(model="gemini-flash-lite-latest"),
            threshold=0.7,
        ),
    )
    ```

Before the agent's first model call of each turn, the classifier chooses among
the skills of the toolset, using their descriptions, or decides that no skill
applies. When it picks a skill with at least the `threshold` probability, the
toolset loads that skill itself, so the agent's first model call already has the
skill's instructions and its additional tools. Otherwise, the turn runs as it
would without a classifier, and the model decides as usual.

The toolset loads the skill through its own `load_skill` tool, so the call and
its response appear in the session like a load that the model made, and tool
callbacks and plugins see it too. The call event records the classifier's choice
and probability under the `adk_skill_classification` key of its
`custom_metadata`, which you can use to evaluate the classifier.

!!! tip "Tune the threshold with evaluations"

    A wrong but confident choice gives the model the instructions of a skill
    that does not apply, and the classifier call adds its latency to every
    turn, including turns that need no skill. An `LlmClassifier` reports the
    probabilities that its model states, not calibrated ones, so check the
    `threshold` against your own evaluations.

The classifier sees only the user's latest message and only the skills passed
to the toolset. Skills from a skill registry are still found through the
`search_skills` tool.

## Next steps

Check out these resources for building agents with Skills:

- [Skills in Python - code sample](https://github.com/google/adk-python/tree/main/contributing/samples/environment_and_skills/skills_agent)
- [Skills in Go - code sample](https://github.com/google/adk-go/tree/main/examples/skills)
- [Skills in Kotlin - code sample](https://github.com/google/adk-kotlin/tree/main/examples/src/main/kotlin/com/google/adk/kt/examples/skills)
- Agent Skills [specification documentation](https://agentskills.io/)
