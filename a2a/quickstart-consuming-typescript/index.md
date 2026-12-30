# Quickstart: Consuming a remote agent via A2A

Supported in ADKTypeScript v2.5.0

This quickstart shows you how to consume a remote agent from an Agent Development Kit (ADK) TypeScript agent using the [Agent2Agent (A2A) protocol](https://a2a-protocol.org/). Use `RemoteA2AAgent` to treat a remote A2A service as a standard sub-agent inside your local ADK agent tree.

## Overview

This example builds a multi-agent system that rolls dice locally and checks prime numbers by calling a remote A2A agent:

```text
┌─────────────────┐    ┌──────────────────┐    ┌────────────────────┐
│   Root Agent    │───▶│   Roll Agent     │    │   Remote Prime     │
│   (Local)       │    │   (Local)        │    │   Agent            │
│                 │    │                  │    │  (localhost:8001)  │
│                 │───▶│                  │◀───│                    │
└─────────────────┘    └──────────────────┘    └────────────────────┘
```

The sample consists of three agents:

- **Root Agent** (`root_agent`): The local `LlmAgent` orchestrator that delegates tasks to specialized sub-agents.
- **Roll Agent** (`roll_agent`): A local sub-agent that rolls dice using a function tool.
- **Prime Agent** (`prime_agent`): A `RemoteA2AAgent` that delegates prime number checks to a separate A2A server running on port 8001.

## Set up the project

A2A client support is built into `@google/adk`, so you do not need to install a separate A2A package. If you have not set up an ADK TypeScript environment yet, follow the [TypeScript Quickstart for ADK](https://adk.dev/get-started/typescript/index.md) to install Node.js, initialize your project, and configure `GEMINI_API_KEY` in a `.env` file.

Clone the repository and navigate to the [`a2a_basic` sample](https://github.com/google/adk-docs/tree/main/examples/typescript/snippets/a2a/a2a_basic), then install dependencies:

```bash
cd examples/typescript/snippets/a2a/a2a_basic
npm install
```

The sample directory contains the following files:

```text
a2a_basic/
├── remote_a2a/
│   └── check_prime_agent.ts   # Remote agent exposed over A2A.
├── agent.ts                   # Local root agent consuming the remote agent.
├── callbacks.ts               # Request callback and metadata example.
├── package.json
└── tsconfig.json
```

## Expose and start the remote agent server

To test consuming a remote agent locally, start a separate A2A server that hosts `check_prime_agent`. Because A2A is a wire protocol, the remote server can run in ADK Python, ADK TypeScript, ADK Go, ADK Java, or any A2A-compatible framework.

The sample defines the remote prime-checking agent in `remote_a2a/check_prime_agent.ts`:

a2a_basic/remote_a2a/check_prime_agent.ts

```typescript
/**
 * @license
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import {FunctionTool, LlmAgent} from '@google/adk';
import {z} from 'zod';

const checkPrimeTool = new FunctionTool({
  name: 'check_prime',
  description: 'Checks whether each integer in a list is a prime number.',
  parameters: z.object({
    nums: z.array(z.number().int()).describe('The list of integers to check.'),
  }),
  execute: ({nums}) => {
    const primes = new Set<number>();
    for (const num of nums) {
      if (num <= 1) {
        continue;
      }
      let isPrime = true;
      for (let i = 2; i * i <= num; i++) {
        if (num % i === 0) {
          isPrime = false;
          break;
        }
      }
      if (isPrime) {
        primes.add(num);
      }
    }
    if (primes.size === 0) {
      return 'No prime numbers found.';
    }
    return `${Array.from(primes).join(', ')} are prime numbers.`;
  },
});

export const rootAgent = new LlmAgent({
  name: 'check_prime_agent',
  model: 'gemini-flash-latest',
  description: 'Agent that checks whether numbers are prime.',
  instruction:
    'You check whether numbers are prime. When checking prime numbers, call the check_prime tool with a list of integers.',
  tools: [checkPrimeTool],
});
```

Start the ADK API server with the `--a2a` flag on port 8001 to avoid conflicting with port 8000, which `adk web` uses by default:

```bash
npx adk api_server --a2a --port 8001 remote_a2a
```

Local development only

This command starts an unauthenticated local server on localhost for testing. Configure authentication before exposing an A2A server beyond your local machine.

### Verify the remote agent card

The A2A protocol requires each remote agent to publish an **agent card** describing its identity, capabilities, and RPC endpoints at `/.well-known/agent-card.json`. When you run `npx adk api_server --a2a`, ADK generates and serves this card automatically at `/a2a/APP_NAME/.well-known/agent-card.json`, where `APP_NAME` is the agent file or directory name, such as `check_prime_agent`.

Verify that the card is reachable:

```bash
- **HTTP or HTTPS URL:** Pass the agent's base URL (such as
  `http://localhost:8001/a2a/check_prime_agent/`); `RemoteA2AAgent` resolves
  `.well-known/agent-card.json` relative to it lazily on first invocation. By
```

A2A protocol version

ADK TypeScript uses `@a2a-js/sdk` 0.3.x, which expects A2A 0.3 agent cards that include top-level `url` and `preferredTransport` fields.

## Connect to the remote agent

Import `RemoteA2AAgent` from `@google/adk/a2a`, or from the top-level `@google/adk` package, configure `primeAgent` with the remote agent's `name`, `description`, and `agentCard`, and pass `primeAgent` into `subAgents` on your local `LlmAgent`:

a2a_basic/agent.ts

```typescript
/**
 * @license
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import {FunctionTool, LlmAgent} from '@google/adk';
import {RemoteA2AAgent} from '@google/adk/a2a';
import {z} from 'zod';

const rollDieTool = new FunctionTool({
  name: 'roll_die',
  description: 'Rolls a die with the specified number of sides.',
  parameters: z.object({
    sides: z.number().int().min(1).describe('The number of sides on the die.'),
  }),
  execute: ({sides}) => {
    return {result: Math.floor(Math.random() * sides) + 1};
  },
});

const rollAgent = new LlmAgent({
  name: 'roll_agent',
  model: 'gemini-flash-latest',
  description: 'Handles rolling dice of different sizes.',
  instruction:
    'You are responsible for rolling dice based on the user request. Call the roll_die tool with the number of sides as an integer.',
  tools: [rollDieTool],
});

const primeAgent = new RemoteA2AAgent({
  name: 'prime_agent',
  description: 'Agent that handles checking if numbers are prime.',
  agentCard: 'http://localhost:8001/a2a/check_prime_agent/',
});

export const rootAgent = new LlmAgent({
  name: 'root_agent',
  model: 'gemini-flash-latest',
  description:
    'Assistant that rolls dice locally and delegates prime number checks to a remote A2A agent.',
  instruction: `You are DicePrimeBot, a helpful assistant that can roll dice and check if numbers are prime.
You delegate rolling dice tasks to roll_agent and prime checking tasks to prime_agent.
Follow these steps:
1. If the user asks to roll a die, delegate to roll_agent.
2. If the user asks to check primes, delegate to prime_agent.
3. If the user asks to roll a die and then check if the result is prime, call roll_agent first, then pass the result to prime_agent.
Always clarify the results before proceeding.`,
  subAgents: [rollAgent, primeAgent],
});
```

The `agentCard` property accepts three forms:

- **HTTP or HTTPS URL:** Resolves the agent card lazily on first invocation using `RemoteA2AAgent`. By default, fetched cards must serve RPC endpoints over HTTPS, or HTTP on loopback hosts such as localhost, and share the same origin as the card URL. Use `resolveAgentCardOptions` to relax these checks for trusted internal deployments.
- **Local file path or `file://` URL:** Reads the agent card JSON from disk.
- **Pre-loaded `AgentCard` object:** Uses an in-memory card object directly without making a network fetch.

If you manage your own A2A client lifecycle or connection pool, pass a pre-initialized `client` instead of `agentCard`.

## Run the consuming agent

In a separate terminal from the `a2a_basic/` directory, start the ADK web interface:

```bash
npx adk web
```

Open http://localhost:8000 in your browser, select `agent` from the agent selector, and try these prompts:

**Local dice rolling using `roll_agent`:**

```text
User: Roll a 6-sided die
Agent: I rolled a 6-sided die and got 4.
```

**Remote prime checking delegated to `prime_agent` over A2A:**

```text
User: Is 7 a prime number?
Agent: Yes, 7 is a prime number.
```

**Combined workflow using local `roll_agent` followed by remote `prime_agent`:**

```text
User: Roll a 10-sided die and check if the result is prime.
Agent: I rolled a 7, and 7 is a prime number.
```

## Advanced configuration: callbacks and metadata

Inspect or modify outgoing A2A requests and incoming A2A stream events using `beforeRequestCallbacks` and `afterRequestCallbacks`, and attach request-level metadata with `metadata`:

a2a_basic/callbacks.ts

```typescript
import {RemoteA2AAgent} from '@google/adk/a2a';
import type {
  AfterA2ARequestCallback,
  BeforeA2ARequestCallback,
} from '@google/adk/a2a';

const addRequestMetadata: BeforeA2ARequestCallback = (ctx, params) => {
  params.metadata = {
    ...params.metadata,
    invocation_id: ctx.invocationId,
  };
};

const logRemoteEvent: AfterA2ARequestCallback = (_ctx, event) => {
  console.log('Received A2A event kind:', event.kind);
};

export const configuredPrimeAgent = new RemoteA2AAgent({
  name: 'prime_agent',
  description: 'Agent that handles checking if numbers are prime.',
  agentCard: 'http://localhost:8001/a2a/check_prime_agent/',
  beforeRequestCallbacks: [addRequestMetadata],
  afterRequestCallbacks: [logRemoteEvent],
  metadata: {
    environment: 'local',
  },
});
```

- **`beforeRequestCallbacks`**: Runs before sending each request to the remote agent. Mutate `params` in place to adjust metadata or message configuration, or return a rejected `Promise` to abort the request.
- **`afterRequestCallbacks`**: Runs after each A2A response event arrives and before ADK converts it to an ADK `Event`. Return a rejected `Promise` to stop further processing.

For all configuration options, including custom `client` and `clientFactory` overrides, `messageSendConfig`, and `resolveAgentCardOptions`, see the [`RemoteA2AAgentConfig` API reference](https://adk.dev/api-reference/typescript/interfaces/RemoteA2AAgentConfig.html).

## Next steps

- [**Introduction to A2A**](https://adk.dev/a2a/intro/index.md): Learn how A2A agent cards, tasks, and message exchange work in ADK.
- [**A2A protocol overview**](https://adk.dev/a2a/index.md): Explore exposing and consuming quickstarts across all supported ADK languages.
- [**TypeScript Quickstart for ADK**](https://adk.dev/get-started/typescript/index.md): Review project setup, CLI commands, and local debugging for ADK TypeScript.
