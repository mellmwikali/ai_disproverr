"""
This module contains the logic for initializing the VideoMAE model and its processor, ensuring
that the model weights, configuration, and image processing pipeline are loaded from the local
filesystem
"""

import torch
from transformers import VideoMAEForVideoClassification, VideoMAEImageProcessor
from pathlib import Path

def load_video_model():
	"""
    Loads the VideoMAE model and processor from disk based on the config.json

    Returns:
        A dictionary containing:
            - "model": The initialized VideoMAEForVideoClassification object.
            - "processor": The VideoMAEImageProcessor for frame normalization.
            - "num_frames": The integer number of frames (16) required by the model
        None: If the model loading process encounters an error
    """
	print("Initializing VideoMAE model...")

	BASE_DIR = Path(__file__).resolve().parents[1]
	model_dir = str(BASE_DIR / "final_models" / "video_model")

	try:
		# load processor (handles 224x224, 16 frames, and ImageNet normalization)
		processor = VideoMAEImageProcessor.from_pretrained(model_dir)

		# Load model
		model = VideoMAEForVideoClassification.from_pretrained(
			model_dir,
			local_files_only=True,
			torch_dtype=torch.float32
		)
		model.eval()

		print(f"VideoMAE loaded. Frames required: {model.config.num_frames}")

		return {
			"model": model,
			"processor": processor,
			"num_frames": model.config.num_frames
		}
	except Exception as e:
		print(f"VideoMAE load failed: {e}")
		return None
