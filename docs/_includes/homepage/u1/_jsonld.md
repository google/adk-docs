<!-- Structured data from the prototype build (redesign/u1/prod/index.html). -->
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://adk.dev/#google",
      "name": "Google",
      "url": "https://about.google/",
      "sameAs": [
        "https://www.wikidata.org/wiki/Q95",
        "https://en.wikipedia.org/wiki/Google"
      ]
    },
    {
      "@type": "WebSite",
      "@id": "https://adk.dev/#website",
      "url": "https://adk.dev/",
      "name": "Agent Development Kit (ADK)",
      "inLanguage": "en",
      "publisher": {
        "@id": "https://adk.dev/#google"
      }
    },
    {
      "@type": "SoftwareApplication",
      "@id": "https://adk.dev/#adk",
      "name": "Agent Development Kit",
      "alternateName": [
        "ADK",
        "Google ADK",
        "Google Agent Development Kit",
        "Agent Development Kit (ADK)"
      ],
      "description": "Google's Agent Development Kit (ADK) is the open-source framework for production AI agents in Python, TypeScript, Go, Java, and Kotlin with any model.",
      "disambiguatingDescription": "Google's open-source, model-agnostic framework for building, evaluating, and deploying AI agents. Not the Android Open Accessory Development Kit and not the Windows Assessment and Deployment Kit (Windows ADK).",
      "applicationCategory": "DeveloperApplication",
      "applicationSubCategory": "AI agent framework",
      "operatingSystem": "Linux, macOS, Windows",
      "programmingLanguage": [
        "Python",
        "TypeScript",
        "Go",
        "Java",
        "Kotlin"
      ],
      "license": "https://www.apache.org/licenses/LICENSE-2.0",
      "isAccessibleForFree": true,
      "offers": {
        "@type": "Offer",
        "price": "0",
        "priceCurrency": "USD"
      },
      "url": "https://adk.dev/",
      "downloadUrl": "https://pypi.org/project/google-adk/",
      "featureList": [
        "Audit trail: every model call, tool call and state change is an event you can store",
        "Rules in code: guardrails, tool confirmation and approvals",
        "Model choice: Gemini, Claude, GPT, Gemma, and 100+ models through LiteLLM or Ollama",
        "Five open-source SDKs: Python, TypeScript, Go, Java, Kotlin",
        "Evaluation in CI and OpenTelemetry tracing",
        "Deploy the same agent code to Docker, Kubernetes (GKE), Cloud Run, or Agent Runtime",
        "MCP and A2A protocol support"
      ],
      "author": {
        "@id": "https://adk.dev/#google"
      },
      "publisher": {
        "@id": "https://adk.dev/#google"
      },
      "sameAs": [
        "https://github.com/google/adk-python",
        "https://github.com/google/adk-js",
        "https://github.com/google/adk-go",
        "https://github.com/google/adk-java",
        "https://github.com/google/adk-kotlin",
        "https://github.com/google/adk-docs",
        "https://pypi.org/project/google-adk/",
        "https://www.npmjs.com/package/@google/adk",
        "https://pkg.go.dev/google.golang.org/adk/v2",
        "https://central.sonatype.com/artifact/com.google.adk/google-adk",
        "https://central.sonatype.com/artifact/com.google.adk/google-adk-kotlin-core"
      ],
      "dateModified": "2026-12-17"
    },
    {
      "@type": "WebPage",
      "@id": "https://adk.dev/#webpage",
      "url": "https://adk.dev/",
      "name": "ADK: Google's Agent Development Kit for agents you can control",
      "isPartOf": {
        "@id": "https://adk.dev/#website"
      },
      "about": {
        "@id": "https://adk.dev/#adk"
      },
      "inLanguage": "en",
      "dateModified": "2026-12-08"
    },
    {
      "@type": "FAQPage",
      "@id": "https://adk.dev/#faq",
      "isPartOf": {
        "@id": "https://adk.dev/#webpage"
      },
      "mainEntity": [
        {
          "@type": "Question",
          "name": "Can I use ADK with Claude, GPT, open-weight models, and existing tools?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Yes. ADK is Apache 2.0 open-source and model-agnostic. Run agents with Gemini, Claude, GPT, Llama, Mistral, DeepSeek, and 100+ more through LiteLLM, or locally with Ollama, and connect any MCP server or A2A endpoint."
          }
        },
        {
          "@type": "Question",
          "name": "Why use ADK instead of LangGraph, CrewAI, or calling a model API directly?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Direct model APIs suit single-turn prompts. ADK gives you multi-step orchestration, built-in trajectory evaluation, live bidirectional voice streaming, and five idiomatic SDKs across Python, Go, TypeScript, Java, and Kotlin. See the ADK framework comparison for a detailed breakdown."
          }
        },
        {
          "@type": "Question",
          "name": "How do I govern agents and control which tools they can call in production?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "In ADK, governing an agent means defining what it can access and do in code: use tool callbacks and guardrails to restrict allowed actions, add human confirmation before sensitive tool calls run, isolate code execution in sandboxes, and scope permissions with dedicated agent or user identities. See the Safety and Tool Confirmation docs for current SDK support across languages."
          }
        },
        {
          "@type": "Question",
          "name": "How do I audit what an agent did in production?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Every user message, model response, tool call, approval, and state change is captured as a structured Event with a timestamp, author, and invocation ID. You can persist events in your own database, stream them to BigQuery with the Agent Analytics plugin, or export OpenTelemetry traces and logs to Cloud Trace, Datadog, Arize, or Langfuse. See the Observability docs for per language support."
          }
        },
        {
          "@type": "Question",
          "name": "Who builds and maintains ADK, and is it locked to Google Cloud?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "ADK is built and maintained by Google under the Apache 2.0 open source license, with active public releases and issue tracking on GitHub, and is used by teams inside Google as well as external companies. ADK is model agnostic and deployment agnostic, so you can run Gemini, Claude, GPT, or local models through LiteLLM and Ollama, and deploy anywhere Docker or Kubernetes runs."
          }
        }
      ]
    }
  ]
}
  </script>
