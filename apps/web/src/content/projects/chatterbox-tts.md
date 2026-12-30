---
title: "Chatterbox TTS API"
seoTitle: "Chatterbox TTS API: text to speech with voice cloning"
seoDescription: "A text-to-speech REST API for Resemble AI's Chatterbox model, served with LitServe. Clone a voice from a short clip and control how expressive it sounds."
tagline: "Send text, get speech back, in a voice you choose."
description: "A text-to-speech API for Resemble AI's Chatterbox, served with LitServe. It can copy a voice from a short clip."
# From chatterbox-tts/requirements.txt and LICENSE in litserve-examples at d841020; the model license is from its Hugging Face card.
# Python range: what the pinned packages resolve for on Linux; CI runs 3.12.
facts:
  - { label: "Model", value: "chatterbox-tts 0.1.2" }
  - { label: "Python", value: "3.10–3.13" }
  - { label: "Code license", value: "Apache-2.0" }
  - { label: "Model license", value: "MIT" }
# First commit of the folder, 2025-06-01
publishedAt: "2025-06-01"
updatedAt: "2026-12-29"
tags: [LitServe, TTS, Voice Cloning, Python]
category: "Model Serving"
order: 7
# Title card from the repo README, https://github.com/user-attachments/assets/dfa9d07b-b293-441b-be31-375d997116ef (fetched 2026-12-12)
image: "/projects/chatterbox-tts/cover.webp"
githubLink: "https://github.com/bhimrazy/litserve-examples/tree/main/chatterbox-tts"
# Studio link left out: it was in a redirect loop on 2026-12-29. Put it back once it loads.
# liveLink: "https://lightning.ai/bhimrajyadav/studios/build-a-production-ready-tts-api-with-chatterbox-powered-by-litserve"
---

## Overview

[Chatterbox](https://huggingface.co/ResembleAI/chatterbox) is an open text-to-speech model from Resemble AI. This project puts it behind one HTTP endpoint: you post some text and get a WAV file back.

You can also send a short recording of a voice, and the speech will copy it. Only do that with a voice you have permission to use.

## Quick start

```bash
git clone https://github.com/bhimrazy/litserve-examples.git
cd litserve-examples/chatterbox-tts
pip install -r requirements.txt
python server.py
```

The server picks a GPU if there is one and uses the CPU if not. In a second terminal, from the same folder:

```bash
python client.py --text "Hello from Chatterbox." --play
```

The client saves the speech to `output.wav`. With `--play` it plays it too.

To copy a voice, pass a recording:

```bash
python client.py --text "Hello in another voice." --audio-prompt voice.wav
```

## Call the API

```bash
curl -X POST http://localhost:8000/speech \
  -H "Content-Type: application/json" \
  -d '{"text": "Hello from Chatterbox."}' \
  --output speech.wav
```

| Field          | Default  | What it does                                                         |
| -------------- | -------- | -------------------------------------------------------------------- |
| `text`         | required | What to say, up to 500 characters                                    |
| `audio_prompt` | none     | The voice to copy, as base64 audio or an `http(s)` link              |
| `exaggeration` | 0.5      | How expressive it sounds, from 0 to 1                                |
| `cfg`          | 0.5      | Pacing, from 0 to 1. Lower it if the voice you copy talks fast       |
| `temperature`  | 0.8      | How much the result varies, from 0 to 1                              |

The API does not take a file path. The client reads your local file and sends it as base64.

## Limits

- It handles one request at a time, and 500 characters is the most you can send. Split longer text yourself.
- This version of the model speaks English only.
- The model adds a watermark to the audio it makes.
- There is no authentication, and the server downloads any link you give it as `audio_prompt`. Don't put it on the open internet as it is.

This is one of the [LitServe Examples](/projects/litserve-examples). A nightly job installs it, starts the server and makes a clip on CPU.
