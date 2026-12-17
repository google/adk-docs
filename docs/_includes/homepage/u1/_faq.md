<!-- Questions. One source of truth: the five canonical pairs live once in the list below, followed by the open-ended
     "Ask anything else" row. With JavaScript off, all five questions and answers show as plain text. -->
<section id="faq" class="sec faq" data-module="faq" aria-labelledby="faq-title">
  <div class="wrap">
    <div class="sec-head" data-reveal><h2 id="faq-title" class="h2">Questions</h2></div>
    <div class="faq-body" data-reveal>
      <ol class="faq-list" data-faq-src>
        <li class="faq-item">
          <h3 class="faq-h"><span class="faq-q">Can I use ADK with Claude, GPT, open-weight models, and existing tools?</span></h3>
          <div class="faq-p"><div class="faq-pi"><p class="faq-a">Yes. ADK is Apache 2.0 open-source and model-agnostic. Run agents with Gemini, Claude, GPT, Llama, Mistral, DeepSeek, and 100+ more through <a class="inline-link" href="agents/models/litellm/">LiteLLM</a>, or locally with Ollama, and connect any MCP server or A2A endpoint.</p></div></div>
        </li>
        <li class="faq-item">
          <h3 class="faq-h"><span class="faq-q">Why use ADK instead of LangGraph, CrewAI, or calling a model API directly?</span></h3>
          <div class="faq-p"><div class="faq-pi"><p class="faq-a">Direct model APIs suit single-turn prompts. ADK gives you multi-step orchestration, built-in trajectory evaluation, live bidirectional voice streaming, and five idiomatic SDKs across Python, Go, TypeScript, Java, and Kotlin. See <a class="inline-link" href="get-started/about/">About ADK</a> for an overview of the architecture.</p></div></div>
        </li>
        <li class="faq-item">
          <h3 class="faq-h"><span class="faq-q">How do I govern agents and control which tools they can call in production?</span></h3>
          <div class="faq-p"><div class="faq-pi"><p class="faq-a">In ADK, governing an agent means defining what it can access and do in code: use tool callbacks and guardrails to restrict allowed actions, add human confirmation before sensitive tool calls run, isolate code execution in sandboxes, and scope permissions with dedicated agent or user identities. See the <a class="inline-link" href="safety/">Safety</a> and <a class="inline-link" href="tools-custom/confirmation/">Tool Confirmation</a> docs for current SDK support across languages.</p></div></div>
        </li>
        <li class="faq-item">
          <h3 class="faq-h"><span class="faq-q">How do I audit what an agent did in production?</span></h3>
          <div class="faq-p"><div class="faq-pi"><p class="faq-a">Every user message, model response, tool call, approval, and state change is captured as a structured <a class="inline-link" href="events/">Event</a> with a timestamp, author, and invocation ID. You can persist events in your own database, stream them to BigQuery with the Agent Analytics plugin, or export OpenTelemetry traces and logs to Cloud Trace, Datadog, Arize, or Langfuse. See the <a class="inline-link" href="observability/">Observability docs</a> for per language support.</p></div></div>
        </li>
        <li class="faq-item">
          <h3 class="faq-h"><span class="faq-q">Who builds and maintains ADK, and is it locked to Google Cloud?</span></h3>
          <div class="faq-p"><div class="faq-pi"><p class="faq-a">ADK is built and maintained by Google under the Apache 2.0 open source license, with active public releases and issue tracking on <a class="inline-link" href="https://github.com/google/adk-python" target="_blank" rel="noopener">GitHub</a>, and is used by teams inside Google as well as external companies. ADK is model agnostic and deployment agnostic, so you can run Gemini, Claude, GPT, or local models through LiteLLM and Ollama, and deploy anywhere Docker or Kubernetes runs.</p></div></div>
        </li>
      </ol>
    </div>
  </div>
</section>
