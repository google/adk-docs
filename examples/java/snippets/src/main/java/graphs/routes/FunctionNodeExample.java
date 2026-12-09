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

// The simplest node type: a FunctionNode built with FunctionNodes.of(...). It
// takes text in, returns text out, and the framework hands that value to the
// next node as its input. No session-state writes needed.

// --8<-- [start:function-node]
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Node;
import com.google.adk.workflow.Workflow;

public final class FunctionNodeExample {

  public static Workflow create() {
    // The returned value becomes the node's output.
    Node myFunctionNode =
        FunctionNodes.of(
            "my_function_node",
            String.class,
            String.class,
            (ctx, text) -> {
              String inputTextModified = text.toUpperCase();
              return inputTextModified;
            });

    // The successor receives my_function_node's output as its typed input.
    Node addSuffix =
        FunctionNodes.of(
            "add_suffix", String.class, String.class, (ctx, text) -> text + " IS AWESOME!");

    return Workflow.builder()
        .name("function_node_pipeline")
        .edges(g -> g.fromStart().chain(myFunctionNode, addSuffix))
        .build();
  }
}
// --8<-- [end:function-node]
