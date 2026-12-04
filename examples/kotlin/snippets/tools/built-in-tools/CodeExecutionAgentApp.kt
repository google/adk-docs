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

package com.google.adk.kt.examples.tools.builtintools

// --8<-- [start:full_code]
import com.google.adk.kt.agents.Instruction
import com.google.adk.kt.agents.LlmAgent
import com.google.adk.kt.models.Gemini
import com.google.adk.kt.runners.InMemoryRunner
import com.google.adk.kt.runners.Runner
import com.google.adk.kt.sessions.InMemorySessionService
import com.google.adk.kt.sessions.SessionKey
import com.google.adk.kt.tools.BuiltInCodeExecutionTool
import com.google.adk.kt.types.Content
import com.google.adk.kt.types.Part
import kotlinx.coroutines.runBlocking

private const val AGENT_NAME = "calculator_agent"
private const val APP_NAME = "calculator"
private const val USER_ID = "user1234"
private const val SESSION_ID = "session_code_exec_async"
private const val GEMINI_MODEL = "gemini-2.0-flash"

// Agent Definition
val codeAgent =
    LlmAgent(
        name = AGENT_NAME,
        model = Gemini(name = GEMINI_MODEL),
        tools = listOf(BuiltInCodeExecutionTool()),
        instruction =
            Instruction(
                """
                You are a calculator agent.
                When given a mathematical expression, write and execute Python code to calculate the result.
                Return only the final numerical result as plain text, without markdown or code blocks.
                """.trimIndent(),
            ),
        description = "Executes Python code to perform calculations.",
    )

// Agent Interaction (Async)
suspend fun callAgentAsync(
    runner: Runner,
    query: String,
) {
    val content = Content(role = "user", parts = listOf(Part(text = query)))
    println("\n--- Running Query: $query ---")
    try {
        runner
            .runAsync(
                userId = USER_ID,
                sessionId = SESSION_ID,
                newMessage = content,
            ).collect { event ->
                println("Event ID: ${event.id}, Author: ${event.author}")

                // --- Check for specific parts FIRST ---
                var hasSpecificPart = false
                val parts = event.content?.parts.orEmpty()
                for (part in parts) {
                    val executableCode = part.executableCode
                    val codeExecutionResult = part.codeExecutionResult
                    val text = part.text
                    if (executableCode != null) {
                        println(
                            "  Debug: Agent generated code:\n```python\n" +
                                "${executableCode.code}\n```",
                        )
                        hasSpecificPart = true
                    } else if (codeExecutionResult != null) {
                        println(
                            "  Debug: Code Execution Result: ${codeExecutionResult.outcome}" +
                                " - Output:\n${codeExecutionResult.output}",
                        )
                        hasSpecificPart = true
                    } else if (!text.isNullOrBlank()) {
                        println("  Text: '${text.trim()}'")
                    }
                }

                // --- Check for final response AFTER specific parts ---
                if (!hasSpecificPart && event.isFinalResponse) {
                    val firstText = parts.firstOrNull()?.text
                    if (firstText != null) {
                        val finalResponseText = firstText.trim()
                        println("==> Final Agent Response: $finalResponseText")
                    } else {
                        println("==> Final Agent Response: [No text content in final event]")
                    }
                }
            }
    } catch (e: Exception) {
        println("ERROR during agent run: ${e.message}")
    }
    println("------------------------------")
}

fun main() =
    runBlocking {
        // Session and Runner
        val sessionService = InMemorySessionService()
        sessionService.createSession(SessionKey(APP_NAME, USER_ID, SESSION_ID))
        val runner =
            InMemoryRunner(
                agent = codeAgent,
                appName = APP_NAME,
                sessionService = sessionService,
            )

        callAgentAsync(runner, "Calculate the value of (5 + 7) * 3")
        callAgentAsync(runner, "What is 10 factorial?")
    }
// --8<-- [end:full_code]
