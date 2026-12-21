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

package com.google.adk.kt.examples.graphs.dynamic.nodes

// --8<-- [start:node-forms]
import com.google.adk.kt.agents.Context
import com.google.adk.kt.workflow.Node
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.workflow
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flow

// Plain Kotlin function wrapped by node().
fun helloWorld(nodeInput: Any?): String = "Hello ${nodeInput ?: "World"}"

// Concise factory: creates a FunctionNode with typed input and output ports.
val myFunctionNode =
    node<Any?, String>(name = "hello_node") { _, nodeInput ->
        helloWorld(nodeInput)
    }

// Explicit Node implementation for reusable node classes or custom Flow emission.
class HelloNode(
    override val name: String = "hello",
    override val rerunOnResume: Boolean = false,
) : Node {
    override fun runNode(
        context: Context,
        nodeInput: Any?,
    ): Flow<Any?> =
        flow {
            emit(helloWorld(nodeInput))
        }
}

val helloNode = HelloNode(name = "hello")
// --8<-- [end:node-forms]

// --8<-- [start:workflows]
val myFormattingNode =
    node<String, String>(name = "my_formatting_node") { _, nodeInput ->
        ">> ${nodeInput.trim()} <<"
    }

val myWorkflow =
    node<Any?, String>(name = "my_workflow", rerunOnResume = true) { context, _ ->
        val result = context.runNode(myFunctionNode, nodeInput = "Hello") as String
        val resultFormatted = context.runNode(myFormattingNode, nodeInput = result) as String
        resultFormatted
    }

val rootAgent =
    workflow("root_agent") {
        Start then myWorkflow
    }
// --8<-- [end:workflows]
