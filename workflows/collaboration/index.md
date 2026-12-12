# Build collaborative agent teams

Supported in ADKPython v2.0.0Go v2.0.0Java v1.16.0Kotlin v2.0.0

Some complex tasks may require multiple agents with specific responsibilities and benefit from less structured procedures, particularly for iterative processes with several, substantial sub-tasks. In a collaborative agent team in ADK, a coordinator agent handles delegation of tasks to one or more subagents. This approach makes it easier to build complex, self-managing agent systems, with subagents defined to handle specific tasks, and automatic return to the parent after completing a task.

When using this self-managed agent team approach, the subagents are assigned an operating ***mode*** to manage their behavior and limit their scope of work. These ***modes*** set general behavior guidelines for subagents and create more predictable and reliable multi-agent workflows. The following settings are available for collaboration modes:

- ***Chat***: Full user interaction, manual return to parent agent (default, current behavior)
- ***Task***: User interaction for clarifications with automatic return to parent agent
- ***Single-turn:*** No user interaction with automatic return and can be run in parallel

This guide covers how to use modes for your subagents and how these modes impact agent behavior.

## Get started

The following code example shows how to set operating modes for a small team of subagents and assign them to a coordinator agent:

```python
from google.adk import Agent

weather_agent = Agent(
    name="weather_checker",
    mode="single_turn",         # no user interaction
    tools=[get_weather, user_info, geocode_address],
)
flight_agent = Agent(
    name="flight_booker",
    mode="task",                # can ask user questions
    input_schema=FlightInput,
    output_schema=FlightResult,
    tools=[search_flights, book_flight],
)
root = Agent(
    name="travel_planner",      # coordinator agent
    sub_agents=[weather_agent, flight_agent],
    # Auto-injects delegation tools named after each subagent:
    # weather_checker, flight_booker
)
```

```go
// Stub tool functions — in a real agent these call external services.
func getWeather(_ agent.Context, _ struct{ City string }) (string, error) {
    return "Sunny, 22°C", nil
}

func searchFlights(_ agent.Context, _ struct{ Origin, Destination string }) (string, error) {
    return "3 flights found", nil
}

func bookFlight(_ agent.Context, _ struct{ FlightID string }) (string, error) {
    return "Flight booked", nil
}

// newCollaborativeTeam builds a coordinator agent with two subagents, each
// configured with a different collaboration mode. This is the Go equivalent of:
//
//  weather_agent = Agent(name="weather_checker", mode="single_turn", ...)
//  flight_agent  = Agent(name="flight_booker",   mode="task",        ...)
//  root = Agent(name="travel_planner", sub_agents=[weather_agent, flight_agent])
func newCollaborativeTeam(ctx context.Context) (agent.Agent, error) {
    model, err := gemini.NewModel(ctx, "gemini-flash-latest", &genai.ClientConfig{})
    if err != nil {
        return nil, err
    }

    getWeatherTool, err := functiontool.New(functiontool.Config{
        Name:        "get_weather",
        Description: "Returns the current weather for a city.",
    }, getWeather)
    if err != nil {
        return nil, err
    }

    searchFlightsTool, err := functiontool.New(functiontool.Config{
        Name:        "search_flights",
        Description: "Searches for available flights between two airports.",
    }, searchFlights)
    if err != nil {
        return nil, err
    }

    bookFlightTool, err := functiontool.New(functiontool.Config{
        Name:        "book_flight",
        Description: "Books a specific flight by ID.",
    }, bookFlight)
    if err != nil {
        return nil, err
    }

    // weatherAgent runs in ModeSingleTurn: no user interaction, executes one
    // turn and returns automatically. Equivalent to mode="single_turn" in Python.
    weatherAgent, err := llmagent.New(llmagent.Config{
        Name:        "weather_checker",
        Model:       model,
        Mode:        llmagent.ModeSingleTurn,
        Description: "Checks the current weather for a given city.",
        Instruction: "Use the get_weather tool to look up the current weather.",
        Tools:       []tool.Tool{getWeatherTool},
    })
    if err != nil {
        return nil, err
    }

    // flightAgent runs in ModeTask: may ask the user clarifying questions and
    // automatically returns control to the coordinator when done. Equivalent to
    // mode="task" in Python.
    flightAgent, err := llmagent.New(llmagent.Config{
        Name:        "flight_booker",
        Model:       model,
        Mode:        llmagent.ModeTask,
        Description: "Searches for and books flights.",
        Instruction: "Help the user find and book a flight using the available tools.",
        Tools:       []tool.Tool{searchFlightsTool, bookFlightTool},
    })
    if err != nil {
        return nil, err
    }

    // The coordinator agent declares SubAgents. ADK automatically generates
    // weather_checker and flight_booker delegation tools, named after each
    // subagent, so the coordinator can delegate work to each one.
    return llmagent.New(llmagent.Config{
        Name:        "travel_planner",
        Model:       model,
        Description: "Coordinator agent that delegates to weather and flight subagents.",
        Instruction: "Help the user plan their trip. Use the weather checker and flight booker as needed.",
        SubAgents:   []agent.Agent{weatherAgent, flightAgent},
    })
}
```

