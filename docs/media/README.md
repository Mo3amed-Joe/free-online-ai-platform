# Image, video and audio

**Image generation: implemented, mock-tested only. Audio, transcription and video: not built.**

## Image generation

Connections of type OpenAI-compatible support the `IMAGE` operation through `POST {baseUrl}/images/generations`. It is routed like any other operation, so the free-only policy applies per model offer: the model must carry the `IMAGE_GENERATION` capability and a verified free (or local) cost class.

| Input | Rule |
| --- | --- |
| `input` | The prompt: a non-empty string, at most 4000 characters |
| `parameters` | Only `n` (1–4), `size` (`WIDTHxHEIGHT`), `response_format` (`url` or `b64_json`), `quality`, `style`. Anything else is refused before a request is sent |
| Output | A list of `{ url }` or `{ b64_json }` items. A response with no usable image is an error |

There is no media screen in the console, no job history and no storage of generated files. Not verified against any real image provider.

## Not built

Audio, transcription (these need multipart upload) and video have no adapter. The directory lists media providers (for example ElevenLabs, fal.ai, Runway, Stability AI) as inventory entries only.
