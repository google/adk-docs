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

package graphs.index;

// A sequential graph workflow that alternates between model reasoning and plain
// code: an agent names a random city, a code node looks up the time there,
// a second agent reports it, and a final node emits a completion message.

// --8<-- [start:get-started]
import com.google.adk.agents.AgentMode;
import com.google.adk.agents.LlmAgent;
import com.google.adk.events.Event;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Node;
import com.google.adk.workflow.Workflow;
import com.google.genai.types.Content;
import com.google.genai.types.Part;

public final class GetStarted {

  /** The structured payload handed from the lookup node to the report agent. */
  record CityTime(String time_info, String city) {}

  public static final Workflow ROOT_AGENT = create();

  private GetStarted() {}

  public static Workflow create() {
    LlmAgent cityGeneratorAgent =
        LlmAgent.builder()
            .name("city_generator_agent")
            .model("gemini-flash-latest")
            // Outputs the city name, which the next node takes as its input.
            .mode(AgentMode.SINGLE_TURN)
            .instruction(
                """
                Return the name of a random city.
                Return only the name, nothing else.
                """)
            .build();

    // Simulates returning the current time in the specified city.
    Node lookupTimeNode =
        FunctionNodes.of(
            "lookup_time_function",
            String.class,
            CityTime.class,
            (ctx, city) -> new CityTime("10:10 AM", city.trim()));

    LlmAgent cityReportAgent =
        LlmAgent.builder()
            .name("city_report_agent")
            .model("gemini-flash-latest")
            // Takes the CityTime as its user turn and outputs its answer.
            .mode(AgentMode.SINGLE_TURN)
            .instruction(
                """
                You receive a CityTime with time_info and city fields.
                Output a single line stating that it is that time in that city right now.
                """)
            .build();

    Node completedMessageNode =
        FunctionNodes.of(
            "completed_message_function",
            String.class,
            Event.class,
            (ctx, report) ->
                Event.builder()
                    .id(ctx.invocationContext().newUuid())
                    .content(
                        Content.builder()
                            .role("model")
                            .parts(Part.fromText(report + "\n WORKFLOW COMPLETED."))
                            .build())
                    .build());

    return Workflow.builder()
        .name("root_agent")
        .edges(
            g ->
                g.fromStart()
                    .chain(
                        cityGeneratorAgent,
                        lookupTimeNode,
                        cityReportAgent,
                        completedMessageNode))
        .build();
  }
}
// --8<-- [end:get-started]