In ADK Java, set `.mode(...)` on `LlmAgent.builder()` using the `AgentMode` enum (`AgentMode.CHAT`, `AgentMode.TASK`, or `AgentMode.SINGLE_TURN`). Declaring `.subAgents(...)` on the coordinator agent automatically generates a delegation tool for each `TASK` or `SINGLE_TURN` subagent, named after the subagent itself. Pass the coordinator to `App.builder().rootNode(...)` (or a `Workflow`) rather than `rootAgent(...)` or `InMemoryRunner(agent)`, because `Runner` rejects trees that set `AgentMode` on a classic root agent.

```java
import com.google.adk.agents.AgentMode;
import com.google.adk.agents.LlmAgent;
import com.google.adk.tools.Annotations;
import com.google.adk.tools.FunctionTool;
import com.google.genai.types.Schema;
import com.google.genai.types.Type;
import java.util.Map;

public final class CollaborationExample {

  private static final String MODEL_NAME = "gemini-flash-latest";

  private static final Schema FLIGHT_INPUT_SCHEMA =
      Schema.builder()
          .type(Type.Known.OBJECT)
          .properties(
              Map.of(
                  "origin",
                  Schema.builder().type(Type.Known.STRING).description("Origin airport").build(),
                  "destination",
                  Schema.builder()
                      .type(Type.Known.STRING)
                      .description("Destination airport")
                      .build()))
          .required("origin", "destination")
          .build();

  private static final Schema FLIGHT_RESULT_SCHEMA =
      Schema.builder()
          .type(Type.Known.OBJECT)
          .properties(
              Map.of(
                  "confirmationId",
                  Schema.builder()
                      .type(Type.Known.STRING)
                      .description("Flight booking confirmation ID")
                      .build(),
                  "status",
                  Schema.builder().type(Type.Known.STRING).description("Booking status").build()))
          .required("confirmationId", "status")
          .build();

  // Stub tool functions — in a real agent these call external services.
  @Annotations.Schema(name = "get_weather", description = "Returns the current weather for a city.")
  public static Map<String, Object> getWeather(
      @Annotations.Schema(name = "city", description = "The city name.") String city) {
    return Map.of("weather", "Sunny, 22°C");
  }

  @Annotations.Schema(name = "user_info", description = "Returns the user's home location.")
  public static Map<String, Object> userInfo() {
    return Map.of("homeCity", "San Francisco");
  }

  @Annotations.Schema(
      name = "geocode_address",
      description = "Converts an address into coordinates.")
  public static Map<String, Object> geocodeAddress(
      @Annotations.Schema(name = "address", description = "The address to geocode.")
          String address) {
    return Map.of("lat", 37.7749, "lng", -122.4194);
  }

  @Annotations.Schema(
      name = "search_flights",
      description = "Searches for available flights between two airports.")
  public static Map<String, Object> searchFlights(
      @Annotations.Schema(name = "origin", description = "Origin airport.") String origin,
      @Annotations.Schema(name = "destination", description = "Destination airport.")
          String destination) {
    return Map.of("flights", "3 flights found");
  }

  @Annotations.Schema(name = "book_flight", description = "Books a specific flight by ID.")
  public static Map<String, Object> bookFlight(
      @Annotations.Schema(name = "flight_id", description = "The flight ID to book.")
          String flightId) {
    return Map.of("confirmationId", "CONF-123", "status", "booked");
  }

  public static LlmAgent createCollaborativeTeam() {
    LlmAgent weatherAgent =
        LlmAgent.builder()
            .name("weather_checker")
            .model(MODEL_NAME)
            .mode(AgentMode.SINGLE_TURN) // no user interaction
            .description("Checks the current weather for a given city.")
            .instruction("Use the weather tools to look up the current weather.")
            .tools(
                FunctionTool.create(CollaborationExample.class, "getWeather"),
                FunctionTool.create(CollaborationExample.class, "userInfo"),
                FunctionTool.create(CollaborationExample.class, "geocodeAddress"))
            .build();

    LlmAgent flightAgent =
        LlmAgent.builder()
            .name("flight_booker")
            .model(MODEL_NAME)
            .mode(AgentMode.TASK) // can ask user questions
            .description("Searches for and books flights.")
            .instruction("Help the user find and book a flight using the available tools.")
            .inputSchema(FLIGHT_INPUT_SCHEMA)
            .outputSchema(FLIGHT_RESULT_SCHEMA)
            .tools(
                FunctionTool.create(CollaborationExample.class, "searchFlights"),
                FunctionTool.create(CollaborationExample.class, "bookFlight"))
            .build();

    LlmAgent root =
        LlmAgent.builder()
            .name("travel_planner") // coordinator agent
            .model(MODEL_NAME)
            .description("Coordinator agent that delegates to weather and flight subagents.")
            .instruction(
                "Help the user plan their trip. Use the weather_checker and flight_booker"
                    + " subagents as needed.")
            // Auto-injects delegation tools named after each subagent:
            // weather_checker, flight_booker
            .subAgents(weatherAgent, flightAgent)
            .build();

    return root;
  }

  private CollaborationExample() {}
}
```

