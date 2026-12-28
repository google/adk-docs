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

package graphs.dynamic;

// --8<-- [start:sequence-route]
import com.google.adk.agents.AgentMode;
import com.google.adk.agents.LlmAgent;
import com.google.adk.workflow.Edge;
import com.google.adk.workflow.FunctionNode;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Start;
import com.google.adk.workflow.Workflow;
import com.google.genai.types.Schema;
import java.util.List;
import java.util.Map;

public final class SequenceRoute {

  public record CityTime(String timeInfo, String city) {}

  public static Workflow create() {
    Schema cityTimeSchema =
        Schema.builder()
            .type("OBJECT")
            .properties(
                Map.of(
                    "timeInfo",
                    Schema.builder().type("STRING").description("Time information.").build(),
                    "city",
                    Schema.builder().type("STRING").description("City name.").build()))
            .required(List.of("timeInfo", "city"))
            .build();

    LlmAgent cityGeneratorAgent =
        LlmAgent.builder()
            .name("city_generator_agent")
            .model("gemini-flash-latest")
            .mode(AgentMode.SINGLE_TURN)
            .instruction("Return the name of a random city. Return only the name.")
            .build();

    // Simulates returning the current time in a specified city.
    FunctionNode<String, CityTime> cityTimeFunction =
        FunctionNodes.builder(String.class, CityTime.class)
            .name("city_time_function")
            .outputSchema(cityTimeSchema)
            .body((ctx, city) -> new CityTime("10:10 AM", city.trim()))
            .build();

    LlmAgent cityReportAgent =
        LlmAgent.builder()
            .name("city_report_agent")
            .model("gemini-flash-latest")
            .mode(AgentMode.SINGLE_TURN)
            .inputSchema(cityTimeSchema)
            .instruction("Output the data provided by the previous node as a sentence.")
            .build();

    FunctionNode<Void, String> cityWorkflow =
        FunctionNodes.builder(Void.class, String.class)
            .name("city_workflow")
            .rerunOnResume(true)
            .body(
                (ctx, unused) -> {
                  Object city = ctx.runNode(cityGeneratorAgent).blockingGet();
                  Object cityTime = ctx.runNode(cityTimeFunction, city).blockingGet();
                  return (String) ctx.runNode(cityReportAgent, cityTime).blockingGet();
                })
            .build();

    return Workflow.builder()
        .name("root_agent")
        .edges(new Edge(Start.INSTANCE, cityWorkflow))
        .build();
  }

  private SequenceRoute() {}
}
// --8<-- [end:sequence-route]
