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

package com.google.adk.kt.examples.graphs.dynamic.sequenceroute

// --8<-- [start:sequence-route]
import com.google.adk.kt.agents.Instruction
import com.google.adk.kt.agents.LlmAgent
import com.google.adk.kt.models.Gemini
import com.google.adk.kt.types.Schema
import com.google.adk.kt.types.Type
import com.google.adk.kt.workflow.Start
import com.google.adk.kt.workflow.node
import com.google.adk.kt.workflow.workflow

val cityTimeSchema =
    Schema(
        type = Type.OBJECT,
        properties =
            mapOf(
                "time_info" to Schema(type = Type.STRING, description = "Time information."),
                "city" to Schema(type = Type.STRING, description = "City name."),
            ),
        required = listOf("time_info", "city"),
    )

val cityGeneratorAgent =
    LlmAgent(
        name = "city_generator_agent",
        model = Gemini(name = "gemini-flash-latest"),
        instruction = Instruction("Return the name of a random city. Return only the name."),
    )

// Simulate returning the current time in a specified city.
val cityTimeFunction =
    node<String, Map<String, String>>(
        name = "city_time_function",
        outputSchema = cityTimeSchema,
    ) { _, city ->
        mapOf("time_info" to "10:10 AM", "city" to city.trim())
    }

val cityReportAgent =
    LlmAgent(
        name = "city_report_agent",
        model = Gemini(name = "gemini-flash-latest"),
        inputSchema = cityTimeSchema,
        instruction = Instruction("Output the data provided by the previous node as a sentence."),
    )

val cityWorkflow =
    node<Any?, String>(name = "city_workflow", rerunOnResume = true) { context, _ ->
        val city = context.runNode(cityGeneratorAgent) as String
        val cityTime = context.runNode(cityTimeFunction, nodeInput = city)
        val reportText = context.runNode(cityReportAgent, nodeInput = cityTime) as String

        reportText
    }

val rootAgent =
    workflow("root_agent") {
        Start then cityWorkflow
    }
// --8<-- [end:sequence-route]
