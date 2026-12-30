---
title: "LitServe Examples"
seoTitle: "LitServe examples: eight model APIs you can run"
seoDescription: "Eight self-contained LitServe examples in Python: speech to text, text to speech, embeddings, image classification, object detection and an LLM chat."
tagline: "Eight small model servers, each in its own folder."
description: "Self-contained APIs built with LitServe: speech, embeddings, image classification, object detection and an LLM chat."
# From the repo at d841020: requirements.txt files, .github/workflows/ci.yml and LICENSE.
facts:
  - { label: "LitServe", value: "0.2.17" }
  - { label: "Python", value: "3.12 in CI" }
  - { label: "License", value: "Apache-2.0" }
publishedAt: "2024-10-15"
updatedAt: "2026-12-29"
tags: [LitServe, Python, Model Serving, APIs]
category: "Model Serving"
order: 3
githubLink: "https://github.com/bhimrazy/litserve-examples"
---

## Overview

[LitServe](https://github.com/Lightning-AI/litserve) is a Python framework from Lightning AI for turning a model into an API. You write a class that loads the model and handles a request, and LitServe runs the server.

This repo shows that pattern on eight different models. Each folder stands alone, with its own server, client, requirements and README, so you can copy one and swap in your model.

## The examples

| Example | Model | Endpoint |
| ------- | ----- | -------- |
| [Speech to text](https://github.com/bhimrazy/litserve-examples/tree/main/whisper-stt-api) | Whisper tiny | `/transcribe` |
| [Text to speech](/projects/chatterbox-tts) | Chatterbox | `/speech` |
| [Image classification](https://github.com/bhimrazy/litserve-examples/tree/main/image-recognition-api) | ResNet-50 | `/predict` |
| [Object detection](/projects/rf-detr-object-detection) | RF-DETR Base | `/predict` |
| [Text embeddings](https://github.com/bhimrazy/litserve-examples/tree/main/embeddings-api) | Jina Embeddings v2 small | `/v1/embeddings` |
| [Text embeddings](https://github.com/bhimrazy/litserve-examples/tree/main/modernbert-embed) | ModernBERT Embed | `/v1/embeddings` |
| [Text and image embeddings](https://github.com/bhimrazy/litserve-examples/tree/main/jina-clip-v2) | Jina CLIP v2 | `/v1/embeddings` |
| [LLM chat with a Streamlit UI](https://github.com/bhimrazy/litserve-examples/tree/main/deepseek-r1) | DeepSeek-R1 Distill Qwen 1.5B | `/v1/chat/completions` |

The `/v1` endpoints follow the OpenAI API, so the clients use the OpenAI Python package.

## Try one

Image classification is a good first one. It is small and the repo has a test image.

```bash
git clone https://github.com/bhimrazy/litserve-examples.git
cd litserve-examples/image-recognition-api
pip install -r requirements.txt
python server.py
```

In a second terminal, from the same folder:

```bash
curl -X POST http://localhost:8000/predict -F "request=@cat.jpg"
```

The server returns the class and a confidence:

```json
{ "class": "tiger cat", "confidence": 0.36599 }
```

Every example uses port 8000, so run one at a time.

## The pattern

The image classifier shows the four methods most examples use:

1. `setup` loads the model once, when the server starts.
2. `decode_request` turns the upload into model input.
3. `predict` runs the model.
4. `encode_response` turns the result into JSON.

The chat example adds streaming. The embeddings folder also has a version with request batching.

## Tests and limits

- A nightly GitHub Actions job installs each example on Python 3.12, starts the server and runs its client, on CPU.
- Jina CLIP v2 does not start on a fresh install as of December 2026. Its pinned `timm` version breaks with the newest PyTorch.
- The Whisper example needs `ffmpeg` on your system.
- These are examples to learn from. They have no authentication or rate limits, so add your own before you put one online.
