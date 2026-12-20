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

package graphs.routes;

// A `Workflow` is itself a node, so you can use one inside another workflow's
// edges to encapsulate a reusable sub-process.

// --8<-- [start:nested-workflow]
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Node;
import com.google.adk.workflow.Route;
import com.google.adk.workflow.Workflow;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

public final class NestedWorkflowExample {

  /** Upper-cases the first letter of each word. */
  private static String titleCase(String text) {
    return Arrays.stream(text.split(" ", -1))
        .map(
            word ->
                word.isEmpty() ? word : Character.toTitleCase(word.charAt(0)) + word.substring(1))
        .collect(Collectors.joining(" "));
  }

  public static Workflow create() {
    Node taskA1 =
        FunctionNodes.of("task_A1", String.class, String.class, (ctx, text) -> text.trim());

    Node router =
        FunctionNodes.of(
            "router",
            String.class,
            String.class,
            (ctx, text) -> {
              String route = text.equals(text.toUpperCase()) ? "RUN_WORKFLOW_C" : "RUN_WORKFLOW_B";
              ctx.routes(List.of(new Route.Tag(route)));
              return text;
            });

    Workflow workflowB =
        Workflow.builder()
            .name("workflow_B")
            .edges(
                g ->
                    g.fromStart()
                        .chain(
                            FunctionNodes.of(
                                "b_title_case",
                                String.class,
                                String.class,
                                (ctx, text) -> titleCase(text)),
                            FunctionNodes.of(
                                "b_frame",
                                String.class,
                                String.class,
                                (ctx, text) -> "[B] " + text)))
            .build();

    Workflow workflowC =
        Workflow.builder()
            .name("workflow_C")
            .edges(
                g ->
                    g.fromStart()
                        .chain(
                            FunctionNodes.of(
                                "c_lower_case",
                                String.class,
                                String.class,
                                (ctx, text) -> text.toLowerCase()),
                            FunctionNodes.of(
                                "c_frame",
                                String.class,
                                String.class,
                                (ctx, text) -> "[C] " + text)))
            .build();

    return Workflow.builder()
        .name("parent_workflow")
        .edges(
            g ->
                g.fromStart()
                    .chain(taskA1, router)
                    .route(
                        r -> {
                          r.on("RUN_WORKFLOW_B").then(workflowB);
                          r.on("RUN_WORKFLOW_C").then(workflowC);
                        }))
        .build();
  }
}
// --8<-- [end:nested-workflow]