```kotlin
import com.google.adk.kt.agents.AgentMode
import com.google.adk.kt.agents.Instruction
import com.google.adk.kt.agents.LlmAgent
import com.google.adk.kt.annotations.Param
import com.google.adk.kt.annotations.Tool
import com.google.adk.kt.apps.App
import com.google.adk.kt.models.Gemini
import com.google.adk.kt.types.Schema
import com.google.adk.kt.types.Type

// Stub tool classes — in a real agent these call external services.
class WeatherTools {
    @Tool(name = "get_weather", description = "Returns the current weather for a city.")
    fun getWeather(
        @Param("City name.") city: String,
    ): String = "Sunny, 22°C"

    @Tool(name = "user_info", description = "Returns profile information for the current user.")
    fun userInfo(): String = "Home city: San Francisco"

    @Tool(
        name = "geocode_address",
        description = "Converts an address to latitude and longitude.",
    )
    fun geocodeAddress(
        @Param("Street address or place name.") address: String,
    ): String = "37.7749, -122.4194"
}

class FlightTools {
    @Tool(
        name = "search_flights",
        description = "Searches for available flights between two airports.",
    )
    fun searchFlights(
        @Param("Origin airport code.") origin: String,
        @Param("Destination airport code.") destination: String,
    ): String = "3 flights found"

    @Tool(name = "book_flight", description = "Books a specific flight by ID.")
    fun bookFlight(
        @Param("Flight identifier.") flightId: String,
    ): String = "Flight booked"
}

val flightInputSchema =
    Schema(
        type = Type.OBJECT,
        properties =
            mapOf(
                "origin" to Schema(type = Type.STRING, description = "Departure airport code."),
                "destination" to Schema(type = Type.STRING, description = "Arrival airport code."),
            ),
        required = listOf("origin", "destination"),
    )

val flightResultSchema =
    Schema(
        type = Type.OBJECT,
        properties =
            mapOf(
                "confirmationId" to
                    Schema(type = Type.STRING, description = "Booking confirmation code."),
                "status" to Schema(type = Type.STRING, description = "Booking status."),
            ),
        required = listOf("confirmationId", "status"),
    )

fun createCollaborativeTeam(): App {
    val model = Gemini(name = "gemini-flash-latest")

    // weatherAgent runs in AgentMode.SINGLE_TURN: no user interaction, executes
    // one turn and returns automatically.
    val weatherAgent =
        LlmAgent(
            name = "weather_checker",
            model = model,
            mode = AgentMode.SINGLE_TURN,
            description = "Checks the current weather for a given city.",
            instruction = Instruction("Use the weather tools to look up the current weather."),
            tools = WeatherTools().generatedTools(),
        )

    // flightAgent runs in AgentMode.TASK: may ask the user clarifying questions
    // and automatically returns control to the coordinator via finish_task.
    val flightAgent =
        LlmAgent(
            name = "flight_booker",
            model = model,
            mode = AgentMode.TASK,
            description = "Searches for and books flights.",
            instruction =
                Instruction("Help the user find and book a flight using the available tools."),
            inputSchema = flightInputSchema,
            outputSchema = flightResultSchema,
            tools = FlightTools().generatedTools(),
        )

    // The coordinator declares subAgents. ADK automatically adds delegation tools
    // named after each subagent: weather_checker, flight_booker.
    val root =
        LlmAgent(
            name = "travel_planner",
            model = model,
            description = "Coordinator agent that delegates to weather and flight subagents.",
            instruction =
                Instruction(
                    "Help the user plan their trip. " +
                        "Use the weather checker and flight booker as needed.",
                ),
            subAgents = listOf(weatherAgent, flightAgent),
        )

    // Pass the coordinator as rootNode when its subagents configure a mode.
    return App(appName = "travel_planner", rootNode = root)
}
```

