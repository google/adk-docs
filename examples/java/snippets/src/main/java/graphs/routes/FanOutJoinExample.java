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

// A `JoinNode` is a fan-in barrier: it waits for EVERY predecessor to finish
// and then hands the next node a map keyed by predecessor node name.

// --8<-- [start:fan-out-join]
import com.fasterxml.jackson.core.type.TypeReference;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.JoinNode;
import com.google.adk.workflow.Node;
import com.google.adk.workflow.Workflow;
import java.util.Map;

public final class FanOutJoinExample {

  public static Workflow create() {
    Node parallelTaskA =
        FunctionNodes.of(
            "parallel_task_A", String.class, String.class, (ctx, text) -> text.toUpperCase());

    Node parallelTaskB =
        FunctionNodes.of(
            "parallel_task_B", String.class, Integer.class, (ctx, text) -> text.length());

    Node parallelTaskC =
        FunctionNodes.of(
            "parallel_task_C",
            String.class,
            String.class,
            (ctx, text) -> new StringBuilder(text).reverse().toString());

    JoinNode myJoinNode = JoinNode.create("my_join_node");

    Node finalTaskD =
        FunctionNodes.of(
            "final_task_D",
            new TypeReference<Map<String, Object>>() {},
            String.class,
            (ctx, results) ->
                String.join(
                    "\n",
                    "Uppercase: " + results.get("parallel_task_A"),
                    "Length:    " + results.get("parallel_task_B"),
                    "Reversed:  " + results.get("parallel_task_C")));

    return Workflow.builder()
        .name("fan_out_workflow")
        .edges(
            g ->
                g.fromStart()
                    .then(parallelTaskA, parallelTaskB, parallelTaskC)
                    .joinTo(myJoinNode)
                    .then(finalTaskD))
        .build();
  }
}
// --8<-- [end:fan-out-join]
