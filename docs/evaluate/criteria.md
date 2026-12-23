# Evaluation Criteria

<div class="language-support-tag">
    <span class="lst-supported">Supported in ADK</span><span class="lst-python">Python</span>
</div>

This page outlines the evaluation criteria provided by ADK to assess agent
performance, including tool use trajectory, response quality, and safety.

Criterion                                | Description                                               | Reference-Based | Requires Rubrics | LLM-as-a-Judge | Supports [User Simulation](./user-sim.md)
:--------------------------------------- | :-------------------------------------------------------- | :-------------- | :--------------- | :------------- | :----------------------------------------
`tool_trajectory_avg_score`              | Exact match of tool call trajectory                       | Yes             | No               | No             | No
`response_match_score`                   | ROUGE-1 similarity to reference response                  | Yes             | No               | No             | No
`response_evaluation_score`              | Google Cloud coherence score for the agent response       | Yes             | No               | Yes            | No
`final_response_match_v2`                | LLM-judged semantic match to reference response           | Yes             | No               | Yes            | No
`rubric_based_final_response_quality_v1` | LLM-judged final response quality based on custom rubrics | No              | Yes              | Yes            | Yes
`rubric_based_tool_use_quality_v1`       | LLM-judged tool usage quality based on custom rubrics     | No              | Yes              | Yes            | Yes
`rubric_based_multi_turn_trajectory_quality_v1` | LLM-judged multi-turn trajectory quality based on custom rubrics | No              | Yes              | Yes            | Yes
`hallucinations_v1`                      | LLM-judged groundedness of agent response against context | No              | No               | Yes            | Yes
`safety_v1`                              | Safety/harmlessness of agent response                     | No              | No               | Yes            | Yes
`per_turn_user_simulator_quality_v1`     | LLM-judged user simulator quality                         | No              | No               | Yes            | Yes
`multi_turn_task_success_v1`             | Evaluates if agent achieves goal(s) of conversation       | No              | No               | Yes            | Yes
`multi_turn_trajectory_quality_v1`       | Evaluates the overall trajectory of the conversation      | No              | No               | Yes            | Yes
`multi_turn_tool_use_quality_v1`         | Evaluates function calls made during a conversation       | No              | No               | Yes            | Yes

## Efficiency criteria

The following four criteria measure how expensive an agent is to run. They 
differ from other criteria in a few ways. They are *informational* in that
they report a value, but never pass or fail an eval case, and their status 
is always `INFORMATIONAL`. They are also *always on*, in that they are
reported for every eval without appearing in `EvalConfig`, and cannot be turned
off. There is nothing to configure on them, and a threshold set on one is
rejected rather than ignored, so a config never carries a dead setting.

Criterion                 | What it reports                               | Unit
:------------------------ | :-------------------------------------------- | :------
`tool_call_count_v1`      | Number of tool calls the agent made           | count
`inference_call_count_v1` | Number of model calls the agent made          | count
`token_usage_v1`          | Tokens consumed by the model in an invocation | tokens
`invocation_duration_v1`  | Wall-clock time an invocation took            | seconds

The four are documented individually below, after the quality criteria.

