---
title: "3D Lung Tumour Segmentation"
seoTitle: "3D lung tumour segmentation with MONAI (unfinished)"
seoDescription: "An unfinished PyTorch Lightning and MONAI pipeline for 3D lung tumour segmentation on the Medical Segmentation Decathlon. What works and what needs fixing."
tagline: "An unfinished training pipeline for finding lung tumours in CT scans."
description: "A PyTorch Lightning and MONAI training pipeline for 3D CT scans. It ran in 2024, but the model is not useful yet."
# From conf/config.yaml, src/model.py and LICENSE at c92b38b.
facts:
  - { label: "Dataset", value: "MSD Task06 Lung" }
  - { label: "Model", value: "MONAI 3D U-Net" }
  - { label: "Status", value: "Unfinished" }
  - { label: "License", value: "MIT" }
publishedAt: "2022-04-24"
updatedAt: "2026-12-29"
tags: [PyTorch, MONAI, Medical Imaging, Segmentation]
category: "Computer Vision & Medical AI"
order: 8
githubLink: "https://github.com/bhimrazy/lung-tumours-segmentation"
# Studio link left out: it was in a redirect loop on 2026-12-29. Put it back once it loads.
# liveLink: "https://lightning.ai/bhimrajyadav/studios/empowering-3d-lung-tumour-segmentation-with-monai"
---

## Overview

This project trains a 3D U-Net to mark lung tumours in CT scans, using the lung task from the [Medical Segmentation Decathlon](http://medicaldecathlon.com/).

It is not finished. The pipeline ran end to end in April 2024, but the model did not learn to find tumours. One saved checkpoint has a validation Dice score of 0.04, where 1 is a perfect match. The other has no valid score. It is a learning project and not for clinical use.

## Pipeline

1. **Load.** MONAI downloads the dataset and splits it into training and validation sets with a fixed seed.
2. **Prepare.** Each scan is limited to an intensity window, cropped, resampled to 1.5 × 1.5 × 2 mm and resized to 128 × 128 × 128.
3. **Train.** A 3D U-Net in a LightningModule, with Dice loss, AdamW and a cosine learning rate schedule. Settings are in a Hydra config.
4. **Track.** TensorBoard logs, early stopping, and the two best checkpoints by validation loss.

## Run it

The dataset download is about 9 GB.

```bash
git clone https://github.com/bhimrazy/lung-tumours-segmentation.git
cd lung-tumours-segmentation
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt tensorboard
python train.py
```

## What needs fixing

- The model has one output channel, but the loss is set up for one channel per class. MONAI then skips the softmax step, so the loss sees raw scores.
- The Dice score is also computed on raw scores instead of a yes or no mask.
- Resizing every scan to 128³ can shrink a small tumour to almost nothing.
- There is no inference API yet. The files for one are in the repo, but they are empty.
