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

package com.google.adk.kt.examples.graphs.dynamic.parallelroute

// --8<-- [start:parallel-route]
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.workflow
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope

// Processes a single item.
val workerNode =
    node<String, String>(name = "worker_node") { _, item ->
        "done $item"
    }

// Runs workerNode concurrently for each item in the input list.
val parallelSupervisor =
    node<List<String>, List<String>>(
        name = "parallel_supervisor",
        rerunOnResume = true,
    ) { context, items ->
        coroutineScope {
            items
                .mapIndexed { index, item ->
                    // Concurrent runNode() calls need explicit run IDs (each containing
                    // at least one non-digit) for deterministic checkpointing, and
                    // useSubBranch = true isolates each worker's events.
                    val runId = "item_${index + 1}"
                    async {
                        context.runNode(
                            workerNode,
                            nodeInput = item,
                            runId = runId,
                            useSubBranch = true,
                        ) as String
                    }
                }
                .awaitAll()
        }
    }

val rootAgent =
    workflow("root_agent") {
        Start then parallelSupervisor
    }
// --8<-- [end:parallel-route]
