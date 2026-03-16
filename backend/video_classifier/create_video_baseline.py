"""
A onetime setup script that creates the initial training parameters file as the video model was created as a .pth rather than a safetensors file hence, there is need to recreate the initial configuration file to use as a baseline
"""

from pathlib import Path
import json


BASE_DIR = Path(__file__).resolve().parents[1]
# print(BASE_DIR)

video_config = {
    "model_architecture": "r3d_18",
    "num_classes": 2,
    "clip_len": 16,
    "frame_size": 112,
    "batch_size": 8,
    "learning_rate": 0.0001,
    "epochs": 5,
    "optimizer": "Adam",
    "loss": "CrossEntropyLoss",
    "input_format": "CHTW",
    "pretrained_weights": "R3D_18_Weights.DEFAULT",
    "name": "Deepfake 3D CNN Baseline",
    "model_path": "final_models/video_model/best_model_iteration05.pth"
}

config_dir = BASE_DIR / "final_models" / "video_model"
(config_dir / "config.json").write_text(json.dumps(video_config, indent=2))
print(f"Video Baseline config: {config_dir / 'config.json'}")