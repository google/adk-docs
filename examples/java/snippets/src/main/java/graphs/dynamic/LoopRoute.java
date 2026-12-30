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

// --8<-- [start:loop-route]
import com.google.adk.agents.AgentMode;
import com.google.adk.agents.LlmAgent;
import com.google.adk.workflow.Edge;
import com.google.adk.workflow.FunctionNode;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Start;
import com.google.adk.workflow.Workflow;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public final class LoopRoute {

  /** Safety bound on the refinement loop. */
  private static final int MAX_FIX_ROUNDS = 3;

  public static Workflow create() {
    LlmAgent coderAgent =
        LlmAgent.builder()
            .name("generator_agent")
            .model("gemini-flash-latest")
            .mode(AgentMode.SINGLE_TURN)
            .instruction("Write Java code for the user request. Output code only.")
            .build();

    // Simulates a compile / lint pass. Empty string means no findings.
    FunctionNode<String, String> compileLintCheck =
        FunctionNodes.of(
            "lint_reviewer",
            String.class,
            String.class,
            (ctx, code) -> {
              List<String> findings = new ArrayList<>();
              if (!code.contains("/**")) {
                findings.add("every public method needs a Javadoc comment");
              }
              if (code.length() < 50) {
                findings.add("add error handling");
              }
              return String.join("; ", findings);
            });

    LlmAgent fixerAgent =
        LlmAgent.builder()
            .name("fixer_agent")
            .model("gemini-flash-latest")
            .mode(AgentMode.SINGLE_TURN)
            .instruction(
                """
                Refactor current code {code}.
                Based on compile & lint review: {findings}
                Output code only.""")
            .build();

    FunctionNode<String, String> codeWorkflow =
        FunctionNodes.builder(String.class, String.class)
            .name("code_workflow")
            .rerunOnResume(true)
            .body(
                (ctx, userRequest) -> {
                  String code = (String) ctx.runNode(coderAgent, userRequest).blockingGet();
                  String findings = (String) ctx.runNode(compileLintCheck, code).blockingGet();

                  for (int round = 0; !findings.isEmpty() && round < MAX_FIX_ROUNDS; round++) {
                    ctx.state().put("code", code);
                    ctx.state().put("findings", findings);

                    code =
                        (String)
                            ctx.runNode(
                                    fixerAgent, Map.of("code", code, "findings", findings))
                                .blockingGet();
                    findings = (String) ctx.runNode(compileLintCheck, code).blockingGet();
                  }

                  return code;
                })
            .build();

    return Workflow.builder()
        .name("root_agent")
        .edges(new Edge(Start.INSTANCE, codeWorkflow))
        .build();
  }

  private LoopRoute() {}
}
// --8<-- [end:loop-route]
