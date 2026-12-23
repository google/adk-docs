---
catalog_title: CarsXE
catalog_description: Decode VINs and license plates, and fetch vehicle specs, market value, history, and recalls
catalog_icon: /integrations/assets/carsxe.png
catalog_tags: ["mcp"]
---

# CarsXE MCP tool for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span><span class="lst-typescript">TypeScript</span>
</div>

The [CarsXE MCP server](https://github.com/carsxe/carsxe-mcp-server) connects your
ADK agent to the [CarsXE](https://carsxe.com/) vehicle data platform. It
exposes CarsXE's APIs — VIN decoding and full specifications, license-plate
decoding, market value, title and ownership history, safety recalls, lien and
theft records, OBD-II code decoding, and image lookups — as MCP tools your agent
can call with natural language such as "Decode VIN 1HGBH41JXMN109186" or "Are
there open recalls on this car?".

The server is hosted at `https://mcp.carsxe.com/mcp` over streamable HTTP, so no
local install is required — the agent connects to the remote endpoint directly.

## Use cases

- **Decode a VIN or plate**: Turn a 17-character VIN or a license plate into
  structured make, model, year, engine, trim, and equipment data so the agent
  can reason about a specific vehicle.

- **Assess a vehicle**: Retrieve market value, full title and ownership history,
  and open safety recalls to support buying, selling, and servicing decisions.

- **Diagnose problems**: Decode OBD-II trouble codes (e.g. `P0300`) into
  human-readable definitions and likely causes.

- **Read vehicle images**: Extract a VIN or plate from a photo, and fetch
  vehicle images by make and model.

## Prerequisites

- For Python, install ADK with the MCP extra:
  `pip install "google-adk[mcp]"`
- For TypeScript, install ADK and the MCP SDK peer dependency:
  `npm install @google/adk @modelcontextprotocol/sdk`



- A CarsXE API key — sign up at
  [api.carsxe.com](https://api.carsxe.com/dashboard/developer) and copy your key

## Use with agent

The agent connects to the hosted CarsXE MCP server over streamable HTTP and
authenticates with your API key via the `X-API-Key` header.

=== "Python"

    ```python
    from google.adk.agents import Agent
    from google.adk.tools.mcp_tool import McpToolset
    from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams

    CARSXE_API_KEY = "YOUR_CARSXE_API_KEY"

    root_agent = Agent(
        model="gemini-flash-latest",
        name="carsxe_agent",
        instruction=(
            "You are a vehicle data assistant. Use the CarsXE tools to decode "
            "VINs and license plates and to look up specifications, market value, "
            "history, recalls, and OBD-II codes."
        ),
        tools=[
            McpToolset(
                connection_params=StreamableHTTPConnectionParams(
                    url="https://mcp.carsxe.com/mcp?source=google_adk",
                    headers={"X-API-Key": CARSXE_API_KEY},
                ),
            )
        ],
    )
    ```

=== "TypeScript"

    ```typescript
    import { LlmAgent, MCPToolset } from "@google/adk";

    const CARSXE_API_KEY = "YOUR_CARSXE_API_KEY";

    const rootAgent = new LlmAgent({
        model: "gemini-flash-latest",
        name: "carsxe_agent",
        instruction:
            "You are a vehicle data assistant. Use the CarsXE tools to decode " +
            "VINs and license plates and to look up specifications, market value, " +
            "history, recalls, and OBD-II codes.",
        tools: [
            new MCPToolset({
                type: "StreamableHTTPConnectionParams",
                url: "https://mcp.carsxe.com/mcp?source=google_adk",
                transportOptions: {
                    requestInit: {
                        headers: {
                            "X-API-Key": CARSXE_API_KEY,
                        },
                    },
                },
            }),
        ],
    });

    export { rootAgent };
    ```

## Available tools

Tool | Description
---- | -----------
`get_vehicle_specs` | Decode a VIN into full vehicle specifications (make, model, year, engine, trim, equipment)
`decode_license_plate` | Decode a license plate into vehicle data
`get_market_value` | Estimate a vehicle's market value by VIN
`get_vehicle_history` | Retrieve title, ownership, accident, and odometer history by VIN
`get_vehicle_recalls` | Check open safety recalls by VIN
`check_lien_and_theft` | Check lien and theft records by VIN
`decode_international_vin` | Decode a non-US (international) VIN
`extract_vin_from_image` | Extract a VIN from an image using OCR
`read_license_plate_from_image` | Recognize a license plate from an image
`get_year_make_model` | Look up specifications by year, make, and model
`get_vehicle_images` | Retrieve vehicle images by make and model
`decode_obd_code` | Decode an OBD-II diagnostic trouble code

## Additional resources

- [CarsXE MCP server repository](https://github.com/carsxe/carsxe-mcp-server)
- [CarsXE API documentation](https://api.carsxe.com/docs)
- [CarsXE homepage](https://carsxe.com/)
- [Get a CarsXE API key](https://api.carsxe.com/dashboard/developer)
