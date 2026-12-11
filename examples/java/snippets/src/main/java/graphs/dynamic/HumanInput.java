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

// --8<-- [start:human-input]
import com.google.adk.workflow.Edge;
import com.google.adk.workflow.FunctionNode;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Start;
import com.google.adk.workflow.Workflow;

public final class HumanInput {

  public static Workflow create() {
    // Pauses the workflow and waits for user input. Because rerunOnResume is false
    // (the default), the user's reply becomes this node's output directly on resume.
    FunctionNode<Object, String> getUserApproval =
        FunctionNodes.builder(Object.class, String.class)
            .name("get_user_approval")
            .rerunOnResume(false)
            .body(
                (ctx, nodeInput) ->
                    FunctionNodes.requestInput(
                        "user_approval", "Please approve this request (Yes/No)"))
            .build();

    // The orchestrator calling the interactive step must set rerunOnResume(true).
    FunctionNode<Object, String> handleProcess =
        FunctionNodes.builder(Object.class, String.class)
            .name("handle_process")
            .rerunOnResume(true)
            .body(
                (ctx, nodeInput) -> {
                  Object response = ctx.runNode(getUserApproval).blockingGet();
                  if ("yes".equalsIgnoreCase(String.valueOf(response).trim())) {
                    return "Approved";
                  }
                  return "Denied";
                })
            .build();

    return Workflow.builder()
        .name("root_agent")
        .edges(new Edge(Start.INSTANCE, handleProcess))
        .build();
  }

  private HumanInput() {}
}
// --8<-- [end:human-input]