When you run this workflow, the `travel_planner` coordinator agent automatically identifies and assigns tasks to the subagents. When a subagent completes a task, it automatically returns to the coordinator agent. For more information about structuring data using ***input_schema*** and ***output_schema*** with agents, subagents, and workflow nodes, see [Data handling for agent workflows](/graphs/data-handling/).

## Mode configuration and behaviors

Each collaboration mode has specific behaviors and limitations associated with it. The following table compares the attributes of a subagent configured with each mode:

Caution: Use ***Mode*** only on subagents

The ***mode*** setting is intended specifically for use with subagents invoked by a coordinator parent agent. Do not configure a root agent with the mode setting.

| **Topic \\ Mode**      | `chat` (default)                    | `task`                             | `single_turn`                      |
| ---------------------- | ----------------------------------- | ---------------------------------- | ---------------------------------- |
| **Human in the Loop**  | Full interaction                    | For clarification only             | Disallowed                         |
| **User interaction**   | User chats freely with agent        | Agent asks questions as needed     | No user interaction                |
| **Control flow**       | Agent controls until manual handoff | Agent controls until task complete | Returns immediately after task     |
| **Parallel execution** | Not supported                       | Not supported                      | Multiple tasks can run in parallel |
| **Return to parent**   | Manual (via transfer)               | Automatic (via `finish_task`)      | Automatic (with result)            |

**Table 1.** Comparison of ADK Collaboration agent ***mode*** behavior and limitations.

Global instructions for all agents

Apply consistent rules across your workflow using the `GlobalInstructionPlugin` on your `App` ([Python](https://github.com/google/adk-python/blob/main/src/google/adk/plugins/global_instruction_plugin.py), [TypeScript](https://github.com/google/adk-js/blob/main/core/src/plugins/global_instruction_plugin.ts), [Java](https://github.com/google/adk-java/blob/main/core/src/main/java/com/google/adk/plugins/GlobalInstructionPlugin.java)) or the `GlobalInstruction` parameter on your agent ([Go](https://github.com/google/adk-go/blob/main/agent/llmagent/llmagent.go)).

## Operating considerations

When using collaboration agent modes, there are a few control transfer and context management considerations to consider, as described in the following sections.

### Workflow Node and Agent transfers

Agents configured with ***task*** or ***single-turn*** modes can be used as Workflow Agent graph nodes, and with ***LlmAgent*** instances. However the execution transfer behavior is different depending on the calling, or parent, agent:

**As a workflow graph node:** When a task or single-turn agent is placed within a workflow graph — such as a ***SequentialAgent*** or ***ParallelAgent*** (Python and Go prebuilt agents), or wrapped with `workflow.NewAgentNode` in the ADK Go v2.0.0 graph engine — the agent executes its task. Upon completion, control automatically advances to the next node based on the logic of the workflow agent's graph.

**As a transferee from an LlmAgent:** When a parent ***LlmAgent*** transfers control to a task agent via the delegation tool named after that subagent, the task agent executes until it calls `finish_task`. At that point, control automatically returns to the originating agent that initiated the transfer. This behavior differs from default, chat ***mode*** agents, which require explicit `transfer_to_agent` calls to hand back control.

| **Invocation Context** | **After Task Completion**                |
| ---------------------- | ---------------------------------------- |
| Workflow node          | Advances to next node in the graph       |
| Transfer from LlmAgent | Returns control to the originating agent |

This distinction allows the same task agent to be reused in both contexts without modification. The runtime determines the appropriate control flow based on how the agent was invoked.

### Agent context isolation

Each ***task*** or ***single-turn*** mode agent operates in its own isolated session branch. When these agents operate in parallel, each agent only sees events from its own branch when building context for AI model calls, and cannot see what its peer agents are doing. Once all parallel branches complete, the parent agent receives the collected results and can proceed.

## Known limitations

There are some known limitations with agent collaboration modes:

- ***Task* mode agents** must be leaf agents and cannot have subagents.
