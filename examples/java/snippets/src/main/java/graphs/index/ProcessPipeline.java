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

// A prompt-based agent turned into a graph: one agent classifies the message,
// a router node selects the categories as routes, and the graph dispatches to
// the matching handler(s). Because the classifier may return more than one
// category, the router selects a list of routes and every matching branch fires.

// --8<-- [start:process-pipeline]
import com.google.adk.agents.AgentMode;
import com.google.adk.agents.LlmAgent;
import com.google.adk.events.Event;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Node;
import com.google.adk.workflow.Route;
import com.google.adk.workflow.Workflow;
import com.google.genai.types.Content;
import com.google.genai.types.Part;
import java.util.Arrays;

public final class ProcessPipeline {

  public static final Workflow ROOT_AGENT = create();

  private ProcessPipeline() {}

  public static Workflow create() {
    LlmAgent processMessage =
        LlmAgent.builder()
            .name("process_message")
            .model("gemini-flash-latest")
            // Outputs its categories, which the router turns into routes.
            .mode(AgentMode.SINGLE_TURN)
            .instruction(
                """
                Classify user message into either "BUG", "CUSTOMER_SUPPORT",
                or "LOGISTICS". If you think a message applies to more than one category,
                reply with a comma separated list of categories.
                """)
            .build();

    // Emits one route per category; several routes run several handlers.
    Node router =
        FunctionNodes.of(
            "router",
            String.class,
            Void.class,
            (ctx, categories) -> {
              ctx.routes(
                  Arrays.stream(categories.split(","))
                      .map(String::trim)
                      .filter(category -> !category.isEmpty())
                      .<Route>map(Route.Tag::new)
                      .toList());
              return null;
            });

    return Workflow.builder()
        .name("routing_workflow")
        .edges(
            g ->
                g.fromStart()
                    .chain(processMessage, router)
                    .route(
                        r -> {
                          r.on("BUG").then(messageNode("response_1_bug", "Handling bug..."));
                          r.on("CUSTOMER_SUPPORT")
                              .then(
                                  messageNode(
                                      "response_2_support", "Handling customer support..."));
                          r.on("LOGISTICS")
                              .then(messageNode("response_3_logistics", "Handling logistics..."));
                        }))
        .build();
  }

  /** Returns a node that sends {@code text} to the user. */
  private static Node messageNode(String name, String text) {
    return FunctionNodes.of(
        name,
        Object.class,
        Event.class,
        (ctx, unused) ->
            Event.builder()
                .id(ctx.invocationContext().newUuid())
                .content(Content.builder().role("model").parts(Part.fromText(text)).build())
                .build());
  }
}
// --8<-- [end:process-pipeline]
