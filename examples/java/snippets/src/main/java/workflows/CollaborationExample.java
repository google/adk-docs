/*
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

package workflows;

// --8<-- [start:get-started]
import com.google.adk.agents.AgentMode;
import com.google.adk.agents.LlmAgent;
import com.google.adk.tools.Annotations;
import com.google.adk.tools.FunctionTool;
import com.google.adk.workflow.Workflow;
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

  public static Workflow createCollaborativeTeam() {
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

    // Task and single-turn subagents run as delegation tools when the
    // coordinator runs as a workflow node.
    return Workflow.builder()
        .name("travel_planner_workflow")
        .edges(g -> g.fromStart().then(root))
        .build();
  }

  private CollaborationExample() {}
}
// --8<-- [end:get-started]
