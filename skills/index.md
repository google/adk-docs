# Skills for ADK agents

Supported in ADKPython v1.25.0TypeScript v0.6.1Go v1.2.0Java v1.4.0Kotlin v0.1.0

An agent ***Skill*** is a self-contained unit of functionality that an ADK agent can use to perform a specific task. An agent Skill encapsulates the necessary instructions, resources, and tools required for a task, based on the [Agent Skill specification](https://agentskills.io/specification). The structure of a Skill allows it to be loaded incrementally to minimize the impact on the operating context window of the agent.

Experimental in TypeScript and Kotlin

The Skills feature is experimental in ADK TypeScript and ADK Kotlin. We welcome your feedback via the respective ADK repositories: [ADK TypeScript](https://github.com/google/adk-js/issues/new?template=feature_request.md&labels=skills), [ADK Kotlin](https://github.com/google/adk-kotlin/issues/new).

## Get started

Use the `SkillToolset` class to make one or more Skills available to your agent. You can define [skills in code](#inline-skills) or load [skills from a filesystem](#filesystem-skills).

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

For a complete code example of an ADK agent with a Skill, including both file-based and in-line Skill definitions, see the code sample [skills_agent](https://github.com/google/adk-python/tree/main/contributing/samples/environment_and_skills/skills_agent).

```typescript
import {Agent, FunctionTool, SkillToolset, loadSkillFromDir} from '@google/adk';
import * as path from 'node:path';
import {z} from 'zod';

const weatherSkill = await loadSkillFromDir(
  path.join(__dirname, 'skills/weather_skill')
);

const getWeatherTool = new FunctionTool({
  name: 'get_weather',
  description: 'Gets the weather for a given location.',
  parameters: z.object({
    location: z.string().describe('The city and state, e.g. San Francisco, CA'),
  }),
  execute: async ({location}) => {
    return {
      location,
      temperature: '72°F',
      condition: 'Sunny',
    };
  },
});

const mySkillToolset = new SkillToolset([weatherSkill], {
  additionalTools: [getWeatherTool],
});

const rootAgent = new Agent({
  model: 'gemini-flash-latest',
  name: 'skill_user_agent',
  description: 'An agent that can use specialized skills.',
  instruction:
    'You are a helpful assistant that can leverage skills to perform tasks.',
  tools: [mySkillToolset],
});

export default rootAgent;
```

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

For a complete example, see the code sample in [skills](https://github.com/google/adk-go/tree/main/examples/skills).

```java
import com.google.adk.agents.LlmAgent;
import com.google.adk.skills.LocalSkillSource;
import com.google.adk.tools.Annotations.Schema;
import com.google.adk.tools.FunctionTool;
import com.google.adk.tools.skills.SkillToolset;
import java.nio.file.Path;
import java.util.Map;

public class SkillsGetStarted {

  @Schema(
      name = "get_weather",
      description = "Retrieves the current weather report for a specified city.")
  public static Map<String, Object> getWeather(
      @Schema(name = "city", description = "The city to get the weather report for.") String city) {
    return Map.of(
        "status", "success",
        "report", "The weather in " + city + " is sunny with a temperature of 25°C.");
  }

  public static LlmAgent createAgent() {
    // LocalSkillSource discovers every skill directory under the base directory.
    SkillToolset mySkillToolset = new SkillToolset(new LocalSkillSource(Path.of("skills")));
    FunctionTool getWeatherTool = FunctionTool.create(SkillsGetStarted.class, "getWeather");

    return LlmAgent.builder()
        .model("gemini-flash-latest")
        .name("skill_user_agent")
        .description("An agent that can use specialized skills.")
        .instruction("You are a helpful assistant that can leverage skills to perform tasks.")
        // Pass additional tools alongside SkillToolset in tools().
        .tools(mySkillToolset, getWeatherTool)
        .build();
  }
}
```

```kotlin
// NewFileSystemSource discovers every skill directory under the base directory,
// so there is no per-skill load call.
val mySkillToolset = SkillToolset(NewFileSystemSource("skills"))

val skillUserAgent =
    LlmAgent(
        name = "skill_user_agent",
        model = Gemini(name = "gemini-flash-latest"),
        description = "An agent that can use specialized skills.",
        instruction =
            Instruction("You are a helpful assistant that can leverage skills to perform tasks."),
        // A SkillToolset contributes only the skill tools. Any other tool the agent
        // needs is passed separately in `tools`.
        toolsets = listOf(mySkillToolset),
    )
```

For a complete example, see the code sample in [skills](https://github.com/google/adk-kotlin/tree/main/examples/src/main/kotlin/com/google/adk/kt/examples/skills).

Check where `skills/` is resolved from

The Python and TypeScript examples above resolve `skills/` relative to the directory holding the agent source file, so place `skills/` next to that file. The Go, Java, and Kotlin examples pass a relative `skills` path, which resolves relative to the current working directory instead.

## Skill structure

The Skills feature allows you to create modular packages of Skill instructions and resources that agents can load on demand. This approach helps you organize your agent's capabilities and optimize the context window by only loading instructions when they are needed. The structure of Skills is organized into three levels:

- **L1 (Metadata):** Provides metadata for skill discovery. This information is defined in the frontmatter section of the `SKILL.md` file and includes properties such as the Skill name and description.
- **L2 (Instructions):** Contains the primary instructions for the Skill, loaded when the Skill is triggered by the agent. This information is defined in the body of the `SKILL.md` file.
- **L3 (Resources):** Includes additional resources such as reference materials, assets, and scripts that can be loaded as needed. These resources are organized into the following directories:
  - `references/`: Additional Markdown files with extended instructions, workflows, or guidance.
  - `assets/`: Resource materials such as database schemas, API documentation, templates, or examples.
  - `scripts/`: Executable scripts supported by the agent runtime.

### System instructions for using skills

The `SkillToolset` provides a default system instruction to the agent that outlines how it should interact with skills. These instructions include the following key points:

- Use the ***Load Skill*** tool to read a skill's instructions before using it.
- Follow the instructions in the skill definition exactly.
- Use specific tools to view files within a skill's `references/`,
- `assets/` and `scripts/` directories.

### Skill validation

The frontmatter of a skill's `SKILL.md` file is validated to ensure that it meets the following requirements:

- **name**:
  - Must be 64 characters or less.
  - Must be in lowercase, kebab-case (a-z, 0-9, and hyphens).
  - Must not have leading, trailing, or consecutive hyphens.
- **description**:
  - Must not be empty.
  - Must be 1024 characters or less.

Directory must match the name

When loading a skill from the filesystem, the directory name must match the **name** in the front matter, or loading fails.

### Skills directory structure

The following directory structure shows the recommended way to include Skills in your ADK agent project. The `example-skill/` directory shown below, and any parallel Skill directories, must follow the [Agent Skill specification](https://agentskills.io/specification) file structure. Only the `SKILL.md` file is required.

```text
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

You can define [skills within the code](#inline-skills) or read [skills from a filesystem](#filesystem-skills).

### Define Skills in code

You can define Skills within the code of your agent, as shown below.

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

```typescript
import {Agent, Skill, SkillToolset} from '@google/adk';

const greetingSkill: Skill = {
  frontmatter: {
    name: 'greeting-skill',
    description: 'A friendly greeting skill that can say hello to a specific person.',
  },
  instructions:
    "Step 1: Read the 'references/hello_world.txt' file to understand how to greet the user. Step 2: Return a greeting based on the reference.",
  resources: {
    references: {
      'hello_world.txt': 'Hello! So glad to have you here!',
      'example.md': 'This is an example reference.',
    },
  },
};

const mySkillToolset = new SkillToolset([greetingSkill]);

const rootAgent = new Agent({
  model: 'gemini-flash-latest',
  name: 'greeting_agent',
  description: 'An agent that uses an inline greeting skill.',
  instruction: 'You are a helpful assistant that uses skills to greet people.',
  tools: [mySkillToolset],
});

export default rootAgent;
```

Note

ADK Go does not currently provide a standard Source for inline skills, though this may be added in the future. To define skills directly in code, you must implement the `skill.Source` interface yourself, as shown below.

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

```java
import com.google.adk.agents.LlmAgent;
import com.google.adk.skills.Frontmatter;
import com.google.adk.skills.InMemorySkillSource;
import com.google.adk.skills.SkillSource;
import com.google.adk.tools.skills.SkillToolset;

public class InlineSkillExample {

  public static LlmAgent createAgent() {
    SkillSource greetingSkillSource =
        InMemorySkillSource.builder()
            .skill("greeting-skill")
            .frontmatter(
                Frontmatter.builder()
                    .name("greeting-skill")
                    .description(
                        "A friendly greeting skill that can say hello to a specific person.")
                    .build())
            .instructions(
                "Step 1: Read the 'references/hello_world.txt' file to understand how to greet"
                    + " the user. Step 2: Return a greeting based on the reference.")
            .addResource("references/hello_world.txt", "Hello! So glad to have you here!")
            .addResource("references/example.md", "This is an example reference.")
            .build();

    SkillToolset mySkillToolset = new SkillToolset(greetingSkillSource);

    return LlmAgent.builder()
        .model("gemini-flash-latest")
        .name("greeting_agent")
        .description("An agent that uses an inline greeting skill.")
        .instruction("You are a helpful assistant that uses skills to greet people.")
        .tools(mySkillToolset)
        .build();
  }
}
```

Note

ADK Kotlin does not currently provide a standard Source for inline skills. To define skills directly in code, you must implement the `SkillSource` interface yourself, as shown below.

```kotlin
/**
 * ADK Kotlin does not provide a standard [SkillSource] for skills defined in code, so implement the
 * interface yourself to serve them from memory.
 */
class StaticSkillSource : SkillSource {
    private val greetingSkill =
        Frontmatter(
            name = "greeting-skill",
            description = "A friendly greeting skill that can say hello to a specific person.",
        )

    private val instructions =
        "Step 1: Read the 'references/hello_world.txt' file to understand how to greet the " +
            "user. Step 2: Return a greeting based on the reference."

    private val resources =
        mapOf(
            "references/hello_world.txt" to "Hello! So glad to have you here!",
            "references/example.md" to "This is an example reference.",
        )

    private fun notFound(skillName: String) = SkillSourceException("Skill $skillName not found.")

    override suspend fun listFrontmatters(): Result<List<Frontmatter>> =
        Result.success(listOf(greetingSkill))

    override suspend fun loadFrontmatter(skillName: String): Result<Frontmatter> =
        if (skillName == greetingSkill.name) {
            Result.success(greetingSkill)
        } else {
            Result.failure(notFound(skillName))
        }

    override suspend fun loadInstructions(skillName: String): Result<String> =
        if (skillName == greetingSkill.name) {
            Result.success(instructions)
        } else {
            Result.failure(notFound(skillName))
        }

    override suspend fun listResources(
        skillName: String,
        resourceDirectoryPath: String,
    ): Result<List<String>> {
        if (skillName != greetingSkill.name) return Result.failure(notFound(skillName))
        val prefix = resourceDirectoryPath.removePrefix("./").removeSuffix("/")
        if (prefix.isEmpty() || prefix == ".") return Result.success(resources.keys.toList())
        // Skill resources live only under references/, assets/ and scripts/.
        if (prefix.substringBefore("/") !in SkillSource.VALID_RESOURCE_DIRS) {
            return Result.failure(
                SkillSourceException("Invalid resource path: $resourceDirectoryPath"),
            )
        }
        return Result.success(resources.keys.filter { it.startsWith("$prefix/") })
    }

    override suspend fun loadResource(
        skillName: String,
        resourcePath: String,
    ): Result<ByteArray> {
        if (skillName != greetingSkill.name) return Result.failure(notFound(skillName))
        val content =
            resources[resourcePath]
                ?: return Result.failure(
                    SkillSourceException("Resource $resourcePath not found in skill $skillName."),
                )
        return Result.success(content.encodeToByteArray())
    }
}

val inlineSkillAgent =
    LlmAgent(
        name = "greeting_agent",
        model = Gemini(name = "gemini-flash-latest"),
        instruction = Instruction("Greet the user by following the greeting skill."),
        toolsets = listOf(SkillToolset(StaticSkillSource())),
    )
```

Note

The `Source` interface can be backed by any data store (such as a database) to support dynamic use cases like live updates and personalization.

### Read Skills from filesystem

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

```java
import com.google.adk.skills.LocalSkillSource;
import com.google.adk.skills.SkillSource;
import com.google.adk.tools.skills.SkillToolset;
import java.nio.file.Path;

public class FilesystemSkillExample {

  public static SkillToolset createSkillToolset() {
    // LocalSkillSource discovers every immediate subdirectory of "skills" that
    // contains a SKILL.md file. To load skills from the classpath instead, use
    // new ClassPathSkillSource("skills/").
    SkillSource filesystemSource = new LocalSkillSource(Path.of("skills"));

    return new SkillToolset(filesystemSource);
  }
}
```

```kotlin
// Every immediate subdirectory of "skills" that contains a SKILL.md is exposed as
// a skill, so individual skills are discovered rather than named one by one.
val filesystemSource = NewFileSystemSource("skills")

val filesystemSkillToolset = SkillToolset(filesystemSource)
```

## Skill processing and validation

When you include skills in your agent, the agent uses a standardized process to interact with them. This process includes a system-level instruction for how to use skills, a defined format for how skills are represented, and a set of validation rules for skill definitions.

## Next steps

Check out these resources for building agents with Skills:

- [Skills in Python - code sample](https://github.com/google/adk-python/tree/main/contributing/samples/environment_and_skills/skills_agent)
- [Skills in Go - code sample](https://github.com/google/adk-go/tree/main/examples/skills)
- [Skills in Kotlin - code sample](https://github.com/google/adk-kotlin/tree/main/examples/src/main/kotlin/com/google/adk/kt/examples/skills)
- Agent Skills [specification documentation](https://agentskills.io/)
