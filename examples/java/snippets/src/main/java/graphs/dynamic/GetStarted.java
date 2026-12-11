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

// --8<-- [start:get-started]
import com.google.adk.workflow.Edge;
import com.google.adk.workflow.FunctionNode;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Start;
import com.google.adk.workflow.Workflow;

public final class GetStarted {

  public static Workflow create() {
    FunctionNode<Object, String> myNode =
        FunctionNodes.of("hello_node", Object.class, String.class, (ctx, nodeInput) -> "Hello World");

    // Define a dynamic workflow node. Any node that calls ctx.runNode() must set
    // rerunOnResume(true) so completed children replay from their checkpoints on resume.
    FunctionNode<String, String> myWorkflow =
        FunctionNodes.builder(String.class, String.class)
            .name("my_workflow")
            .rerunOnResume(true)
            .body((ctx, nodeInput) -> (String) ctx.runNode(myNode, "hello").blockingGet())
            .build();

    return Workflow.builder()
        .name("root_agent")
        .edges(new Edge(Start.INSTANCE, myWorkflow))
        .build();
  }

  private GetStarted() {}
}
// --8<-- [end:get-started]
