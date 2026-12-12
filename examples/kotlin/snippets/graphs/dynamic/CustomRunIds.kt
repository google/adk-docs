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

package com.google.adk.kt.examples.graphs.dynamic.customrunids

// --8<-- [start:custom-execution-ids]
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.workflow
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope

// Stands in for loading orders from your own data source.
suspend fun getOrders(): List<Map<String, Any>> =
    listOf(
        mapOf("order_id" to "a91", "cart_items" to listOf("keyboard", "mouse")),
        mapOf("order_id" to "b02", "cart_items" to listOf("monitor")),
        mapOf("order_id" to "c73", "cart_items" to listOf("dock", "cable", "hub")),
    )

// Processes a single order.
val processOrder =
    node<Map<String, Any?>, String>(name = "process_order") { _, order ->
        "processed ${order["order_id"]}"
    }

val processAllOrders =
    node<Any?, List<String>>(name = "process_all_orders", rerunOnResume = true) { context, _ ->
        val orders = getOrders()

        coroutineScope {
            orders
                .map { order ->
                    val orderId = order["order_id"] as String
                    // Pass runId to supply a stable custom identifier. Custom run IDs
                    // must contain at least one non-digit character (and no '/', '@',
                    // or '.') to avoid colliding with auto-generated numeric IDs.
                    async {
                        context.runNode(
                            processOrder,
                            nodeInput = order,
                            runId = "order-$orderId",
                        ) as String
                    }
                }
                .awaitAll()
        }
    }

val rootAgent =
    workflow("root_agent") {
        Start then processAllOrders
    }
// --8<-- [end:custom-execution-ids]
