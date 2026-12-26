---
catalog_title: Dokimos
catalog_description: Evaluate agents and their tool calls in JUnit tests and in CI
catalog_icon: /integrations/assets/dokimos.png
catalog_tags: ["evaluation"]
---

# Dokimos evaluation for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-java">Java v2.0.0</span><span class="lst-kotlin">Kotlin v2.0.0</span><span class="lst-preview">Experimental</span>
</div>

[Dokimos](https://dokimos.dev) is an open-source evaluation library for Java and
Kotlin. It runs your ADK agent, records its tool calls and its answer, and scores
them in a JUnit test. The library runs locally and needs no account or server.

!!! example "Experimental"
    The Dokimos modules for ADK are experimental. Their API may change in a minor
    release. See [API stability](https://dokimos.dev/api-stability).

## Use cases

- **Test tool calls**: Check that the agent calls the right tools, and that the
  arguments match the schema of each tool.
- **Score answers with a judge**: Use an ADK model as the judge for criteria such
  as correctness, faithfulness to the retrieved context, or task completion.
- **Catch regressions in CI**: Compare the scores of an agent on a dataset with
  a saved baseline, and fail the build when a regression is found.

## Prerequisites

- Java 17 or later. For Kotlin, version 2.2 or later with the matching KSP
  plugin. The [Kotlin quickstart](/get-started/kotlin/) uses 2.1.20, so update
  both.
- ADK for Java or ADK for Kotlin, version 2.0.0 or later.
- A [Gemini API key](https://aistudio.google.com/app/apikey) in the
  `GOOGLE_API_KEY` environment variable, or another model that ADK supports.

## Installation

Add Dokimos and JUnit to the test dependencies of your ADK project. Check
[Maven Central](https://central.sonatype.com/namespace/dev.dokimos) for the latest
Dokimos version:

=== "Java"

    ```xml title="pom.xml"
    <dependency>
        <groupId>dev.dokimos</groupId>
        <artifactId>dokimos-adk-java</artifactId>
        <version>1.1.2</version>
        <scope>test</scope>
    </dependency>
    <dependency>
        <groupId>org.junit.jupiter</groupId>
        <artifactId>junit-jupiter</artifactId>
        <version>6.0.1</version>
        <scope>test</scope>
    </dependency>
    ```

=== "Kotlin"

    ```kotlin title="build.gradle.kts"
    dependencies {
        testImplementation("dev.dokimos:dokimos-adk-kotlin:1.1.2")
        testImplementation("org.junit.jupiter:junit-jupiter:6.0.1")
        testRuntimeOnly("org.junit.platform:junit-platform-launcher")
        // Only needed if you declare tools with @Tool in your tests.
        // Use the same version as your other ADK dependencies.
        kspTest("com.google.adk:google-adk-kotlin-processor:2.2.0")
    }

    tasks.test {
        useJUnitPlatform()
    }
    ```

## Use with agent

The following test runs an agent and fails if the agent does not call the
weather tool, or calls it with invalid arguments:

=== "Java"

    ```java title="WeatherAgentTest.java"
    import com.google.adk.agents.LlmAgent;
    import com.google.adk.tools.Annotations.Schema;
    import com.google.adk.tools.FunctionTool;
    import dev.dokimos.adk.AdkSupport;
    import dev.dokimos.core.Assertions;
    import dev.dokimos.core.EvalTestCase;
    import dev.dokimos.core.agents.AgentTrace;
    import dev.dokimos.core.agents.ToolCall;
    import dev.dokimos.core.evaluators.agents.ToolCallValidityEvaluator;
    import dev.dokimos.core.evaluators.agents.ToolCorrectnessEvaluator;
    import java.util.List;
    import java.util.Map;
    import org.junit.jupiter.api.Test;

    class WeatherAgentTest {

        public static class WeatherTools {
            @Schema(name = "get_weather", description = "Get the current weather for a city")
            public static Map<String, Object> getWeather(
                    @Schema(name = "city", description = "City name") String city) {
                return Map.of("city", city, "temperatureC", 21, "conditions", "sunny");
            }
        }

        static final LlmAgent ROOT_AGENT = LlmAgent.builder()
                .name("weather_agent")
                .model("gemini-flash-latest")
                .instruction("Use the get_weather tool to answer questions about the weather.")
                .tools(FunctionTool.create(WeatherTools.class, "getWeather"))
                .build();

        @Test
        void callsTheWeatherTool() {
            String question = "What is the weather in Paris?";

            // Runs the agent and records its tool calls and its answer
            AgentTrace trace = AdkSupport.toAgentTrace(ROOT_AGENT, question);

            EvalTestCase testCase = EvalTestCase.builder()
                    .input(question)
                    .actualOutputs(trace.toOutputMap())
                    .expectedOutput("toolCalls", List.of(ToolCall.of("get_weather", Map.of("city", "Paris"))))
                    .metadata("tools", AdkSupport.toToolDefinitions(ROOT_AGENT))
                    .build();

            Assertions.assertEval(
                    testCase,
                    // The arguments match the schema of the tool
                    ToolCallValidityEvaluator.builder().build(),
                    // The agent called the expected tool. By default, only the name is compared.
                    ToolCorrectnessEvaluator.builder().build());
        }
    }
    ```

=== "Kotlin"

    ```kotlin title="WeatherAgentTest.kt"
    import com.google.adk.kt.agents.Instruction
    import com.google.adk.kt.agents.LlmAgent
    import com.google.adk.kt.annotations.Param
    import com.google.adk.kt.annotations.Tool
    import com.google.adk.kt.models.Gemini
    import dev.dokimos.adk.kt.toAgentTrace
    import dev.dokimos.adk.kt.toToolDefinitions
    import dev.dokimos.core.Assertions
    import dev.dokimos.core.EvalTestCase
    import dev.dokimos.core.agents.ToolCall
    import dev.dokimos.core.evaluators.agents.ToolCallValidityEvaluator
    import dev.dokimos.core.evaluators.agents.ToolCorrectnessEvaluator
    import org.junit.jupiter.api.Test

    class WeatherService {
        /** Get the current weather for a city */
        @Tool
        fun getWeather(@Param("City name") city: String): Map<String, String> =
            mapOf("city" to city, "temperature" to "21C", "conditions" to "sunny")
    }

    val rootAgent = LlmAgent(
        name = "weather_agent",
        model = Gemini(
            name = "gemini-flash-latest",
            apiKey = System.getenv("GOOGLE_API_KEY")
                ?: error("GOOGLE_API_KEY environment variable not set."),
        ),
        instruction = Instruction("Use the getWeather tool to answer questions about the weather."),
        tools = WeatherService().generatedTools(),
    )

    class WeatherAgentTest {
        @Test
        fun `calls the weather tool`() {
            val question = "What is the weather in Paris?"

            // Runs the agent and records its tool calls and its answer
            val trace = rootAgent.toAgentTrace(question)

            val testCase = EvalTestCase.builder()
                .input(question)
                .actualOutputs(trace.toOutputMap())
                .expectedOutput("toolCalls", listOf(ToolCall.of("getWeather", mapOf("city" to "Paris"))))
                .metadata("tools", rootAgent.toToolDefinitions())
                .build()

            Assertions.assertEval(
                testCase,
                // The arguments match the schema of the tool
                ToolCallValidityEvaluator.builder().build(),
                // The agent called the expected tool. By default, only the name is compared.
                ToolCorrectnessEvaluator.builder().build(),
            )
        }
    }
    ```

Run it like any other test, with `mvn test` or `gradle test`. A failed check
names the evaluator, the score, and the reason.

## Available evaluators

These evaluators score the behavior of an agent. The ones that use a judge need a
model, and the others run without one.

Evaluator | Description | Judge
--------- | ----------- | -----
`ToolCallValidityEvaluator` | Checks that the arguments match the schema of the tool | No
`ToolCorrectnessEvaluator` | Compares the called tools with the expected ones | No
`ToolTrajectoryEvaluator` | Compares the tool calls, their arguments, and their order with the expected ones | No
`ToolErrorEvaluator` | Finds tool calls that failed | No
`ToolEfficiencyEvaluator` | Finds repeated tool calls | No
`TaskCompletionEvaluator` | Scores the share of the listed tasks that the agent completed | Yes
`ToolArgumentHallucinationEvaluator` | Finds arguments that the user input and earlier tool results do not support | Yes

To use an ADK model as the judge, pass it to `AdkSupport.asJudge(...)`. Dokimos
also has evaluators for plain answers and for retrieval. For the full list, see
the [evaluator documentation](https://dokimos.dev/evaluation/evaluators).

## Additional resources

- [Dokimos guide for ADK](https://dokimos.dev/integrations/adk): workflows,
  retrieval, multi-turn conversations, and cost tracking
- [Regression gate](https://dokimos.dev/evaluation/regression-gate)
- [Dokimos on GitHub](https://github.com/dokimos-dev/dokimos)
- [Dokimos on Maven Central](https://central.sonatype.com/namespace/dev.dokimos)