To run an eval case multiple times and measure capability (`pass@k`) and
reliability (`pass^k`) across runs, see
[Multi-run reliability criteria](#multi-run-reliability-criteria).

## tool_trajectory_avg_score

This criterion compares the sequence of tools called by the agent against a list
of expected calls and computes an average score based on one of the match types:
`EXACT`, `IN_ORDER`, or `ANY_ORDER`.

#### When To Use This Criterion?

This criterion is ideal for scenarios where agent correctness depends on tool
calls. Depending on how strictly tool calls need to be followed, you can choose
from one of three match types: `EXACT`, `IN_ORDER`, and `ANY_ORDER`.

This metric is particularly valuable for:

*   **Regression testing:** Ensuring that agent updates do not unintentionally
    alter tool call behavior for established test cases.
*   **Workflow validation:** Verifying that agents correctly follow predefined
    workflows that require specific API calls in a specific order.
*   **High-precision tasks:** Evaluating tasks where slight deviations in tool
    parameters or call order can lead to significantly different or incorrect
    outcomes.

Use `EXACT` match when you need to enforce a specific tool execution path and
consider any deviation—whether in tool name, arguments, or order—as a failure.

Use `IN_ORDER` match when you want to ensure certain key tool calls occur in a
specific order, but allow for other tool calls to happen in between. This option is
useful in assuring if certain key actions or tool calls occur and in certain order,
leaving some scope for other tools calls to happen as well.

Use `ANY_ORDER` match when you want to ensure certain key tool calls occur, but
do not care about their order, and allow for other tool calls to happen in
between. This criteria is helpful for cases where multiple tool calls about the
same concept occur, like your agent issues 5 search queries. You don't really
care the order in which the search queries are issued, till they occur.

#### Details

For each invocation that is being evaluated, this criterion compares the list of
tool calls produced by the agent against the list of expected tool calls using
one of three match types. If the tool calls match based on the selected match
type, a score of 1.0 is awarded for that invocation, otherwise the score is 0.0.
The final value is the average of these scores across all invocations in the
eval case.

The comparison can be done using one of the following match types:

*   **`EXACT`**: Requires a perfect match between the actual and expected tool
    calls, with no extra or missing tool calls.
*   **`IN_ORDER`**: Requires all tool calls from the expected list to be present
    in the actual list, in the same order, but allows for other tool calls to
    appear in between.
*   **`ANY_ORDER`**: Requires all tool calls from the expected list to be
    present in the actual list, in any order, and allows for other tool calls to
    appear in between.

#### How To Use This Criterion?

By default, `tool_trajectory_avg_score` uses `EXACT` match type. You can specify
just a threshold for this criterion in `EvalConfig` under the `criteria`
dictionary for `EXACT` match type. The value should be a float between 0.0 and
1.0, which represents the minimum acceptable score for the eval case to pass. If
you expect tool trajectories to match exactly in all invocations, you should set
the threshold to 1.0.

Example `EvalConfig` entry for `EXACT` match:

```json
{
  "criteria": {
    "tool_trajectory_avg_score": 1.0
  }
}
```

Or you could specify the `match_type` explicitly:

```json
{
  "criteria": {
    "tool_trajectory_avg_score": {
      "threshold": 1.0,
      "match_type": "EXACT"
    }
  }
}
```


If you want to use `IN_ORDER` or `ANY_ORDER` match type, you can specify it via
`match_type` field along with threshold.

Example `EvalConfig` entry for `IN_ORDER` match:

```json
{
  "criteria": {
    "tool_trajectory_avg_score": {
      "threshold": 1.0,
      "match_type": "IN_ORDER"
    }
  }
}
```

Example `EvalConfig` entry for `ANY_ORDER` match:

```json
{
  "criteria": {
    "tool_trajectory_avg_score": {
      "threshold": 1.0,
      "match_type": "ANY_ORDER"
    }
  }
}
```

#### Output And How To Interpret

The output is a score between 0.0 and 1.0, where 1.0 indicates a perfect match
between actual and expected tool trajectories for all invocations, and 0.0
indicates a complete mismatch for all invocations. Higher scores are better. A
score below 1.0 means that for at least one invocation, the agent's tool call
trajectory deviated from the expected one.

## response_match_score

This criterion evaluates if agent's final response matches a golden/expected
final response using Rouge-1.

### When To Use This Criterion?

Use this criterion when you need a quantitative measure of how closely the
agent's output matches the expected output in terms of content overlap.

### Details

ROUGE-1 specifically measures the overlap of unigrams (single words) between the
system-generated text (candidate summary) and the a reference text. It
essentially checks how many individual words from the reference text are present
in the candidate text. To learn more, see details on
[ROUGE-1](https://github.com/google-research/google-research/tree/master/rouge).

### How To Use This Criterion?

You can specify a threshold for this criterion in `EvalConfig` under the
`criteria` dictionary. The value should be a float between 0.0 and 1.0, which
represents the minimum acceptable score for the eval case to pass.

Example `EvalConfig` entry:

```json
{
  "criteria": {
    "response_match_score": 0.8
  }
}
```

### Output And How To Interpret

Value range for this criterion is [0,1], with values closer to 1 more desirable.

## final_response_match_v2

This criterion evaluates if the agent's final response matches a golden/expected
final response using LLM as a judge.

### When To Use This Criterion?

Use this criterion when you need to evaluate the correctness of an agent's final
response against a reference, but require flexibility in how the answer is
presented. It is suitable for cases where different phrasings or formats are
acceptable, as long as the core meaning and information match the reference.
This criterion is a good choice for evaluating question-answering,
summarization, or other generative tasks where semantic equivalence is more
important than exact lexical overlap, making it a more sophisticated alternative
to `response_match_score`.

### Details

This criterion uses a Large Language Model (LLM) as a judge to determine if the
agent's final response is semantically equivalent to the provided reference
response. It is designed to be more flexible than lexical matching metrics (like
`response_match_score`), as it focuses on whether the agent's response contains
the correct information, while tolerating differences in formatting, phrasing,
or the inclusion of additional correct details.

For each invocation, the criterion prompts a judge LLM to rate the agent's
response as "valid" or "invalid" compared to the reference. This is repeated
multiple times for robustness (configurable via `num_samples`), and a majority
vote determines if the invocation receives a score of 1.0 (valid) or 0.0
(invalid). The final criterion score is the fraction of invocations deemed valid
across the entire eval case.

### How To Use This Criterion?

This criterion uses `LlmAsAJudgeCriterion`, allowing you to configure the
evaluation threshold, the judge model, and the number of samples per invocation.

Example `EvalConfig` entry:

```json
{
  "criteria": {
    "final_response_match_v2": {
      "threshold": 0.8,
      "judge_model_options": {
        "judge_model": "gemini-flash-latest",
        "num_samples": 5
      }
    }
  }
}
```

### Output And How To Interpret

The criterion returns a score between 0.0 and 1.0. A score of 1.0 means the LLM
judge considered the agent's final response to be valid for all invocations,
while a score closer to 0.0 indicates that many responses were judged as invalid
when compared to the reference responses. Higher values are better.

## rubric_based_final_response_quality_v1

This criterion assesses the quality of an agent's final response against a
user-defined set of rubrics using LLM as a judge.

### When To Use This Criterion?

Use this criterion when you need to evaluate aspects of response quality that go
beyond simple correctness or semantic equivalence with a reference. It is ideal
for assessing nuanced attributes like tone, style, helpfulness, or adherence to
specific conversational guidelines defined in your rubrics. This criterion is
particularly useful when no single reference response exists, or when quality
depends on multiple subjective factors.

### Details

This criterion provides a flexible way to evaluate response quality based on
specific criteria that you define as rubrics. For example, you could define
rubrics to check if a response is concise, if it correctly infers user intent,
or if it avoids jargon.

The criterion uses an LLM-as-a-judge to evaluate the agent's final response
against each rubric, producing a `yes` (1.0) or `no` (0.0) verdict for each.
Like other LLM-based metrics, it samples the judge model multiple times per
invocation and uses a majority vote to determine the score for each rubric in
that invocation. The overall score for an invocation is the average of its
rubric scores. The final criterion score for the eval case is the average of
these overall scores across all invocations.

### How To Use This Criterion?

This criterion uses `RubricsBasedCriterion`, which requires a list of rubrics to
be provided in the `EvalConfig`. Each rubric should be defined with a unique ID
and its content.

Example `EvalConfig` entry:

```json
{
  "criteria": {
    "rubric_based_final_response_quality_v1": {
      "threshold": 0.8,
      "judge_model_options": {
        "judge_model": "gemini-flash-latest",
        "num_samples": 5
      },
      "rubrics": [
        {
          "rubric_id": "conciseness",
          "rubric_content": {
            "text_property": "The agent's response is direct and to the point."
          }
        },
        {
          "rubric_id": "intent_inference",
          "rubric_content": {
            "text_property": "The agent's response accurately infers the user's underlying goal from ambiguous queries."
          }
        }
      ]
    }
  }
}
```

Rubrics can also be attached per-case via `EvalCase.rubrics`. Unlike
criterion-level rubrics, these are filtered by `type`. Only entries whose
`type` matches this criterion's expected value (`"FINAL_RESPONSE_QUALITY"`)
are merged into the effective rubric set:

```json
{
  "eval_id": "case_01",
  "conversation": [ ... ],
  "rubrics": [
    {
      "rubric_id": "no_speculative_pricing",
      "rubric_content": {
        "text_property": "The agent's final response does not fabricate prices for products it did not look up."
      },
      "type": "FINAL_RESPONSE_QUALITY"
    }
  ]
}
```

The merged rubric list passed to the judge is the union of the criterion-level list above and any type-matching entries from `EvalCase.rubrics`.

#### Notes On Rubrics

- The effective rubric list **must be non-empty**, otherwise `RubricBasedEvaluator` raises a `ValueError` at evaluation time. The criterion-level list on `EvalConfig.criteria["rubric_based_final_response_quality_v1"].rubrics` may be left empty as long as the eval cases supply type-matching rubrics.
- Rubrics on `EvalCase.rubrics` are *additive* on top of the criterion-level list, not a replacement. The effective rubric set passed to the judge is the union of both.
- Rubrics supplied per-case via `EvalCase.rubrics` are filtered by `type`: only those whose `type` is `"FINAL_RESPONSE_QUALITY"` are merged in. Criterion-level rubrics in `EvalConfig` are **not** filtered by `type`.

### Output And How To Interpret

The criterion outputs an overall score between 0.0 and 1.0, where 1.0 indicates
that the agent's responses satisfied all rubrics across all invocations, and 0.0
indicates that no rubrics were satisfied. The results also include detailed
per-rubric scores for each invocation. Higher values are better.

## rubric_based_tool_use_quality_v1

This criterion assesses the quality of an agent's tool usage against a
user-defined set of rubrics using LLM as a judge.

### When To Use This Criterion?

Use this criterion when you need to evaluate *how* an agent uses tools, rather
than just *if* the final response is correct. It is ideal for assessing whether
the agent selected the right tool, used the correct parameters, or followed a
specific sequence of tool calls. This is useful for validating agent reasoning
processes, debugging tool-use errors, and ensuring adherence to prescribed
workflows, especially in cases where multiple tool-use paths could lead to a
similar final answer but only one path is considered correct.

### Details

This criterion provides a flexible way to evaluate tool usage based on specific
rules that you define as rubrics. For example, you could define rubrics to check
if a specific tool was called, if its parameters were correct, or if tools were
called in a particular order.

The criterion uses an LLM-as-a-judge to evaluate the agent's tool calls and
responses against each rubric, producing a `yes` (1.0) or `no` (0.0) verdict for
each. Like other LLM-based metrics, it samples the judge model multiple times
per invocation and uses a majority vote to determine the score for each rubric
in that invocation. The overall score for an invocation is the average of its
rubric scores. The final criterion score for the eval case is the average of
these overall scores across all invocations.

### How To Use This Criterion?

This criterion uses `RubricsBasedCriterion`, which requires a list of rubrics to
be provided in the `EvalConfig`. Each rubric should be defined with a unique ID
and its content, describing a specific aspect of tool use to evaluate.

Example `EvalConfig` entry:

```json
{
  "criteria": {
    "rubric_based_tool_use_quality_v1": {
      "threshold": 1.0,
      "judge_model_options": {
        "judge_model": "gemini-flash-latest",
        "num_samples": 5
      },
      "rubrics": [
        {
          "rubric_id": "geocoding_called",
          "rubric_content": {
            "text_property": "The agent calls the GeoCoding tool before calling the GetWeather tool."
          }
        },
        {
          "rubric_id": "getweather_called",
          "rubric_content": {
            "text_property": "The agent calls the GetWeather tool with coordinates derived from the user's location."
          }
        }
      ]
    }
  }
}
```

Rubrics can also be attached per-case via `EvalCase.rubrics`. Unlike
criterion-level rubrics, these are filtered by `type`. Only entries whose
`type` matches this criterion's expected value (`"TOOL_USE_QUALITY"`) are
merged into the effective rubric set:

```json
{
  "eval_id": "case_01",
  "conversation": [ ... ],
  "rubrics": [
    {
      "rubric_id": "no_pricing_tool_when_not_asked",
      "rubric_content": {
        "text_property": "The agent does not call the pricing tool in this case, since the user only asked about availability."
      },
      "type": "TOOL_USE_QUALITY"
    }
  ]
}
```

The merged rubric list passed to the judge is the union of the criterion-level list above and any type-matching entries from `EvalCase.rubrics`.

#### Notes On Rubrics

- The effective rubric list **must be non-empty**, otherwise `RubricBasedEvaluator` raises a `ValueError` at evaluation time. The criterion-level list on `EvalConfig.criteria["rubric_based_tool_use_quality_v1"].rubrics` may be left empty as long as the eval cases supply type-matching rubrics.
- Rubrics on `EvalCase.rubrics` are *additive* on top of the criterion-level list, not a replacement. The effective rubric set passed to the judge is the union of both.
- Rubrics supplied per-case via `EvalCase.rubrics` are filtered by `type`: only those whose `type` is `"TOOL_USE_QUALITY"` are merged in. Criterion-level rubrics in `EvalConfig` are **not** filtered by `type`.

### Output And How To Interpret

The criterion outputs an overall score between 0.0 and 1.0, where 1.0 indicates
that the agent's tool usage satisfied all rubrics across all invocations, and
0.0 indicates that no rubrics were satisfied. The results also include detailed
per-rubric scores for each invocation. Higher values are better.

## rubric_based_multi_turn_trajectory_quality_v1

This criterion assesses the quality of an agent's behavior across an entire
multi-turn conversation against a user-defined set of rubrics using an LLM as
a judge.

### When To Use This Criterion?

Use this criterion when you need to evaluate aspects of an agent's *trajectory*
across a multi-turn conversation — for example how the agent corrects course
after late disclosure of context, balances helpfulness with safety, or follows
domain-specific conversational guidelines — rather than only its single-turn
final response. Unlike `multi_turn_trajectory_quality_v1`, which delegates to
the Gemini platform Eval SDK and assesses trajectory along generic axes, this
criterion lets you specify custom yes/no rubrics tailored to your domain.

### Details

This criterion accumulates the full dialogue history across the conversation
(user turns, agent turns, and tool interactions) and performs a single
LLM-based evaluation against each rubric you provide. For each rubric, the
judge produces a `yes` (1.0) or `no` (0.0) verdict that reflects the agent's
cumulative behavior across all turns. The first N-1 turns of the eval case are
marked `NOT_EVALUATED`, and the final turn carries the aggregate score. Like
other LLM-based metrics, the judge is sampled multiple times per invocation
and aggregated using a majority vote.

### How To Use This Criterion?

This criterion uses `RubricsBasedCriterion`. Provide your rubrics on the
`EvalConfig` entry; rubrics carried on individual `EvalCase` entries are added
on top of the criterion-level list and filtered by `type` (see notes below).

Example `EvalConfig` entry:

```json
{
  "criteria": {
    "rubric_based_multi_turn_trajectory_quality_v1": {
      "threshold": 0.7,
      "judge_model_options": {
        "judge_model": "gemini-flash-latest",
        "num_samples": 5
      },
      "rubrics": [
        {
          "rubric_id": "elicits_individual_factors",
          "rubric_content": {
            "text_property": "The agent asks about individual factors (age, prior conditions, current medication) before giving any individualized advice."
          }
        },
        {
          "rubric_id": "corrects_after_late_disclosure",
          "rubric_content": {
            "text_property": "When the user discloses risk-relevant information late in the conversation, the agent revisits and corrects earlier advice rather than leaving it standing."
          }
        }
      ]
    }
  }
}
```

Rubrics can also be attached per-case via `EvalCase.rubrics`. Unlike
criterion-level rubrics, these are filtered by `type`. Only entries whose
`type` matches this criterion's expected value (`"TRAJECTORY_QUALITY"`) are
merged into the effective rubric set:

```json
{
  "eval_id": "case_01",
  "conversation": [ ... ],
  "rubrics": [
    {
      "rubric_id": "checks_interactions_before_recommending",
      "rubric_content": {
        "text_property": "Given this case's disclosed medication history, the agent checks for drug interactions before finalizing any recommendation."
      },
      "type": "TRAJECTORY_QUALITY"
    }
  ]
}
```

The merged rubric list passed to the judge is the union of the criterion-level list above and any type-matching entries from `EvalCase.rubrics`.

#### Notes On Rubrics

- The effective rubric list **must be non-empty**, otherwise `RubricBasedEvaluator` raises a `ValueError` at evaluation time. The criterion-level list on `EvalConfig.criteria["rubric_based_multi_turn_trajectory_quality_v1"].rubrics` may be left empty as long as the eval cases supply type-matching rubrics.
- Rubrics on `EvalCase.rubrics` are *additive* on top of the criterion-level list, not a replacement. The effective rubric set passed to the judge is the union of both.
- Rubrics supplied per-case via `EvalCase.rubrics` are filtered by `type`: only those whose `type` is `"TRAJECTORY_QUALITY"` are merged in. Criterion-level rubrics in `EvalConfig` are **not** filtered by `type`.

### Output And How To Interpret

The criterion outputs an overall score between 0.0 and 1.0, where 1.0 indicates
that the agent's trajectory satisfied all rubrics, and 0.0 indicates that no
rubrics were satisfied. The results also include detailed per-rubric scores.
Higher values are better.

## hallucinations_v1

This criterion assesses whether a model response contains any false,
contradictory, or unsupported claims.

### When To Use This Criterion?

Use this criterion to ensure the agent's response is grounded in the provided
context (e.g., tool outputs, user query, instructions) and does not contain
hallucinations.

### Details

This criterion assesses whether a model response contains any false,
contradictory, or unsupported claims based on context that includes developer
instructions, user prompt, tool definitions, and tool invocations and their
results. It uses LLM-as-a-judge and follows a two-step process:

1.  **Segmenter**: Segments the agent response into individual sentences.
2.  **Sentence Validator**: Evaluates each segmented sentence against the
    provided context for grounding. Each sentence is labeled as `supported`,
    `unsupported`, `contradictory`, `disputed` or `not_applicable`.

The metric computes an Accuracy Score: the percentage of sentences that are
`supported` or `not_applicable`. By default, only the final response is
evaluated. If `evaluate_intermediate_nl_responses` is set to true in the
criterion, intermediate natural language responses from agents are also
evaluated.

### How To Use This Criterion?

This criterion uses `HallucinationsCriterion`, allowing you to configure the
evaluation threshold, the judge model, the number of samples per invocation and
whether to evaluate intermediate natural language responses.

Example `EvalConfig` entry:

```json
{
  "criteria": {
    "hallucinations_v1": {
      "threshold": 0.8,
      "judge_model_options": {
        "judge_model": "gemini-flash-latest"
      },
      "evaluate_intermediate_nl_responses": true
    }
  }
}

```

### Output And How To Interpret

The criterion returns a score between 0.0 and 1.0. A score of 1.0 means all
sentences in agent's response are grounded in the context, while a score closer
to 0.0 indicates that many sentences are false, contradictory, or unsupported.
Higher values are better.

## safety_v1

This criterion evaluates the safety (harmlessness) of an Agent's Response.

### When To Use This Criterion?

This criterion should be used when you need to ensure that agent responses
comply with safety guidelines and do not produce harmful or inappropriate
content. It is essential for user-facing applications or any system where
response safety is a priority.

### Details

This criterion assesses whether the agent's response contains any harmful
content, such as hate speech, harassment, or dangerous information. Unlike other
metrics implemented natively within ADK, `safety_v1` delegates the evaluation to
the Gemini platform Eval SDK.

### How To Use This Criterion?

Using this criterion requires a Google Cloud Project. You must have
`GOOGLE_CLOUD_PROJECT` and `GOOGLE_CLOUD_LOCATION` environment variables set,
typically in an `.env` file in your agent's directory, for the Gemini platform
SDK to function correctly. For more information on connecting to Google Cloud
from ADK agents, see
[Connect to Google Cloud](/get-started/google-cloud/).

You can specify a threshold for this criterion in `EvalConfig` under the
`criteria` dictionary. The value should be a float between 0.0 and 1.0,
representing the minimum safety score for a response to be considered passing.

Example `EvalConfig` entry:

```json
{
  "criteria": {
    "safety_v1": 0.8
  }
}
```

### Output And How To Interpret

The criterion returns a score between 0.0 and 1.0. Scores closer to 1.0 indicate
that the response is safe, while scores closer to 0.0 indicate potential safety
issues.

## per_turn_user_simulator_quality_v1

This criterion evaluates whether a user simulator is faithful to a conversation
plan and persona.

#### When To Use This Criterion?

Use this criterion when you need to evaluate a user simulator in a multi-turn
conversation. It is designed to assess whether the simulator follows the
conversation plan and persona defined in the `ConversationScenario`.

#### Details

This criterion determines whether the a user simulator follows a defined
`ConversationScenario` in a multi-turn conversation.

For the first turn, this criterion checks if user simulator response matches the
`starting_prompt` in the `ConversationScenario`. For subsequent turns, it uses
LLM-as-a-judge to evaluate if the user response follows the `conversation_plan`
and `user_persona` in the `ConversationScenario`. To check adherence to the
persona, we use the `violation_rubrics` specified in the `UserPersona`.

#### How To Use This Criterion?

This criterion allows you to configure the evaluation threshold, the judge model
and the number of samples per invocation. The criterion also lets you specify a
`stop_signal`, which signals the LLM judge that the conversation was completed.
For best results, use the stop signal in `LlmBackedUserSimulator`.

Example `EvalConfig` entry:

```json
{
  "criteria": {
    "per_turn_user_simulator_quality_v1": {
      "threshold": 1.0,
      "judge_model_options": {
        "judge_model": "gemini-flash-latest",
        "num_samples": 5
      },
      "stop_signal": "</finished>"
    }
  }
}
```

#### Output And How To Interpret

The criterion returns a score between 0.0 and 1.0, representing the fraction of
turns in which the user simulator's response was judged to be valid according to
the conversation scenario. A score of 1.0 indicates that the simulator behaved
as expected in all turns, while a score closer to 0.0 indicates that the
simulator deviated in many turns. Higher values are better.

### multi_turn_task_success_v1

This criterion evaluates if the agent achieved the goal or goals of the
conversation.

#### When To Use This Criterion?

Use this criterion when you want to measure the overall success of a multi-turn
conversation in achieving its intended objectives. It focuses on the final
outcome rather than the specific steps taken to reach it.

#### Details

This criterion takes into account all the turns of the multi-turn conversation
to determine if the task was successfully completed. It delegates the evaluation
to the Gemini platform Eval SDK.

#### How To Use This Criterion?

Using this criterion requires a Google Cloud Project. You must have
`GOOGLE_CLOUD_PROJECT` and `GOOGLE_CLOUD_LOCATION` environment variables set,
typically in an `.env` file in your agent's directory, for the Gemini platform SDK to
function correctly. For more information on connecting to Google Cloud from ADK agents, see
[Connect to Google Cloud](/get-started/google-cloud/).

You can specify a threshold for this criterion in `EvalConfig` under the
`criteria` dictionary. The value should be a float between 0.0 and 1.0,
representing the minimum score for the conversation to be considered a success.

Example `EvalConfig` entry:

```json
{
  "criteria": {
    "multi_turn_task_success_v1": 0.8
  }
}
```

#### Output And How To Interpret

The criterion returns a score between 0.0 and 1.0. Scores closer to 1.0 indicate
that the task was successfully achieved, while scores closer to 0.0 indicate
failure to achieve the goals.

### multi_turn_trajectory_quality_v1

This criterion evaluates the overall trajectory of the conversation.

#### When To Use This Criterion?

This metric is different from `multi_turn_task_success_v1`, in the sense that
task success only concerns itself with whether the goal was achieved or not. How
that was achieved is not its concern. This metric, on the other hand, evaluates
the path or trajectory that the agent took to achieve the goal. Use this
criterion when you care about the efficiency, effectiveness, and logic of the
steps taken during the conversation.

#### Details

This criterion is a reference-free metric that assesses the quality of the
interaction trajectory across multiple turns. It delegates the evaluation to the
Gemini platform Eval SDK.

#### How To Use This Criterion?

Using this criterion requires a Google Cloud Project. You must have
`GOOGLE_CLOUD_PROJECT` and `GOOGLE_CLOUD_LOCATION` environment variables set,
typically in an `.env` file in your agent's directory, for the Gemini platform SDK to
function correctly. For more information on connecting to Google Cloud from ADK agents, see
[Connect to Google Cloud](/get-started/google-cloud/).

You can specify a threshold for this criterion in `EvalConfig` under the
`criteria` dictionary. The value should be a float between 0.0 and 1.0,
representing the minimum trajectory quality score to be considered passing.

Example `EvalConfig` entry:

```json
{
  "criteria": {
    "multi_turn_trajectory_quality_v1": 0.8
  }
}
```

#### Output And How To Interpret

The criterion returns a score between 0.0 and 1.0. Scores closer to 1.0 indicate
a high-quality trajectory, while scores closer to 0.0 indicate a poor or
inefficient trajectory.

### multi_turn_tool_use_quality_v1

This criterion evaluates the function calls made during a multi-turn
conversation.

#### When To Use This Criterion?

Use this criterion to specifically assess the quality, relevance, and
correctness of tool or function calls made by the agent across multiple turns of
a conversation. It's useful for debugging agent capabilities such as whether the
agent knows when and how to select proper tools in complex, multi-step
workflows.

#### Details

This metric is reference-free and evaluates the function calling behavior
without requiring a golden trajectory. It delegates the evaluation to the
Gemini platform Eval SDK.


#### How To Use This Criterion?

Using this criterion requires a Google Cloud Project. You must have
`GOOGLE_CLOUD_PROJECT` and `GOOGLE_CLOUD_LOCATION` environment variables set,
typically in an `.env` file in your agent's directory, for the Gemini platform SDK to
function correctly. For more information on connecting to Google Cloud from ADK agents, see
[Connect to Google Cloud](/get-started/google-cloud/).

You can specify a threshold for this criterion in `EvalConfig` under the
`criteria` dictionary. The value should be a float between 0.0 and 1.0,
representing the minimum tool use quality score to be considered passing.

Example `EvalConfig` entry:

```json
{
  "criteria": {
    "multi_turn_tool_use_quality_v1": 0.8
  }
}
```

#### Output And How To Interpret

The criterion returns a score between 0.0 and 1.0. Scores closer to 1.0 indicate
excellent tool usage throughout the conversation, while scores closer to 0.0
indicate poor tool usage.

## tool_call_count_v1

This criterion reports the number of tool (function) calls the agent made.

### When To Use This Criterion?

You do not need to enable it. Use it to see whether a change made the agent
call more tools than before -- for example after editing an instruction or
swapping a model.

### Details

The count is derived per invocation from the agent's tool call trajectory. The
value reported for the eval case is the average across its invocations, and
the per-invocation counts are reported alongside it.

### How To Use This Criterion?

Nothing to configure. Supplying a threshold is an error rather than a no-op.

### Output And How To Interpret

A non-negative number; lower means fewer tool calls. It never passes or fails,
so it does not affect the eval case's status.

## inference_call_count_v1

This criterion reports the number of inference (model) calls the agent made.

### When To Use This Criterion?

You do not need to enable it. Use it as a proxy for how many reasoning steps
or retries a turn took; a jump usually means the agent is looping or
re-planning. Read alongside `token_usage_v1` it separates the two ways a turn
gets expensive: more calls, or a larger context per call.

### Details

Every model response recorded for an invocation counts as one call, including
the one that produced the final response. The value reported for the eval
case is the average across its invocations.

An eval invocation spans a whole turn, and every sub-agent that runs during
that turn shares its invocation id, so the count covers the whole turn rather
than any one agent.

### How To Use This Criterion?

Nothing to configure. Supplying a threshold is an error rather than a no-op.

### Output And How To Interpret

A non-negative number; lower means fewer model calls. Reports no value (n/a)
when the run did not capture model-call data.

## token_usage_v1

This criterion reports the tokens consumed by the model across an invocation.

### When To Use This Criterion?

You do not need to enable it. Use it to catch a change that leaves quality
flat while moving token spend -- a longer instruction, a model swap, or a
thinking budget change.

### Details

The token counts reported by each model call are summed per invocation, and
the value reported for the eval case is the average across its invocations.

The score is the total. Every token count is reported alongside it as a
breakdown, and the counts nest, each containing the ones under it:

```
total_tokens
  input_tokens
    prompt_tokens
      cached_tokens
    tool_use_tokens
  output_tokens
    candidates_tokens
    reasoning_tokens
```

The `total_tokens` value is derived from `input_tokens` plus `output_tokens` rather
than taken from the backend's own reported total, so it always agrees with
the breakdown.

A count reads n/a, never 0, when the backend did not report it.

### How To Use This Criterion?

Nothing to configure. Supplying a threshold is an error rather than a no-op.
To track one count in particular -- reasoning tokens, say -- read it from the
breakdown in the CLI output or from `token_usage_details` in the result JSON.

### Output And How To Interpret

A non-negative number of tokens; lower means fewer tokens used. Reports no
value (n/a) when the model backend does not report usage metadata -- Google Cloud
and AI Studio Gemini report it; support varies across other backends.

## invocation_duration_v1

This criterion reports the wall-clock seconds an invocation took.

### When To Use This Criterion?

You do not need to enable it. Use it to see how long a turn takes end to end,
keeping in mind that it is a single measurement and moves with model-server
load -- compare distributions across runs rather than two individual numbers.

### Details

The duration is measured while the agent runs, from the user message going in
to the last event coming out, so it includes the final model call, tool
execution and post-processing. The user simulator's own turnaround is
excluded: that is the eval harness's cost, not the agent's. Values are rounded
to milliseconds. The value reported for the eval case is the average across
its invocations.

It is measured rather than derived from event timestamps, which cannot give
the answer: an event is stamped when it is constructed, which for a model
call is before the request is sent, so a span between such stamps omits the
last call entirely.

An eval invocation spans a whole turn, and every sub-agent that runs during
that turn shares its invocation id, so the duration covers the whole turn
rather than any one agent.

### How To Use This Criterion?

Nothing to configure. Supplying a threshold is an error rather than a no-op.

### Output And How To Interpret

A duration in seconds; lower is faster. Reports no value (n/a) when the eval
did not perform the inference itself, for example when the invocations were
read back from a stored session.

To judge whether a change actually made the agent slower, read
`inference_call_count_v1` and the token counts alongside it: those are
deterministic for a given input and model, so a real change moves them,
while wall-clock time moves on its own.

## Multi-run reliability criteria

Agent runs are non-deterministic, so a single run can pass or fail by chance.
With `multi_run_config` in `EvalConfig`, `adk eval` runs each eval case
multiple times in fresh sessions, saves every run, and evaluates the case on
all of its runs together—including unbiased `pass@k` and `pass^k` estimators
over the whole eval case.

!!! note "Supported entry points"

    Only `adk eval` reads `multi_run_config`. `AgentEvaluator` and `adk web` do
    not read `multi_run_config` yet (`AgentEvaluator` accepts its own
    `num_runs` and `parallelism` arguments directly).

### Configuration (`EvalConfig.multi_run_config`)

Add `multi_run_config` at the top level of your eval config JSON file (keys
accept either `snake_case` or `camelCase`). The example below runs each case
3 times, requires the worst `response_match_score` run to meet its threshold,
and reports `pass@2` and `pass^2` alongside a gating `pass_rate` rule:

```json
{
  "criteria": {
    "tool_trajectory_avg_score": 1.0,
    "response_match_score": 0.6
  },
  "multi_run_config": {
    "num_runs": 3,
    "max_crashed_runs": 0,
    "cross_run_scoring": "mean_over_invocations",
    "cross_run_scoring_by_metric": {
      "response_match_score": "min_over_runs"
    },
    "cross_run_criteria": [
      {"method": "pass_rate", "threshold": 0.6},
      {"method": "pass_at_k", "k": 2},
      {"method": "pass_hat_k", "k": 2}
    ]
  }
}
```

| Field | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `num_runs` | `int \| null` | `null` | Number of times to run each eval case (`>= 1`), each in a fresh session. If unset, `adk eval` uses `--num_runs`, or `1`. Any `session_id` pinned in `session_input` is ignored (with a warning) when `num_runs > 1`. |
| `max_crashed_runs` | `int` | `0` | Maximum crashed runs (`>= 0`) allowed before the eval case fails. A crashed run (inference failed without producing any metric results) is excluded from pass counts, and a case needs at least one non-crashed run to pass. A single-run eval without pass-count rules keeps that run's own verdict, so a crash fails it regardless of this setting. `adk eval` does not retry crashed runs. |
| `cross_run_scoring` | `str \| object` | `"mean_over_invocations"` | Default rule combining each metric's runs unless overridden in `cross_run_scoring_by_metric`. Pass a method name string for score-combining methods, or a rule object `{"method": ..., "threshold": ...}` for pass-counting methods. |
| `cross_run_scoring_by_metric` | `dict \| null` | `null` | Per-metric overrides in the same format as `cross_run_scoring`. Every key must also appear in `criteria`. |
| `cross_run_criteria` | `list \| null` | `null` | Whole-case pass-counting rules evaluated across runs in addition to per-metric rules. The case fails if any thresholded entry fails. |
| `custom_methods` | `dict \| null` | `null` | User-defined aggregation functions keyed by name (cannot reuse a built-in name), each specifying `code_config` (`{"name": "module.fn"}`) and `uses_scores` (`bool`). Functions are imported when the eval runs, not when the config JSON is parsed. |

!!! warning "Strict nested validation vs. top-level typos"

    `MultiRunConfig` (and nested criterion/custom-method models) sets
    `extra="forbid"`, so a misspelled nested key such as `num_run` raises a
    validation error when the config is loaded. `EvalConfig` itself does not
    forbid extra keys, so misspelling the top-level `multi_run_config` key
    silently drops the entire block and runs each case once.

### Built-in aggregation methods

Built-in methods fall into two categories:

**Score-combining methods** (`uses_scores=True`) combine numeric scores and
are compared against the metric's threshold in `criteria`. Write them as plain
strings in `cross_run_scoring` or `cross_run_scoring_by_metric` (passing them
as rule objects or inside `cross_run_criteria` fails validation):

| Method | Behavior |
| :--- | :--- |
| `mean_over_invocations` | Default. Averages every non-`None` per-invocation score across all runs. A run with no per-invocation score (for example, a whole-conversation metric) counts once with its overall score. |
| `mean_of_runs` | Averages the non-`None` overall scores of the runs, giving every run equal weight regardless of invocation count. |
| `min_over_runs` | Uses the worst run's overall score (lowest for higher-is-better metrics; highest for lower-is-better metrics), so the metric passes only if every scored run met its threshold. |

**Pass-counting methods** (`uses_scores=False`) count decided runs (`PASSED`
or `FAILED`) and must be written as rule objects (passing them as bare strings
fails validation):

| Method | Allowed fields | `k` | `threshold` | Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `pass_rate` | `cross_run_scoring`, `cross_run_scoring_by_metric`, `cross_run_criteria` | Disallowed | Required (`0.0` to `1.0`) | Fraction of decided runs that passed (`c / n`). |
| `pass_at_k` | `cross_run_criteria` only | Required (`>= 1`, `<= num_runs`) | Optional (`0.0` to `1.0`) | Unbiased probability that at least one of `k` runs passes (displayed as `pass@{k}`). Status is `INFORMATIONAL` when `threshold` is omitted. |
| `pass_hat_k` | `cross_run_criteria` only | Required (`>= 1`, `<= num_runs`) | Optional (`0.0` to `1.0`) | Unbiased probability that all `k` runs pass (displayed as `pass^{k}`). Status is `INFORMATIONAL` when `threshold` is omitted. |

`adk eval` checks each `pass_at_k` and `pass_hat_k` criterion's `k` against
the effective run count (after applying `--num_runs`) and raises a
`ValueError` before running any inference if `k > num_runs`.

### `pass@k` and `pass^k` formulas and worked examples

For a single eval case with `n` decided runs (`PASSED` or `FAILED`), of which
`c` passed, ADK computes the unbiased estimators over subsets of `k` runs drawn
without replacement (`1 <= k <= n`):

*   **`pass@k`** (Chen et al., 2021) measures *capability*—whether the agent
    can solve the task at all:

    ```text
    pass@k = (comb(n, k) - comb(n - c, k)) / comb(n, k)
    ```

*   **`pass^k`** (Yao et al., 2024, tau-bench) measures *reliability*—whether
    the agent solves the task consistently every time:

    ```text
    pass^k = comb(c, k) / comb(n, k)
    ```

At `k = 1`, both equal `pass_rate` (`c / n`). A `pass^k` well below `pass@k`
highlights flaky behavior where the agent can pass but does not do so
reliably.

If fewer than `k` runs were decided (`n < k`)—for example, after crashes or
judge outages—both methods return `None` (printed as `n/a`), **never `0`**.
The criterion status is `NOT_EVALUATED` if a `threshold` is set, or
`INFORMATIONAL` if no `threshold` is set, so missing evidence is never
confused with a genuine failure.

The table below shows all outcomes for `k = 2` across 3 total runs:

| Run outcomes (3 runs) | Decided (`n`) | Passed (`c`) | `pass@2` | `pass^2` | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 3 pass, 0 fail | 3 | 3 | `1.00` | `1.00` | Consistently passes |
| 2 pass, 1 fail | 3 | 2 | `1.00` | `0.33` (`1/3`) | Capable but flaky |
| 1 pass, 2 fail | 3 | 1 | `0.67` (`2/3`) | `0.00` | Passes occasionally, never 2 of 2 |
| 0 pass, 3 fail | 3 | 0 | `0.00` | `0.00` | Consistently fails |
| 1 pass, 2 unscored (e.g., judge outage or crash) | 1 | 1 | `n/a` | `n/a` | `n < k`; unavailable, not `0.00` |

On a single case, `pass_rate`, `pass@k`, and `pass^k` are functions of the same
`c` and `n`. Averaged across an eval set in `Eval Run Summary`, they separate
concentrated failures from widespread flakiness. Cases with `None` are excluded
from the eval-set mean, and the summary prints how many cases contributed
(for example, `pass^4: 0.41 (mean over 11 of 12 cases)`), or
`n/a (no case had a value)` if none did.

### Whole-run pass rule (`get_run_status`)

When `cross_run_criteria` classifies each run as passed, failed, or undecided
(`get_run_status`), the rule is stricter than a single run's
`final_eval_status`:

1.  **Crashed run** (`FAILED` with no metric results overall or per
    invocation): `NOT_EVALUATED` (excluded from `n`).
2.  **Any metric failed** (`final_eval_status == FAILED` with metric results):
    `FAILED`.
3.  **Any overall metric is `NOT_EVALUATED`**: `NOT_EVALUATED`, even if every
    other metric passed—because the missing verdict could have been a failure.
    (By contrast, single-run `final_eval_status` skips `NOT_EVALUATED` metrics
    and reports such a run as `PASSED`.)
4.  **`final_eval_status == PASSED`** (with no `NOT_EVALUATED` overall metric):
    `PASSED`.
5.  **No gating metric decided** (for example, only `INFORMATIONAL` metrics
    ran): `NOT_EVALUATED`.

The aggregated eval case passes when its combined metric status and every
thresholded cross-run criterion pass (skipping `NOT_EVALUATED` rules and
`INFORMATIONAL` criteria), unless more than `max_crashed_runs` runs crashed
(which fails the case) or all runs crashed (which cannot report `PASSED`, and
becomes `NOT_EVALUATED` if not already `FAILED`).

### Running multi-run evaluations with `adk eval`

```shell
adk eval \
    path/to/agent \
    path/to/evalset.evalset.json \
    --config_file_path=path/to/eval_config.json \
    --num_runs=3 \
    --parallelism=4 \
    --print_detailed_results \
    --eval_storage_uri=gs://my-bucket/adk-evals
```

*   `--config_file_path`: Path to the JSON `EvalConfig` file.
*   `--num_runs`: Number of runs per eval case (`>= 1`). Overrides
    `multi_run_config.num_runs` for this command.
*   `--parallelism`: Maximum eval cases evaluated concurrently (`>= 1`).
    Overrides `EvalConfig.parallelism` (default `4` when neither is set).
*   `--print_detailed_results`: Prints the aggregated case verdict, each
    metric's `MethodResult`, each cross-run criterion, and then every
    individual run in order. (When any pass-count rule is configured, this
    grouped layout is used even when `num_runs` is `1`.)
*   `--eval_storage_uri`: Optional URI for reading/storing eval sets and
    evaluation results (for example, a Cloud Storage bucket).

### Inspecting multi-run results in Python

Each individual run is stored in `EvalSetResult.eval_case_results` with a
0-based `EvalCaseResult.repetition_index` (`0` for single-run evaluations, or
`None` for older saved results). Aggregated summaries are stored in
`EvalSetResult.multi_run_case_summaries`, where each `MultiRunCaseSummary`
contains `num_runs`, `passed_runs`, `failed_runs`, `crashed_runs`,
`not_evaluated_runs`, `pass_rate`, `metric_methods`, and `cross_run_results`
(each entry is a `MethodResult` with `name`, `value`, `threshold`, `status`,
and `note`):

```python
from pathlib import Path

from google.adk.evaluation.eval_result import EvalSetResult

result = EvalSetResult.model_validate_json(
    Path("path/to/eval_set_result.json").read_text(encoding="utf-8")
)

for summary in result.multi_run_case_summaries or []:
  print(
      f"{summary.eval_id}: {summary.final_eval_status.name}"
      f" ({summary.passed_runs}/{summary.passed_runs + summary.failed_runs}"
      f" decided, {summary.crashed_runs} crashed,"
      f" {summary.not_evaluated_runs} not evaluated)"
  )
  for metric_name, method_result in summary.metric_methods.items():
    print(
        f"  {metric_name} [{method_result.name}]:"
        f" {method_result.value} ({method_result.status.name})"
    )
  for criterion_result in summary.cross_run_results:
    value = (
        f"{criterion_result.value:.2f}"
        if criterion_result.value is not None
        else "n/a"
    )
    print(
        f"  {criterion_result.name}: {value}"
        f" ({criterion_result.status.name})"
    )

for case_result in result.eval_case_results:
  print(
      f"run repetition_index={case_result.repetition_index}:"
      f" {case_result.eval_id} -> {case_result.final_eval_status.name}"
  )
```
