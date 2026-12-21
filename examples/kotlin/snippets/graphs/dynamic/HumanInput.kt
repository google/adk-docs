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

package com.google.adk.kt.examples.graphs.dynamic.humaninput

// --8<-- [start:human-input]
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.requestInput
import com.google.adk.kt.workflow.workflow

// Pauses the workflow and waits for user input. With rerunOnResume = false
// (the default), the user's answer becomes this node's output directly.
val getUserApproval =
    node<Any?, String>(name = "get_user_approval", rerunOnResume = false) { _, _ ->
        requestInput(message = "Please approve this request (Yes/No)")
    }

// The orchestrator calling the interactive step.
val handleProcess =
    node<Any?, String>(name = "handle_process", rerunOnResume = true) { context, _ ->
        val userResponse = (context.runNode(getUserApproval) as? String).orEmpty().trim()

        if (userResponse.equals("yes", ignoreCase = true)) {
            "Approved"
        } else {
            "Denied"
        }
    }

val rootAgent =
    workflow("root_agent") {
        Start then handleProcess
    }
// --8<-- [end:human-input]
