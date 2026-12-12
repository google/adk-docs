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

package com.google.adk.kt.examples.workflows.collaboration

// --8<-- [start:get-started]
import com.google.adk.kt.agents.AgentMode
import com.google.adk.kt.agents.Instruction
import com.google.adk.kt.agents.LlmAgent
import com.google.adk.kt.annotations.Param
import com.google.adk.kt.annotations.Tool
import com.google.adk.kt.apps.App
import com.google.adk.kt.models.Gemini
import com.google.adk.kt.types.Schema
import com.google.adk.kt.types.Type

// Stub tool classes — in a real agent these call external services.
class WeatherTools {
    @Tool(name = "get_weather", description = "Returns the current weather for a city.")
    fun getWeather(
        @Param("City name.") city: String,
    ): String = "Sunny, 22°C"

    @Tool(name = "user_info", description = "Returns profile information for the current user.")
    fun userInfo(): String = "Home city: San Francisco"

    @Tool(
        name = "geocode_address",
        description = "Converts an address to latitude and longitude.",
    )
    fun geocodeAddress(
        @Param("Street address or place name.") address: String,
    ): String = "37.7749, -122.4194"
}

class FlightTools {
    @Tool(
        name = "search_flights",
        description = "Searches for available flights between two airports.",
    )
    fun searchFlights(
        @Param("Origin airport code.") origin: String,
        @Param("Destination airport code.") destination: String,
    ): String = "3 flights found"

    @Tool(name = "book_flight", description = "Books a specific flight by ID.")
    fun bookFlight(
        @Param("Flight identifier.") flightId: String,
    ): String = "Flight booked"
}

val flightInputSchema =
    Schema(
        type = Type.OBJECT,
        properties =
            mapOf(
                "origin" to Schema(type = Type.STRING, description = "Departure airport code."),
                "destination" to Schema(type = Type.STRING, description = "Arrival airport code."),
            ),
        required = listOf("origin", "destination"),
    )

val flightResultSchema =
    Schema(
        type = Type.OBJECT,
        properties =
            mapOf(
                "confirmationId" to
                    Schema(type = Type.STRING, description = "Booking confirmation code."),
                "status" to Schema(type = Type.STRING, description = "Booking status."),
            ),
        required = listOf("confirmationId", "status"),
    )

fun createCollaborativeTeam(): App {
    val model = Gemini(name = "gemini-flash-latest")

    // weatherAgent runs in AgentMode.SINGLE_TURN: no user interaction, executes
    // one turn and returns automatically.
    val weatherAgent =
        LlmAgent(
            name = "weather_checker",
            model = model,
            mode = AgentMode.SINGLE_TURN,
            description = "Checks the current weather for a given city.",
            instruction = Instruction("Use the weather tools to look up the current weather."),
            tools = WeatherTools().generatedTools(),
        )

    // flightAgent runs in AgentMode.TASK: may ask the user clarifying questions
    // and automatically returns control to the coordinator via finish_task.
    val flightAgent =
        LlmAgent(
            name = "flight_booker",
            model = model,
            mode = AgentMode.TASK,
            description = "Searches for and books flights.",
            instruction =
                Instruction("Help the user find and book a flight using the available tools."),
            inputSchema = flightInputSchema,
            outputSchema = flightResultSchema,
            tools = FlightTools().generatedTools(),
        )

    // The coordinator declares subAgents. ADK automatically adds delegation tools
    // named after each subagent: weather_checker, flight_booker.
    val root =
        LlmAgent(
            name = "travel_planner",
            model = model,
            description = "Coordinator agent that delegates to weather and flight subagents.",
            instruction =
                Instruction(
                    "Help the user plan their trip. " +
                        "Use the weather checker and flight booker as needed.",
                ),
            subAgents = listOf(weatherAgent, flightAgent),
        )

    // Pass the coordinator as rootNode when its subagents configure a mode.
    return App(appName = "travel_planner", rootNode = root)
}
// --8<-- [end:get-started]
