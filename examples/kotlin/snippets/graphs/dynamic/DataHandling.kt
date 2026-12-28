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

package com.google.adk.kt.examples.graphs.dynamic.datahandling

// --8<-- [start:data-handling]
import com.google.adk.kt.agents.Instruction
import com.google.adk.kt.agents.LlmAgent
import com.google.adk.kt.models.Gemini
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.workflow

val draftAgent =
    LlmAgent(
        name = "draft_agent",
        model = Gemini(name = "gemini-flash-latest"),
        instruction = Instruction("Write a short draft for the user request."),
    )

val formatFunctionNode =
    node<String, String>(name = "format_function_node") { _, rawDraft ->
        rawDraft
            .lines()
            .map { it.trim() }
            .filter { it.isNotEmpty() }
            .joinToString("\n") { "| $it" }
    }

val editorialWorkflow =
    node<String, String>(
        name = "editorial_workflow",
        rerunOnResume = true,
    ) { context, userRequest ->
        // LlmAgent implements Node, so pass it to context.runNode() directly.
        val rawDraft = context.runNode(draftAgent, nodeInput = userRequest) as String

        // Pass the agent's output straight into the next node.
        context.runNode(formatFunctionNode, nodeInput = rawDraft) as String
    }

val rootAgent =
    workflow("root_agent") {
        Start then editorialWorkflow
    }
// --8<-- [end:data-handling]
