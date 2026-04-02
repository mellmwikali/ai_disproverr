"""
This module contains the code for loading the pretrained VideoMAE model for Deepfake detection
"""

import torch
from transformers import VideoMAEForVideoClassification, VideoMAEImageProcessor
from pathlib import Path

def load_video_model():
	"""Loads the VideoMAE-Large (32-frames) model from disk"""
	print("Initializing VideoMAE-Large...")

	BASE_DIR = Path(__file__).resolve().parents[1]
	model_dir = str(BASE_DIR / "final_models" / "video_model")

	try:
		# load processor (handles 224x224 and ImageNet normalization)
		processor = VideoMAEImageProcessor.from_pretrained(model_dir)
		# Load model
		model = VideoMAEForVideoClassification.from_pretrained(
			model_dir,
			local_files_only=True,
			torch_dtype=torch.float32
		)
		model.eval()
		print(f"VideoMAE-Large loaded. Frames required: {model.config.num_frames}")

		return {
			"model": model,
			"processor": processor,
			"num_frames": model.config.num_frames
		}
	except Exception as e:
		print(f"VideoMAE load failed: {e}")
		return None
