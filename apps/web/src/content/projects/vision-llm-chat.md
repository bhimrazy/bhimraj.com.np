---
title: "Vision LLM Chat Apps"
seoTitle: "Chat with Llama 3.2 Vision, Phi 3.5, Qwen2-VL and MiniCPM-V"
seoDescription: "Four self-hosted chat apps for open vision LLMs: Llama 3.2 Vision, Phi 3.5 Vision, Qwen2-VL and MiniCPM-V 2.6. LitServe backend, Streamlit UI, OpenAI-style API."
tagline: "Four open vision models, one chat app pattern."
description: "Self-hosted chat for Llama 3.2 Vision, Phi 3.5 Vision, Qwen2-VL and MiniCPM-V, with an OpenAI-compatible API."
# From server.py, app.py and LICENSE in the four repos.
facts:
  - { label: "Server", value: "LitServe" }
  - { label: "UI", value: "Streamlit" }
  - { label: "License", value: "MIT" }
# The first of the four repos, chat-with-phi-3-vision
publishedAt: "2024-05-23"
updatedAt: "2026-12-29"
tags: [LitServe, Vision LLMs, Streamlit, Python]
category: "Model Serving"
order: 5
liveLink: "https://www.youtube.com/watch?v=MS9UMCCAxW8"
liveLabel: "Watch the Llama demo"
---

## Overview

These are four small chat apps, one for each of four open models that can read images. I built them in 2024.

They all have the same shape. A LitServe server loads the model on a GPU and streams replies through an OpenAI-compatible API. A Streamlit page on top lets you upload a file and chat about it.

## The four apps

| App | Model | You can upload | Extras |
| --- | ----- | -------------- | ------ |
| [Llama 3.2 Vision](https://github.com/bhimrazy/chat-with-llama-3.2-vision) | 11B Instruct, 4-bit | Up to 3 images | JSON mode, tool calling |
| [Phi 3.5 Vision](https://github.com/bhimrazy/chat-with-phi-3-vision) | Phi 3.5 or Phi 3 Vision, 4-bit | Up to 3 images or 1 video | JSON mode, model switch |
| [Qwen2-VL](https://github.com/bhimrazy/chat-with-qwen2-vl) | 7B or 2B Instruct | Up to 3 images or 1 video | Model switch |
| [MiniCPM-V 2.6](https://github.com/bhimrazy/chat-with-minicpm) | int4 build | 1 image or 1 video | None |

For video, the app takes about one frame per second and sends the frames as images: at most 32 for Phi, and 64 for Qwen2-VL and MiniCPM-V.

The Llama app has one example tool. It looks up the top papers on Hugging Face for a given day.

## Run one

You need an NVIDIA GPU. The Phi app, for example:

```bash
git clone https://github.com/bhimrazy/chat-with-phi-3-vision.git
cd chat-with-phi-3-vision
pip install -r requirements.txt
pip install flash_attn   # after torch, which it needs to build
python server.py
```

In a second terminal, from the same folder:

```bash
streamlit run app.py
```

The other three start the same way, with these differences:

- **Llama 3.2 Vision:** ask for access to the model on [Hugging Face](https://huggingface.co/meta-llama/Llama-3.2-11B-Vision-Instruct), then set `HF_TOKEN` before you start the server. It does not need `flash_attn`.
- **Qwen2-VL and MiniCPM-V:** `flash_attn` is in `requirements.txt`, so install `torch` first. Qwen2-VL pins `torch==2.4.0` and `torchvision==0.19.0`.

If `flash_attn` won't build, see its [install guide](https://github.com/Dao-AILab/flash-attention?tab=readme-ov-file#installation-and-features).

## Use the API

The server also works without the chat page. Any OpenAI client can call it:

```python
from openai import OpenAI

client = OpenAI(base_url="http://127.0.0.1:8000/v1", api_key="lit")

stream = client.chat.completions.create(
    model="microsoft/Phi-3.5-vision-instruct",
    messages=[
        {
            "role": "user",
            "content": [
                {"type": "text", "text": "What is in this picture?"},
                {
                    "type": "image_url",
                    "image_url": {"url": "https://example.com/photo.jpg"},
                },
            ],
        }
    ],
    stream=True,
)
for chunk in stream:
    print(chunk.choices[0].delta.content or "", end="")
```

Use your own image link in place of the example. The API key can be any text, since the server does not check it by default.

## Limits

- These are demos from 2024, and newer vision models have come out since.
- Most dependencies have no fixed version. A fresh install today may need older versions of `transformers` or `torch`.
- There is no login on the server or the chat page. Keep them on your own machine.

For a chat example with fixed versions and a nightly test, see DeepSeek-R1 in [LitServe Examples](/projects/litserve-examples). It uses the same server and UI, for text only.
