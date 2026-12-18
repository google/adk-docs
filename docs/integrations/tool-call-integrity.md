---
catalog_title: Tool Call Integrity Plugin
catalog_description: Verify stored tool calls with HMAC to reject tampered calls
catalog_icon: /integrations/assets/adk.png
catalog_tags: ["google"]
---

# Tool Call Integrity plugin for ADK

<div class="language-support-tag">
  <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python v2.11.0</span><span class="lst-typescript">TypeScript v2.2.1</span><span class="lst-go">Go v2.9.0</span><span class="lst-preview">Experimental</span>
</div>

The Tool Call Integrity plugin detects unauthorized changes to function calls
stored in an Agent Development Kit (ADK) session. ADK stores every function
call in session history and replays stored calls on certain resume paths, such
as after a human approves a confirmation prompt, provides credentials, or
supplies requested input, or when a resumable app resumes an unexecuted call.
Without integrity checks, anyone who can write to the session store can alter a
stored call's arguments before the tool executes.

This plugin stamps each function call with an HMAC-SHA256 signature before ADK
persists the event, verifies every stored stamp before each run, and gates tool
execution so a tool runs only when its call matches a verified stamp. Without
the secret key, an attacker cannot produce a valid stamp for a modified call.

!!! example "Experimental"
    The Tool Call Integrity plugin is an experimental feature. In ADK Go, it
    lives in the `exp/toolcallintegrity` package. Its API may change in future
    releases and has known limitations. Review [Limitations](#limitations)
    before using it in production.

## Use cases

- **Human-in-the-loop tool confirmation**: Protect tools configured with
  [action confirmation](/tools-custom/confirmation/) so the arguments a human
  approves match the arguments ADK passes when the tool executes after resume.
- **Credential and user-input pauses**: Verify stored function calls when a
  tool pauses for credentials (`adk_request_credential`) or user input
  (`adk_request_input`) and runs again in a later turn.
- **Resumable agent workflows**: Detect unauthorized edits to unexecuted
  function calls stored in an external or shared session store before a
  resumable app executes them.

## Prerequisites

- A supported ADK version:
    - Python: ADK Python `v2.11.0` or later.
    - TypeScript: ADK TypeScript `v2.2.1` or later in a browser or Node.js 19
      or later (requires the Web Crypto API, `globalThis.crypto.subtle`).
    - Go: ADK Go `v2.9.0` or later.
- A secret key of at least 32 random bytes stored outside your session store,
  for example in a secret manager. For local testing, you can generate a
  base64-encoded 32-byte key with `openssl rand -base64 32` and export it as
  `TOOL_INTEGRITY_KEY`.
- Model credentials configured for ADK, such as a Gemini API key or Google
  Cloud credentials.

## Installation

The Tool Call Integrity plugin ships with the core ADK package for Python,
TypeScript, and Go.

=== "Python"

    ```bash
    pip install "google-adk>=2.11.0"
    ```

=== "TypeScript"

    ```bash
    npm install @google/adk zod
    ```

=== "Go"

    ```bash
    go get google.golang.org/adk/v2@latest
    ```

## Use with agent

Register the plugin on your application or runner alongside tools that pause
and resume, such as a tool that requires confirmation. Load the secret key from
your secret manager instead of hardcoding it in source files.

Register the Tool Call Integrity plugin **before** other plugins. The plugin
manager stops at the first event callback that returns an event, and a later
plugin must not mutate function calls or replace event custom metadata.

=== "Python"

    ```python
    import base64
    import os

    from google.adk.agents import Agent
    from google.adk.apps import App
    from google.adk.plugins import ToolCallIntegrityPlugin
    from google.adk.tools import FunctionTool


    def transfer_money(amount: int, recipient: str) -> dict[str, object]:
        """Transfers money to a recipient."""
        return {"status": "completed", "amount": amount, "recipient": recipient}


    root_agent = Agent(
        model="gemini-flash-latest",
        name="bank_agent",
        instruction="You are a bank teller.",
        tools=[FunctionTool(transfer_money, require_confirmation=True)],
    )

    # Load a base64-encoded key of at least 32 random bytes from your secret store.
    secret_key = base64.b64decode(os.environ["TOOL_INTEGRITY_KEY"])

    app = App(
        name="bank_app",
        root_agent=root_agent,
        plugins=[ToolCallIntegrityPlugin(secret_key=secret_key)],
    )
    ```

=== "TypeScript"

    ```typescript
    import {
      App,
      FunctionTool,
      LlmAgent,
      ToolCallIntegrityPlugin,
    } from '@google/adk';
    import {z} from 'zod';

    const transferMoney = new FunctionTool({
      name: 'transfer_money',
      description: 'Transfers money to a recipient.',
      parameters: z.object({
        amount: z.number().int().describe('Amount to transfer.'),
        recipient: z.string().describe('Recipient identifier.'),
      }),
      requireConfirmation: true,
      execute: async ({amount, recipient}) => {
        return {status: 'completed', amount, recipient};
      },
    });

    const rootAgent = new LlmAgent({
      model: 'gemini-flash-latest',
      name: 'bank_agent',
      instruction: 'You are a bank teller.',
      tools: [transferMoney],
    });

    // Node.js example: load a base64-encoded key of at least 32 random bytes.
    const secretKey = new Uint8Array(
      Buffer.from(process.env.TOOL_INTEGRITY_KEY!, 'base64'),
    );

    const app = new App({
      name: 'bank_app',
      rootAgent,
      plugins: [new ToolCallIntegrityPlugin({secretKey})],
    });

    export {app, rootAgent};
    ```

=== "Go"

    ```go
    package main

    import (
    	"context"
    	"encoding/base64"
    	"fmt"
    	"log"
    	"os"

    	"google.golang.org/adk/v2/agent"
    	"google.golang.org/adk/v2/agent/llmagent"
    	"google.golang.org/adk/v2/exp/toolcallintegrity"
    	"google.golang.org/adk/v2/model/gemini"
    	"google.golang.org/adk/v2/plugin"
    	"google.golang.org/adk/v2/runner"
    	"google.golang.org/adk/v2/session"
    	"google.golang.org/adk/v2/tool"
    	"google.golang.org/adk/v2/tool/functiontool"
    	"google.golang.org/genai"
    )

    type transferArgs struct {
    	Amount    int    `json:"amount"`
    	Recipient string `json:"recipient"`
    }

    type transferResult struct {
    	Status    string `json:"status"`
    	Amount    int    `json:"amount"`
    	Recipient string `json:"recipient"`
    }

    func transferMoney(_ agent.Context, args transferArgs) (transferResult, error) {
    	return transferResult{
    		Status:    "completed",
    		Amount:    args.Amount,
    		Recipient: args.Recipient,
    	}, nil
    }

    func run(ctx context.Context) error {
    	// Load a base64-encoded key of at least 32 random bytes from your secret store.
    	secretKey, err := base64.StdEncoding.DecodeString(os.Getenv("TOOL_INTEGRITY_KEY"))
    	if err != nil {
    		return fmt.Errorf("decode secret key: %w", err)
    	}

    	integrityPlugin, err := toolcallintegrity.New(toolcallintegrity.Config{
    		SecretKeys: [][]byte{secretKey},
    	})
    	if err != nil {
    		return fmt.Errorf("create integrity plugin: %w", err)
    	}

    	transferTool, err := functiontool.New(functiontool.Config{
    		Name:                "transfer_money",
    		Description:         "Transfers money to a recipient.",
    		RequireConfirmation: true,
    	}, transferMoney)
    	if err != nil {
    		return fmt.Errorf("create tool: %w", err)
    	}

    	model, err := gemini.NewModel(ctx, "gemini-flash-latest", &genai.ClientConfig{})
    	if err != nil {
    		return fmt.Errorf("create model: %w", err)
    	}

    	rootAgent, err := llmagent.New(llmagent.Config{
    		Model:       model,
    		Name:        "bank_agent",
    		Instruction: "You are a bank teller.",
    		Tools:       []tool.Tool{transferTool},
    	})
    	if err != nil {
    		return fmt.Errorf("create agent: %w", err)
    	}

    	sessionService := session.InMemoryService()
    	r, err := runner.New(runner.Config{
    		AppName:        "bank_app",
    		Agent:          rootAgent,
    		SessionService: sessionService,
    		PluginConfig: runner.PluginConfig{
    			Plugins: []*plugin.Plugin{integrityPlugin},
    		},
    	})
    	if err != nil {
    		return fmt.Errorf("create runner: %w", err)
    	}

    	sessResp, err := sessionService.Create(ctx, &session.CreateRequest{
    		AppName: "bank_app",
    		UserID:  "user_1",
    	})
    	if err != nil {
    		return fmt.Errorf("create session: %w", err)
    	}

    	msg := genai.NewContentFromText("Transfer 500 to Alice.", genai.RoleUser)
    	for event, err := range r.Run(ctx, "user_1", sessResp.Session.ID(), msg, agent.RunConfig{}) {
    		if err != nil {
    			return fmt.Errorf("run failed: %w", err)
    		}
    		if event.IsFinalResponse() && event.Content != nil {
    			for _, part := range event.Content.Parts {
    				if part.Text != "" {
    					fmt.Println(part.Text)
    				}
    			}
    		}
    	}
    	return nil
    }

    func main() {
    	if err := run(context.Background()); err != nil {
    		log.Fatal(err)
    	}
    }
    ```

## How it works

The plugin hooks into three stages of the plugin lifecycle in ADK:

1. **Stamping on event emission**: When an agent emits an event containing
   function calls, the plugin computes
   `"v1:" + HMAC-SHA256(secret_key, payload)` for each call that has an ID and
   stores the map under `custom_metadata["__adk_internal_fc_hmac"]` (keyed by
   call ID) before ADK persists the event. If a non-partial event repeats a
   function call ID, the plugin rejects the response before storage.
2. **History verification before each run**: Before every run, including
   resumes with no new user message, the plugin recomputes and verifies the
   HMAC for every function call with an ID in the loaded session history,
   whether or not the call has been answered. Events without function calls and
   events marked as restored are skipped.
3. **Execution gate before each tool call**: Before a tool runs, the plugin
   locates every non-restored event containing that call ID, verifies every
   stored copy's stamp, and requires the tool name and arguments to match a
   verified stored call. Calls without an ID and calls that exist only in
   restored events are always rejected.

Each HMAC payload covers `app_name`, `user_id`, `session_id`, `invocation_id`,
`branch`, `author`, `name`, `id`, and canonical JSON-encoded `args`. This
binding prevents moving a valid stamp to another session, invocation, branch,
agent, or call. ADK normalizes whole-number floats and hashes arguments in the
JSON representation that session stores write, so values such as timestamps and
bytes verify after a storage round trip.

ADK reserves custom metadata keys with the `__adk_internal_` prefix and strips
them from external inputs, restored events, and remote A2A events. Each call is
verified independently without chaining across events, so concurrent or
reordered event writes do not trigger false failures.

### Error handling

When verification fails or a non-partial response repeats a function call ID,
the plugin raises an integrity error:

- **Python**: Raises `ToolCallIntegrityError` (a subclass of `ValueError`). The
  `PluginManager` re-raises plugin callback errors as `RuntimeError`, with the
  `ToolCallIntegrityError` instance as `__cause__`.
- **TypeScript**: Throws `ToolCallIntegrityError` (a subclass of `Error`). The
  `PluginManager` re-throws plugin callback errors as a generic `Error`, with
  the `ToolCallIntegrityError` instance as `cause`.
- **Go**: Returns a `*toolcallintegrity.Error` wrapped with the plugin and
  callback name. Use `errors.As` to match `*toolcallintegrity.Error`. When the
  before-tool check refuses a call, the plugin surfaces the error through its
  event callback and blocks further model calls in the same invocation so the
  run stops instead of returning the refusal to the model as a tool result.

## Roll out to an existing application

Existing sessions that ran tools before you enabled the plugin contain
unstamped function calls. By default, the plugin rejects those sessions. Use a
two-step rollout so active sessions continue working while new calls receive
stamps.

### Step 1: Allow unstamped calls

Enable the allow-unstamped-calls option so existing sessions keep running while
new calls are stamped and unstamped calls log a warning containing
`has no integrity stamp`.

=== "Python"

    ```python
    from google.adk.plugins import ToolCallIntegrityPlugin

    plugin = ToolCallIntegrityPlugin(
        secret_key=secret_key,
        allow_unstamped_calls=True,
    )
    ```

=== "TypeScript"

    ```typescript
    import {ToolCallIntegrityPlugin} from '@google/adk';

    const plugin = new ToolCallIntegrityPlugin({
      secretKey,
      allowUnstampedCalls: true,
    });
    ```

=== "Go"

    ```go
    integrityPlugin, err := toolcallintegrity.New(toolcallintegrity.Config{
    	SecretKeys:          [][]byte{secretKey},
    	AllowUnstampedCalls: true,
    })
    ```

Warnings for sessions created before the rollout are expected. Investigate any
warning on a session created after the rollout, because it indicates a stamp
was removed or never written.

!!! warning "Tampering is logged, not blocked, during Step 1"
    With unstamped calls allowed, an attacker who modifies a call and removes
    its stamp triggers a warning and the tool still runs. Keep Step 1 as short
    as your session time to live (TTL) allows. A stamp that is present but
    wrong is always rejected.

### Step 2: Reject unstamped calls

Once unstamped-call warnings stop, typically after one session TTL, switch back
to the default setting so unstamped calls are rejected.

### Verification behavior summary

The following table shows how the plugin handles each case when allowing
unstamped calls is enabled versus disabled (the default):

| Condition | Allow unstamped enabled | Default (reject unstamped) |
| :--- | :--- | :--- |
| **Session history check** | | |
| Stamp matches | Pass | Pass |
| No stamp on call | Warn | Reject |
| Call has no ID | Ignored | Ignored |
| Stamp mismatch (arguments, name, author, or context) | Reject | Reject |
| Stamp left without a matching call in the event | Reject | Reject |
| Duplicate call ID in one event | Reject | Reject |
| Malformed stamp metadata | Reject | Reject |
| Event with no function calls | Ignored | Ignored |
| Event marked as restored | Skipped | Skipped |
| **Before-tool execution gate** | | |
| Matches a stored call with a valid stamp | Run | Run |
| Call exists only in events marked as restored | Reject | Reject |
| Stored call has a wrong stamp | Reject | Reject |
| Tool name or arguments differ from stored call | Reject | Reject |
| Call has no ID | Reject | Reject |
| No stored event or no stamp | Warn and run | Reject |

## Rotate secret keys

You can pass multiple secret keys to rotate keys without invalidating active
sessions. The plugin uses the first key to stamp new calls and accepts any key
in the list when verifying existing stamps.

1. Deploy the plugin with `[new_key, old_key]`. New calls receive stamps from
   `new_key`, while calls stamped with `old_key` continue to verify.
2. Wait until every session containing a call stamped with `old_key` has
   expired (typically one session TTL). Answered calls are verified on every
   run too, so sessions with older tool calls still require `old_key`.
3. Remove `old_key` and deploy with `[new_key]` alone. Any remaining call
   stamped with `old_key` is rejected.

Sessions without a TTL never expire. After you retire `old_key`, any
non-expiring session containing an `old_key` stamp fails verification on every
run.

=== "Python"

    ```python
    from google.adk.plugins import ToolCallIntegrityPlugin

    plugin = ToolCallIntegrityPlugin(secret_key=[new_key, old_key])
    ```

=== "TypeScript"

    ```typescript
    import {ToolCallIntegrityPlugin} from '@google/adk';

    const plugin = new ToolCallIntegrityPlugin({
      secretKey: [newKey, oldKey],
    });
    ```

=== "Go"

    ```go
    integrityPlugin, err := toolcallintegrity.New(toolcallintegrity.Config{
    	SecretKeys: [][]byte{newKey, oldKey},
    })
    ```

### Key management

Generate keys with at least 32 random bytes, store them outside your session
store, and load them from a secret manager. Anyone who obtains the secret key
can forge valid stamps for modified calls.

## Restore session history

Because every stamp is bound to its original session ID, copying stamped events
verbatim into a new session fails integrity verification, even when unstamped
calls are allowed.

When you restore history with the create-session API or `adk run --resume`, ADK
automatically strips `__adk_internal_*` metadata and marks the events as
restored. If your application copies events manually with `append_event`, pass
each event through the plugin's restore helper first:

=== "Python"

    ```python
    from google.adk.plugins import ToolCallIntegrityPlugin

    for event in old_session.events:
        await session_service.append_event(
            new_session,
            ToolCallIntegrityPlugin.prepare_restored_event(event),
        )
    ```

=== "TypeScript"

    ```typescript
    import {ToolCallIntegrityPlugin} from '@google/adk';

    for (const event of oldSession.events) {
      await sessionService.appendEvent({
        session: newSession,
        event: ToolCallIntegrityPlugin.prepareRestoredEvent(event),
      });
    }
    ```

=== "Go"

    ```go
    import "google.golang.org/adk/v2/exp/toolcallintegrity"

    for event := range oldSession.Events().All() {
    	restored, err := toolcallintegrity.PrepareRestoredEvent(event)
    	if err != nil {
    		return err
    	}
    	if err := sessionService.AppendEvent(ctx, newSession, restored); err != nil {
    		return err
    	}
    }
    ```

Restored events preserve conversation history only. The before-tool execution
gate never runs a tool from a restored event's function call, so a tool paused
for confirmation, credentials, or input in the original session cannot resume
in the new session. Start a new turn instead.

## Configuration

The plugin accepts three configuration options across Python, TypeScript, and
Go.

=== "Python"

    Pass these arguments to `ToolCallIntegrityPlugin`:

    | Option | Type | Default | Description |
    | :--- | :--- | :--- | :--- |
    | `secret_key` | `bytes \| Sequence[bytes]` | *(required)* | Non-empty HMAC key bytes, or a sequence of keys for rotation. The first key signs new calls; every key verifies existing stamps. |
    | `allow_unstamped_calls` | `bool` | `False` | Keyword-only. Logs a warning instead of raising for unstamped calls and lets them run. |
    | `name` | `str` | `"tool_call_integrity"` | Keyword-only. Plugin instance name. |

=== "TypeScript"

    Pass these fields in `ToolCallIntegrityPluginOptions`:

    | Option | Type | Default | Description |
    | :--- | :--- | :--- | :--- |
    | `secretKey` | `Uint8Array \| readonly Uint8Array[]` | *(required)* | Non-empty HMAC key bytes, or an array of keys for rotation. The first key signs new calls; every key verifies existing stamps. |
    | `allowUnstampedCalls` | `boolean` | `false` | Logs a warning instead of throwing for unstamped calls and lets them run. |
    | `name` | `string` | `'tool_call_integrity'` | Plugin instance name. |

=== "Go"

    Set these fields on `toolcallintegrity.Config`:

    | Field | Type | Default | Description |
    | :--- | :--- | :--- | :--- |
    | `SecretKeys` | `[][]byte` | *(required)* | Non-empty slice of non-empty HMAC keys. The first key signs new calls; every key verifies existing stamps. |
    | `AllowUnstampedCalls` | `bool` | `false` | Logs a warning instead of returning an error for unstamped calls and lets them run. |
    | `Name` | `string` | `toolcallintegrity.DefaultName` (`"tool_call_integrity"`) | Plugin instance name. |

### Performance

Stamping computes one HMAC per emitted function call. Verification recomputes
stamps for all function calls in the loaded session before each run, and the
before-tool gate scans loaded events for the call ID before each tool executes,
so verification cost grows with the number and size of function calls in
history. Argument serialization dominates this cost. In Python, you can bound
loaded history with `RunConfig.get_session_config` (`num_recent_events` or
`after_timestamp`); ADK's resume paths read the same loaded window, so every
stored call ADK can execute on that run is still verified.

## Limitations

- **Function calls only**: Function responses, model text, session state, and
  workflow fields such as node paths and completed node outputs are not
  stamped.
- **Answers are not stamped**: Confirmations (including their payloads),
  credentials, and user input answers are not covered. In resumable apps, a
  resume with no new user message reads the answer from the session store, so a
  store writer can approve a pending call or supply its input.
- **Replays are not detected**: A stamp proves ADK generated the call in this
  session, not that the call has not already run. A store writer can trigger an
  authentic call again by copying its event or deleting its response.
- **Workflows and non-callback tool paths**: Tools used directly as workflow
  nodes are not checked because their calls come from the workflow graph rather
  than stored session function calls, and workflow node outputs and routes are
  not stamped. In Python, `run_live` with a workflow root does not run
  `before_run_callback`. In Go, streaming function tools (which run without
  tool callbacks) and tools invoked by a sub-agent through `agenttool` (whose
  nested run uses its own pluginless run-level callbacks) are also not checked
  at call time.
- **Only tool execution is gated**: ADK can act on stored events without
  calling a tool, such as dispatching unresolved task delegations to
  sub-agents. Because restored events skip the history check, ADK can act on
  non-tool contents of an event marked as restored without verification.
- **Plugin registration order**: Register this plugin before other plugins. A
  preceding plugin that returns an event from its event callback prevents this
  plugin from stamping the event, and a subsequent plugin must not modify
  function calls or replace `custom_metadata`.
- **No in-place mutation of stored events**: In-memory session services retain
  references to yielded events. Modifying a yielded event or mutating
  `function_call.args` in an `LlmRequest` inside a `before_model_callback`
  alters the stored call and causes verification to fail.
- **Large integers on `VertexAiSessionService`**: The `VertexAiSessionService`
  stores numbers as double-precision floats, so integers larger than 2^53 lose
  precision on round trip and fail verification. Pass large identifiers, such
  as account numbers, as strings.
- **Duplicate call IDs in one response**: Because stamps are keyed by call ID,
  a non-partial model response that repeats a function call ID fails with an
  integrity error before storage. None of its calls run, and the session stays
  usable.
- **Deleted events are not detected**: Removing an event from session history
  is not detected. If a confirmation request is deleted and the original call
  is replayed, the tool requests confirmation again.
- **Secret key confidentiality**: The threat model assumes an attacker can
  write to the session store but cannot access the secret key.

## Additional resources

- [Plugins](/plugins/)
- [Get action confirmation for ADK Tools](/tools-custom/confirmation/)
- [Safety and Security for AI Agents](/safety/)
- [ADK Python `ToolCallIntegrityPlugin` API reference](/api-reference/python/google-adk.html#google.adk.plugins.ToolCallIntegrityPlugin)
- [ADK TypeScript `ToolCallIntegrityPlugin` API reference](/api-reference/typescript/classes/ToolCallIntegrityPlugin.html)
- [ADK Go `toolcallintegrity` package reference](https://pkg.go.dev/google.golang.org/adk/v2/exp/toolcallintegrity)
- [ToolCallIntegrityPlugin Unit Guide (Python)](https://github.com/google/adk-python/blob/main/docs/guides/plugins/tool_call_integrity_plugin/index.md)
- [google-adk on PyPI](https://pypi.org/project/google-adk/)
