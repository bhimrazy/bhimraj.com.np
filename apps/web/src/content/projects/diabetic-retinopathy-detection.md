---
title: "Diabetic Retinopathy Detection"
seoTitle: "Diabetic retinopathy detection with PyTorch Lightning"
seoDescription: "A PyTorch Lightning pipeline that sorts retinal photos from the Kaggle EyePACS dataset into five diabetic retinopathy grades, with parallel preprocessing and pretrained backbones."
tagline: "Sort retinal photos into five diabetic retinopathy grades with transfer learning."
description: "A PyTorch Lightning pipeline for the Kaggle EyePACS dataset: parallel download and preprocessing, pretrained backbones, TensorBoard tracking and a Gradio demo."
# From conf/config.yaml and LICENSE at 6db33a0.
facts:
  - { label: "Dataset", value: "EyePACS (Kaggle)" }
  - { label: "Backbone", value: "DenseNet-169" }
  - { label: "License", value: "MIT" }
publishedAt: "2024-03-29"
tags: [PyTorch, Medical Imaging, Transfer Learning, Gradio]
category: "Computer Vision & Medical AI"
order: 4
# Title card from the repo README, https://github.com/bhimrazy/diabetic-retinopathy-detection/assets/46085301/bb45b4cf-9441-435f-819a-176226e1ac00 (fetched 2026-12-21)
image: "/projects/diabetic-retinopathy-detection/cover.webp"
githubLink: "https://github.com/bhimrazy/diabetic-retinopathy-detection"
liveLink: "https://lightning.ai/bhimrajyadav/studios/diabetic-retinopathy-detection-utilizing-multiprocessing-for-processing-large-datasets-and-transfer-learning-to-fine-tune-deep-learning-models"
---

## Overview

Diabetic retinopathy is damage to the retina caused by diabetes, and finding it early helps prevent vision loss. This project trains an image classifier that sorts retinal (fundus) photos into the five grades used by the Kaggle EyePACS dataset: no DR, mild, moderate, severe and proliferative DR.

The work is mostly in the data and training pipeline: getting a large image dataset, shipped as many split archives, downloaded, cropped and split quickly, then fine-tuning pretrained vision models on it with PyTorch Lightning.

It is a research and learning project, not a medical device, and it has not been validated for clinical use.

## Pipeline

1. **Download.** One script fetches the competition's split archives with the Kaggle CLI as parallel background jobs; a second merges and extracts them.
2. **Crop and resize.** Each photo is cropped to the retina by thresholding away the black border, padded to a square and resized to 512 × 512. The images are processed across a thread pool, 32 workers by default.
3. **Split.** A stratified 80/20 train and validation split with a fixed seed, saved as CSV files.
4. **Train.** A LightningModule with settings in a Hydra config, logged to TensorBoard, with checkpoints on the best validation loss.
5. **Demo.** A Gradio app loads the checkpoint and shows a confidence for each grade.

![A retinal photo before and after preprocessing: the original with its wide black border, and the cropped and padded 512 × 512 version](/projects/diabetic-retinopathy-detection/preprocessing.webp)

## Model and training

The backbone's ImageNet weights are frozen, and a new classifier head is trained on top: two linear layers with ReLU and dropout. The defaults in `conf/config.yaml`:

| Setting   | Default                                                    |
| --------- | ---------------------------------------------------------- |
| Backbone  | DenseNet-169, pretrained on ImageNet                       |
| Input     | 224 × 224, with small affine, colour jitter and flip       |
| Optimiser | AdamW, learning rate 3e-4, reduced when validation stalls  |
| Epochs    | Up to 20, with early stopping on validation loss           |
| Imbalance | Class-weighted cross-entropy, or a weighted sampler        |

A model factory swaps in other backbones by name: DenseNet-121, 161 and 201, ResNet-50, 101 and 152, and ViT-B/16 and B/32. Training logs validation loss, accuracy and quadratic weighted kappa, the metric the Kaggle competition was scored on.

## Try it

- **Lightning Studio:** the [Studio](https://lightning.ai/bhimrajyadav/studios/diabetic-retinopathy-detection-utilizing-multiprocessing-for-processing-large-datasets-and-transfer-learning-to-fine-tune-deep-learning-models) has the dataset prepared, so you can duplicate it and start training.
- **Demo:** a [Gradio app on Hugging Face Spaces](https://bhimrazy-diabetic-retinopathy-detection.hf.space) takes a retinal photo and returns a confidence for each grade.
- **Locally:** from a clone of the [repo](https://github.com/bhimrazy/diabetic-retinopathy-detection), with Python 3.9 to 3.12 (the pinned packages have no 3.13 builds) and about 100 GB of free disk. The download needs a [Kaggle API key](https://www.kaggle.com/docs/api) and the competition's rules accepted on Kaggle.

```bash
pip install -r requirements.txt opencv-python-headless matplotlib

# Download the parts, then merge and extract them
bash scripts/download-dr-dataset.sh
(cd data && bash ../scripts/merge_and_extract.sh)

# Crop, split and train
PYTHONPATH=. python scripts/crop_and_resize.py \
  --src data/diabetic-retinopathy-dataset/train \
  --dest data/diabetic-retinopathy-dataset/resized/train
python scripts/split_dataset.py
python train.py
tensorboard --logdir logs/
```

## Citation

The code is archived on Zenodo with the DOI [10.5281/zenodo.15362035](https://doi.org/10.5281/zenodo.15362035), which covers all versions, and the repo has a `CITATION.cff`.
