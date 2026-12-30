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

// A loop is a BACK-EDGE in the graph: a downstream node routes back to an
// earlier node, and the engine re-activates that node with a fresh lifecycle on
// each iteration. The loop exits when the critic picks the terminal branch.
//
//   START -> seed_draft -> critic --REVISE--> refine --+
//                            ^                         |
//                            +-------------------------+
//                          critic --DONE--> finalize

// --8<-- [start:loop-escalation]
import com.fasterxml.jackson.core.type.TypeReference;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.Node;
import com.google.adk.workflow.Route;
import com.google.adk.workflow.Workflow;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

public final class LoopEscalationExample {

  /** The critic is satisfied once the draft has at least this many bullets. */
  private static final int REQUIRED_BULLETS = 3;

  private static final TypeReference<List<String>> BULLETS = new TypeReference<>() {};

  public static Workflow create() {
    // The draft is its list of bullets; the topic is kept in session state.
    Node seedDraft =
        FunctionNodes.of(
            "seed_draft",
            String.class,
            BULLETS,
            (ctx, text) -> {
              String topic = text.trim();
              ctx.state().put("topic", topic);
              return List.of(topic + " — point 1");
            });

    Node critic =
        FunctionNodes.of(
            "critic",
            BULLETS,
            BULLETS,
            (ctx, bullets) -> {
              String route = bullets.size() >= REQUIRED_BULLETS ? "DONE" : "REVISE";
              ctx.routes(List.of(new Route.Tag(route)));
              return bullets;
            });

    Node refine =
        FunctionNodes.of(
            "refine",
            BULLETS,
            BULLETS,
            (ctx, bullets) -> {
              List<String> updated = new ArrayList<>(bullets);
              updated.add(ctx.state().get("topic") + " — point " + (bullets.size() + 1));
              return updated;
            });

    Node finalize =
        FunctionNodes.of(
            "finalize",
            BULLETS,
            String.class,
            (ctx, bullets) ->
                "Approved after "
                    + bullets.size()
                    + " bullets:\n"
                    + bullets.stream().map(b -> "  • " + b).collect(Collectors.joining("\n")));

    return Workflow.builder()
        .name("loop_workflow")
        .edges(
            g -> {
              g.fromStart()
                  .chain(seedDraft, critic)
                  .route(
                      r -> {
                        r.on("REVISE").then(refine);
                        r.on("DONE").then(finalize);
                      });
              g.from(refine).then(critic); // back-edge: loop back for another review
            })
        .build();
  }
}
// --8<-- [end:loop-escalation]
