<section id="models" class="sec open" data-module="open" data-scroll-tabs data-steps="4" aria-labelledby="models-title">
  <div class="wrap open-wrap">
    <header class="sec-head" data-reveal>
      <h2 class="h2" id="models-title">Models change. Your agent shouldn&rsquo;t have to.</h2>
    </header>
    <div class="tabs open-tabs" data-reveal role="tablist" aria-label="Models" data-open-tabs>
      <button class="tab" type="button" role="tab" id="models-tab-0" aria-controls="models-panel" aria-selected="true">Gemini</button>
      <button class="tab" type="button" role="tab" id="models-tab-1" aria-controls="models-panel" aria-selected="false" tabindex="-1">Claude</button>
      <button class="tab" type="button" role="tab" id="models-tab-2" aria-controls="models-panel" aria-selected="false" tabindex="-1">GPT</button>
      <button class="tab" type="button" role="tab" id="models-tab-3" aria-controls="models-panel" aria-selected="false" tabindex="-1">Gemma</button>
      <span class="tabs-ind" aria-hidden="true"></span>
    </div>
    <div class="open-panel" id="models-panel" role="tabpanel" aria-labelledby="models-tab-0" tabindex="0">
      <figure class="code open-well">
        <pre class="code-pre"><code class="open-mcode" data-imp="0"><!--code:models--><span class="ln" data-row="imp1"><span class="tk-k">from</span> <span class="tk-v">google</span><span class="tk-p">.</span><span class="tk-v">adk</span> <span class="tk-k">import</span> <span class="tk-t">Agent</span></span><span class="ln open-mv0" data-row="imp2" aria-hidden="true"><span class="open-pre"></span><span class="open-roll" data-roll="imp2"></span></span><span class="ln open-mv"></span><span class="ln open-mv"><span class="tk-v">root_agent</span> <span class="tk-p">=</span> <span class="tk-t">Agent</span><span class="tk-p">(</span></span><span class="ln open-mv">    <span class="tk-a">name</span><span class="tk-p">=</span><span class="tk-s">"research_assistant"</span><span class="tk-p">,</span></span><span class="ln hl open-mv" data-row="model"><span class="open-pre">    <span class="tk-a">model</span><span class="tk-p">=</span></span><span class="open-roll" data-roll="model"><span class="open-roll-t"><span class="tk-s">"gemini-4-neon"</span><span class="tk-p">,</span></span></span></span><span class="ln open-mv">    <span class="tk-a">instruction</span><span class="tk-p">=</span><span class="tk-s">"Answer questions about our analytics data."</span><span class="tk-p">,</span></span><span class="ln open-mv">    <span class="tk-a">tools</span><span class="tk-p">=[</span><span class="tk-v">run_query</span><span class="tk-p">],</span></span><span class="ln open-mv"><span class="tk-p">)</span></span><!--/code--></code></pre>
        <figcaption class="code-bar open-mfoot"><span class="code-cap open-mcap">Pick a model in one line. Everything else stays as it is. Choose from Llama, Mistral, DeepSeek, and 100+ <a class="inline-link open-ext" href="agents/models/">more models<svg class="ext-arrow" viewBox="0 0 12 12" aria-hidden="true"><path d="M3.5 8.5 8.5 3.5M4.5 3.5h4v4"/></svg></a></span></figcaption>
      </figure>
      <!--code:models-static--><div class="sr-only" data-models-static><pre data-model="claude"><code># Claude (agent.py)
from google.adk import Agent
from google.adk.models.anthropic_llm import AnthropicLlm

root_agent = Agent(
    name="research_assistant",
    model=AnthropicLlm(model="claude-sonnet-5-5"),
    instruction="Answer questions about our analytics data.",
    tools=[run_query],
)</code></pre><pre data-model="gpt"><code># GPT (agent.py)
from google.adk import Agent
from google.adk.integrations.openai import OpenAIResponsesLlm

root_agent = Agent(
    name="research_assistant",
    model=OpenAIResponsesLlm(model="gpt-6.2-sol"),
    instruction="Answer questions about our analytics data.",
    tools=[run_query],
)</code></pre><pre data-model="gemma"><code># Gemma through Ollama (agent.py)
from google.adk import Agent
from google.adk.models.lite_llm import LiteLlm

root_agent = Agent(
    name="research_assistant",
    model=LiteLlm(model="ollama_chat/gemma4:e4b"),
    instruction="Answer questions about our analytics data.",
    tools=[run_query],
)</code></pre></div><!--/code-->
    </div>
  </div>
</section>
