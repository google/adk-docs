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

package com.google.adk.kt.examples.graphs.dynamic.getstarted

// --8<-- [start:get-started]
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.workflow

val myNode =
    node<Any?, String>(name = "hello_node") { _, _ ->
        "Hello World"
    }

// Define a dynamic workflow node. Any node that calls context.runNode() must
// set rerunOnResume = true so checkpoints replay cleanly on resume.
val myWorkflow =
    node<String, String>(name = "my_workflow", rerunOnResume = true) { context, _ ->
        // context.runNode() executes a child node and returns its output directly.
        context.runNode(myNode, nodeInput = "hello") as String
    }

// Build the workflow with a single edge from Start to the dynamic node.
val rootAgent =
    workflow("root_agent") {
        Start then myWorkflow
    }
// --8<-- [end:get-started]
