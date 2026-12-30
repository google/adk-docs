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

// --8<-- [start:data-handling]
import com.google.adk.agents.AgentMode;
import com.google.adk.agents.LlmAgent;
import com.google.adk.workflow.Edge;
import com.google.adk.workflow.FunctionNode;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Start;
import com.google.adk.workflow.Workflow;
import java.util.Arrays;
import java.util.stream.Collectors;

public final class DataHandling {

  public static Workflow create() {
    // Set SINGLE_TURN so the LlmAgent takes nodeInput as its user turn and emits its reply as output.
    LlmAgent draftAgent =
        LlmAgent.builder()
            .name("draft_agent")
            .model("gemini-flash-latest")
            .mode(AgentMode.SINGLE_TURN)
            .instruction("Write a short draft for the user request.")
            .build();

    FunctionNode<String, String> formatFunctionNode =
        FunctionNodes.of(
            "format_function_node",
            String.class,
            String.class,
            (ctx, rawDraft) ->
                Arrays.stream(rawDraft.split("\n"))
                    .map(String::trim)
                    .filter(line -> !line.isEmpty())
                    .map(line -> "| " + line)
                    .collect(Collectors.joining("\n")));

    FunctionNode<String, String> editorialWorkflow =
        FunctionNodes.builder(String.class, String.class)
            .name("editorial_workflow")
            .rerunOnResume(true)
            .body(
                (ctx, userRequest) -> {
                  // Agent node generates output directly returned by runNode.
                  Object rawDraft = ctx.runNode(draftAgent, userRequest).blockingGet();

                  // Function node formats the text.
                  return (String) ctx.runNode(formatFunctionNode, rawDraft).blockingGet();
                })
            .build();

    return Workflow.builder()
        .name("root_agent")
        .edges(new Edge(Start.INSTANCE, editorialWorkflow))
        .build();
  }

  private DataHandling() {}
}
// --8<-- [end:data-handling]
