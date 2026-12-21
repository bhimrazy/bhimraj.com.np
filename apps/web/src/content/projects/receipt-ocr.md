---
title: "Receipt OCR"
seoTitle: "Receipt OCR: receipt photos to JSON with vision LLMs"
seoDescription: "Open-source receipt OCR in Python. A CLI, library and FastAPI service that reads merchant, date, total and line items into JSON with OpenAI, Gemini, Groq or another vision model."
tagline: "Turn receipt photos into structured JSON with vision LLMs."
description: "An open-source CLI, Python library and FastAPI service. It runs on your own API key with OpenAI, Gemini, Groq and other OpenAI-compatible providers."
# From pyproject.toml and PyPI at v0.5.0 (released 2026-12-12). Update on each release.
facts:
  - { label: "PyPI", value: "v0.5.0" }
  - { label: "Python", value: "3.11–3.15" }
  - { label: "License", value: "MIT" }
publishedAt: "2023-12-01"
updatedAt: "2026-12-21"
tags: [Python, OCR, Vision LLMs, FastAPI]
category: "Developer Tools"
githubLink: "https://github.com/bhimrazy/receipt-ocr"
liveLink: "https://receipt-ocr.bhimraj.com.np"
liveLabel: "Try the hosted app"
# Hosted-app banner from the README, assets/hosted-app-banner{,-light}.svg at c9336d5 (fetched 2026-12-21)
banner:
  src: "/projects/receipt-ocr/banner-dark.svg"
  lightSrc: "/projects/receipt-ocr/banner-light.svg"
  width: 1000
  height: 240
  alt: "ReceiptOCR, the hosted app: a sample receipt next to the fields read from it. Start free with 50 scans a month, no card needed."
  href: "https://receipt-ocr.bhimraj.com.np"
featured: true
---

## Overview

Receipt OCR turns a photo of a receipt into structured JSON: merchant, address, date, time, total and line items. It sends the image to a vision model through an OpenAI-compatible API, so it works with OpenAI, Gemini, Groq and others. You bring the API key.

It comes as a CLI, a Python library and a small FastAPI service. The repo also holds a separate Tesseract module that reads raw text without an LLM.

Prefer not to install anything? [ReceiptOCR](https://receipt-ocr.bhimraj.com.np) is a separate hosted app with a free plan.

## Quick start

Needs Python 3.11 or later and an API key.

```bash
pip install receipt-ocr
export OPENAI_API_KEY="your_openai_api_key_here"
receipt-ocr path/to/receipt.jpg
```

The model defaults to `gpt-6-luna`. Set `OPENAI_MODEL` to use another one.

Sample output for the repo's synthetic test receipt (values vary by model):

```json
{
  "merchant_name": "SAMPLE BAKERY",
  "merchant_address": "1 Demo Lane, Sampletown",
  "transaction_date": "2026-12-12",
  "transaction_time": "08:42",
  "total_amount": 13.5,
  "line_items": [
    { "item_name": "Sourdough", "item_quantity": 1, "item_price": 4.2 },
    { "item_name": "Croissant", "item_quantity": 2, "item_price": 2.5 },
    { "item_name": "Flat white", "item_quantity": 1, "item_price": 3.3 }
  ]
}
```

## Features

- Structured JSON from a receipt photo, with a default schema or your own
- Any OpenAI-compatible provider whose model accepts images: OpenAI, Gemini, Groq, or another endpoint set with `OPENAI_BASE_URL`
- A CLI, a Python API, and a FastAPI service with a Dockerfile
- A Tesseract module for raw text, with its own CLI and Docker service (in the repo, not the pip package)

## Providers

Set `OPENAI_API_KEY` to the provider's key, plus a base URL for anything other than OpenAI. The CLI also reads a `.env` file in the folder you run it from.

| Provider | `OPENAI_BASE_URL`                                          |
| -------- | ---------------------------------------------------------- |
| OpenAI   | (not needed)                                               |
| Gemini   | `https://generativelanguage.googleapis.com/v1beta/openai/` |
| Groq     | `https://api.groq.com/openai/v1`                           |

Model names change often. If a request fails with "model not found", check the provider's model list and set `OPENAI_MODEL`.

## Python

```python
from receipt_ocr.processors import ReceiptProcessor
from receipt_ocr.providers import OpenAIProvider

provider = OpenAIProvider()  # reads OPENAI_API_KEY and OPENAI_BASE_URL
processor = ReceiptProcessor(provider)

schema = {
    "merchant_name": "string",
    "total_amount": "number",
    "line_items": [{"item_name": "string", "item_price": "number"}],
}

# The model comes from OPENAI_MODEL unless you pass one
result = processor.process_receipt("path/to/receipt.jpg", schema)
```

`process_receipt` also takes `response_format_type`: `"json_object"` (the default), `"json_schema"` for structured outputs with a full JSON Schema, or `"text"` for providers that reject JSON mode.

## Web service

The FastAPI service in `app/` wraps the same processor. From a clone of the repo:

```bash
cp app/.env.example app/.env   # then set OPENAI_API_KEY
docker compose -f app/docker-compose.yml up

curl -X POST "http://localhost:8000/ocr/" -F "file=@images/receipt.jpg"
```

`POST /ocr/` takes a receipt image up to 5 MB and an optional `json_schema` form field. `GET /health` is a health check, and the interactive API docs are at `/docs`.

## How it works

The `receipt_ocr` package resizes the image to at most 1080 px on its longest side, sends it to the model with a prompt built from your schema, and parses the JSON in the reply.

![The Tesseract path in five steps: the original receipt photo, Canny edge detection, the receipt outline found, the cropped receipt, and the raw text Tesseract reads from it](/projects/receipt-ocr/tesseract-pipeline.webp)

The separate `tesseract_ocr` module takes the steps above: it finds the receipt's outline with OpenCV edge detection, crops and straightens it, and runs Tesseract on the result. It returns raw text, not JSON.

## Background

Receipt OCR started in December 2023 as a notebook experiment with Gemini. It has since grown into a CLI, a Python library and an API, released on [PyPI](https://pypi.org/project/receipt-ocr/).
