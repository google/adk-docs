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

// --8<-- [start:parallel-route]
import com.fasterxml.jackson.core.type.TypeReference;
import com.google.adk.workflow.Edge;
import com.google.adk.workflow.FunctionNode;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.RunNodeConfig;
import com.google.adk.workflow.Start;
import com.google.adk.workflow.Workflow;
import io.reactivex.rxjava3.core.Flowable;
import io.reactivex.rxjava3.schedulers.Schedulers;
import java.util.List;

public final class ParallelRoute {

  public static Workflow create() {
    // Processes a single item.
    FunctionNode<String, String> workerNode =
        FunctionNodes.of("worker_node", String.class, String.class, (ctx, item) -> "done " + item);

    // Runs workerNode in parallel for each item in the input list.
    FunctionNode<List<String>, List<String>> parallelSupervisor =
        FunctionNodes.builder(
                new TypeReference<List<String>>() {}, new TypeReference<List<String>>() {})
            .name("parallel_supervisor")
            .rerunOnResume(true)
            .body(
                (ctx, items) ->
                    Flowable.range(0, items.size())
                        .concatMapEager(
                            i ->
                                ctx.runNode(
                                        workerNode,
                                        items.get(i),
                                        RunNodeConfig.builder()
                                            .useSubBranch(true)
                                            .runId("item-" + i)
                                            .build())
                                    .subscribeOn(Schedulers.io())
                                    .toFlowable())
                        .map(Object::toString)
                        .toList()
                        .blockingGet())
            .build();

    return Workflow.builder()
        .name("root_agent")
        .edges(new Edge(Start.INSTANCE, parallelSupervisor))
        .build();
  }

  private ParallelRoute() {}
}
// --8<-- [end:parallel-route]
