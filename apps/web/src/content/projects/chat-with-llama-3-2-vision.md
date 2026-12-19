---
title: "Chat with Llama 3.2 Vision"
seoDescription: "Serve Meta's Llama 3.2 Vision multimodal LLM with LitServe: image understanding and visual question answering over a REST API, with a client script."
description: "Deploy Meta's Llama 3.2 Vision multimodal LLM with LitServe. Supports image understanding and visual question answering via a clean REST API."
publishedAt: "2024-09-25"
tags: [LitServe, Llama, Multimodal, LLM]
category: "Multimodal LLMs"
# Title card from the repo README, https://github.com/user-attachments/assets/efe4b2ef-2f02-4831-bf83-8ebd3732ebaf (fetched 2026-12-12)
image: "/projects/chat-with-llama-3-2-vision/cover.webp"
githubLink: "https://github.com/bhimrazy/chat-with-llama-3.2-vision"
liveLink: "https://lightning.ai/bhimrajyadav/studios/deploy-and-chat-with-llama-3-2-vision-multimodal-llm-using-litserve-lightning-fast-inference-engine"
---

## Overview

**Llama 3.2 Vision** is Meta's multimodal open model capable of image reasoning, captioning, and visual QA. This project deploys it using LitServe with minimal boilerplate.

## Get Started

```bash
pip install -r requirements.txt
python server.py   # LitServe API on localhost:8000
python client.py   # send image + prompt
```
