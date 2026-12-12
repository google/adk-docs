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

// A sequential route runs each node once, in the listed order. Each node's
// emitted value is delivered to the next node as its input.

// --8<-- [start:sequence]
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Node;
import com.google.adk.workflow.Workflow;

public final class SequenceExample {

  public static Workflow create() {
    Node taskANode =
        FunctionNodes.of(
            "task_A_node", String.class, String.class, (ctx, text) -> "Summary: " + text.trim());

    Node taskBNode =
        FunctionNodes.of(
            "task_B_node", String.class, String.class, (ctx, summary) -> summary.toUpperCase());

    Node taskCNode =
        FunctionNodes.of(
            "task_C_node", String.class, String.class, (ctx, shouted) -> shouted + " (done)");

    return Workflow.builder()
        .name("sequential_workflow")
        .edges(g -> g.fromStart().chain(taskANode, taskBNode, taskCNode))
        .build();
  }
}
// --8<-- [end:sequence]
