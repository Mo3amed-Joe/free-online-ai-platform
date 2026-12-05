# Local models

Needs local software: you install and run the runtime yourself. The platform never installs software, starts services or downloads model weights.

| Runtime | Default port probed | Notes |
| --- | --- | --- |
| Ollama | 11434 | |
| LM Studio | 1234 | |
| vLLM | 8000 | |
| llama.cpp server / LocalAI / Text Generation Inference | 8080 | Shared port; which one answered is not verified |
| Jan | 1337 | |
| KoboldCpp | 5001 | |
| SGLang | 30000 | |

![Local model workflow](../diagrams/local-model-workflow.svg)

## Detection

**AI Ecosystem → Detect local runtimes** (`POST /api/v1/ecosystem/detect/local-runtimes`, requires `provider.manage` and CSRF) tries these ports on `127.0.0.1`. It reports what answered. It does **not** verify what the process is, start anything, or add a connection for you.

When the platform runs in Docker, `127.0.0.1` is the container, not your host; use the host address (presets use `host.docker.internal`) when adding the connection.

## Connect

Add a connection with a local runtime type and the runtime's OpenAI-compatible `/v1` URL. A key is optional for most. Test, discover models and enable as in [First use](../getting-started/first-use.md). A local runtime may be classified as self-hosted/local after its type and endpoint are declared and the connection is tested. Detection alone does not prove identity or route eligibility; review the model's recorded cost class and blockers in the UI.
