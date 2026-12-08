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

import com.google.adk.agents.Context;
import com.google.adk.workflow.Edge;
import com.google.adk.workflow.FunctionNode;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Start;
import com.google.adk.workflow.Workflow;

public final class NodesAndWorkflows {

  // --8<-- [start:node-forms]
  /** Plain method wrapped by both node forms below. */
  private static String myFunctionNode(Context ctx, String nodeInput) {
    return "Hello " + (nodeInput != null ? nodeInput : "World");
  }

  // Concise factory for a standard leaf node (rerunOnResume defaults to false).
  static final FunctionNode<String, String> helloNode =
      FunctionNodes.of(
          "hello_node", String.class, String.class, NodesAndWorkflows::myFunctionNode);

  // Explicit builder when setting options such as rerunOnResume, schemas, or NodeConfig.
  static final FunctionNode<String, String> successNode =
      FunctionNodes.builder(String.class, String.class)
          .name("hello")
          .rerunOnResume(true)
          .body(NodesAndWorkflows::myFunctionNode)
          .build();
  // --8<-- [end:node-forms]

  // --8<-- [start:workflows]
  static final FunctionNode<String, String> myFormattingNode =
      FunctionNodes.of(
          "my_formatting_node",
          String.class,
          String.class,
          (ctx, nodeInput) -> ">> " + nodeInput.trim() + " <<");

  static final FunctionNode<String, String> myWorkflow =
      FunctionNodes.builder(String.class, String.class)
          .name("my_workflow")
          .rerunOnResume(true)
          .body(
              (ctx, nodeInput) -> {
                Object greeted = ctx.runNode(helloNode, nodeInput).blockingGet();
                Object again = ctx.runNode(successNode, greeted).blockingGet();
                return (String) ctx.runNode(myFormattingNode, again).blockingGet();
              })
          .build();

  public static Workflow create() {
    return Workflow.builder()
        .name("root_agent")
        .edges(new Edge(Start.INSTANCE, myWorkflow))
        .build();
  }
  // --8<-- [end:workflows]

  private NodesAndWorkflows() {}
}
