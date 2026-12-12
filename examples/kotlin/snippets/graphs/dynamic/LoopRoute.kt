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

package com.google.adk.kt.examples.graphs.dynamic.looproute

// --8<-- [start:loop-route]
import com.google.adk.kt.agents.Instruction
import com.google.adk.kt.agents.LlmAgent
import com.google.adk.kt.events.Event
import com.google.adk.kt.events.EventActions
import com.google.adk.kt.models.Gemini
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.workflow

private const val MAX_FIX_ROUNDS = 3

val coderAgent =
    LlmAgent(
        name = "generator_agent",
        model = Gemini(name = "gemini-flash-latest"),
        instruction = Instruction("Write Kotlin code for the user request. Output code only."),
    )

// Simulate a compile and lint pass. Empty findings means the code is clean.
val compileLintCheck =
    node<String, Map<String, String>>(name = "lint_reviewer") { _, code ->
        val findings =
            buildList {
                if (!code.contains("/**")) {
                    add("every function needs a KDoc comment")
                }
                if (code.length < 50) {
                    add("add error handling")
                }
            }
        mapOf("findings" to findings.joinToString("; "))
    }

val fixerAgent =
    LlmAgent(
        name = "fixer_agent",
        model = Gemini(name = "gemini-flash-latest"),
        instruction =
            Instruction(
                """
                Refactor current code {code}.
                Based on compile & lint review: {findings}
                Output code only.
                """.trimIndent(),
            ),
    )

val codeWorkflow =
    node<String, String>(name = "code_workflow", rerunOnResume = true) { context, userRequest ->
        var code = context.runNode(coderAgent, nodeInput = userRequest) as String
        var checkResp = context.runNode(compileLintCheck, nodeInput = code) as Map<*, *>
        var findings = checkResp["findings"] as? String ?: ""

        var round = 0
        while (findings.isNotEmpty() && round < MAX_FIX_ROUNDS) {
            // Emit a state delta event so fixerAgent's instruction template can read
            // {code} and {findings} from session state.
            emit(
                Event(
                    actions =
                        EventActions(
                            stateDelta = mutableMapOf("code" to code, "findings" to findings),
                        ),
                ),
            )
            code =
                context.runNode(
                    fixerAgent,
                    nodeInput = mapOf("code" to code, "findings" to findings),
                ) as String
            checkResp = context.runNode(compileLintCheck, nodeInput = code) as Map<*, *>
            findings = checkResp["findings"] as? String ?: ""
            round++
        }

        code
    }

val rootAgent =
    workflow("root_agent") {
        Start then codeWorkflow
    }
// --8<-- [end:loop-route]
