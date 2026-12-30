---
title: "RF-DETR Object Detection API"
seoTitle: "RF-DETR object detection API with LitServe"
seoDescription: "Serve Roboflow's RF-DETR object detection model as a REST API with LitServe. Post an image, get back labels, confidence scores and boxes as JSON."
tagline: "Post an image, get back what is in it and where."
description: "A REST API for Roboflow's RF-DETR object detection model, served with LitServe. It returns labels, scores and boxes."
# From rfdetr-object-detection/requirements.txt and LICENSE in litserve-examples at d841020.
# Python range: what the pinned packages resolve for on Linux; CI runs 3.12.
facts:
  - { label: "Model", value: "rfdetr 1.4.1" }
  - { label: "Python", value: "3.10–3.13" }
  - { label: "License", value: "Apache-2.0" }
# First commit of the folder, 2025-03-30
publishedAt: "2025-03-30"
updatedAt: "2026-12-29"
tags: [LitServe, Object Detection, Computer Vision, Python]
category: "Computer Vision & Medical AI"
order: 6
# Title card from the repo README, https://github.com/user-attachments/assets/9079e257-a48c-46c1-883e-49516624982e (fetched 2026-12-12)
image: "/projects/rf-detr-object-detection/cover.webp"
githubLink: "https://github.com/bhimrazy/litserve-examples/tree/main/rfdetr-object-detection"
# Studio link left out: it was in a redirect loop on 2026-12-29. Put it back once it loads.
# liveLink: "https://lightning.ai/bhimrajyadav/studios/deploy-rf-detr-a-sota-real-time-object-detection-model-using-litserve"
---

## Overview

[RF-DETR](https://github.com/roboflow/rf-detr) is an object detection model from Roboflow, based on a transformer. This project serves the Base model, trained on the 80 everyday object classes in COCO, behind one HTTP endpoint.

You send an image. You get back a list of objects, each with a name, a confidence score and a box.

## Quick start

```bash
git clone https://github.com/bhimrazy/litserve-examples.git
cd litserve-examples/rfdetr-object-detection
pip install -r requirements.txt
python server.py
```

In a second terminal, from the same folder:

```bash
curl -X POST http://localhost:8000/predict -F "request=@sample.jpeg"
```

The first two objects it finds in that sample photo, with the numbers rounded:

```json
{
  "detections": [
    {
      "class_id": 47,
      "class_name": "cup",
      "confidence": 0.943,
      "bbox": [474.7, 886.4, 642.9, 1131.2]
    },
    {
      "class_id": 62,
      "class_name": "chair",
      "confidence": 0.935,
      "bbox": [532.6, 677.1, 720.1, 979.7]
    }
  ]
}
```

`bbox` is left, top, right, bottom, in pixels of the image you sent.

To see the boxes drawn on the image, use the client:

```bash
python client.py --image sample.jpeg
```

It saves `sample_annotated.jpg` next to the original.

## How it works

The server is one small file. It loads the model once at startup, turns each upload into an RGB image, runs the model, and turns the result into JSON. LitServe handles the HTTP side.

## Limits

- One image per request, with no batching.
- It knows the COCO classes only. To find anything else you would need your own trained weights.
- It is fixed to `rfdetr` 1.4.1. Newer releases exist.
- There is no authentication, so add your own before you put it online.

This is one of the [LitServe Examples](/projects/litserve-examples). A nightly job installs it, starts the server and runs the sample image on CPU.
