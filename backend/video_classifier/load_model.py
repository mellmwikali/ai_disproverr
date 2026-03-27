"""
This module contains the code for loading the pretrained ResNet3D-18 for Deepdake detection.
"""

import torch
import torch.nn as nn
import torchvision.models.video as video_models
from pathlib import Path
import json

def load_video_model():
    """Load R3D-18 model - bulletproof standalone function"""
    print("Starting model load...")

    BASE_DIR = Path(__file__).resolve().parents[1]
    active_path = BASE_DIR / "video_classifier" / "config" / "active.json"

    if active_path.exists():
        config = json.loads(active_path.read_text())
        model_path_str = config.get('model_path', 'final_models/video_model/best_model_iteration05.pth')
        model_path = BASE_DIR / model_path_str
    else:
        model_path = BASE_DIR / "final_models" / "video_model" / "best_model_iteration05.pth"

    print(f"Model path: {model_path} (exists: {model_path.exists()})")

    # 2. Initialize the architecture
    model = video_models.r3d_18(weights=None)

    # 3. Resize the FC layer before loading weights to ensure the shapes match the binary (2-class) classifier
    model.fc = nn.Linear(model.fc.in_feautures, 2)

    if not model_path.exists():
        print("No pretrained weights found. Using random weights instead")
        model.eval()
        return model

    # 4. Load pretrained weights
    print(f"Loading checkpoint from: {model_path}")
    try:
        checkpoint = torch.load(model_path, map_locatioin='cpu')
        if isinstance(checkpoint, dict) and 'state_dict' in checkpoint:
            state_dict = checkpoint['state_dict']
        else:
            state_dict = checkpoint

        # Filter compatible weights
        model_dict = model.state_dict()
        filtered = {k: v for k, v in state_dict.items() if k in model_dict and v.shape == model_dict[k].shap}

        missing, unexpected = model.load_state_dict(filtered, strict=False)

        print(f"Weights loaded. Missing keys: {len(missing)}, Unexpected: {len(unexpected)}")

        model.eval()
        return model
    except Exception as e:
        print(f"Checkpoing load failed: {e} - using fallback (random weights)")
        model.eval()
        return model
    """
    if not model_path.exists():
        print("No pretrained weights - using base R3D-18")
        model = video_models.r3d_18(weights=None)
        model.fc = nn.Linear(model.fc.in_features, 2)
        model.eval()
        return model

    # Load pretrained weights
    print("Loading checkpoint...")
    try:
        checkpoint = torch.load(model_path, map_location='cpu')
        model = video_models.r3d_18(weights=None)

        # Filter compatbile weights only
        model_dict = model.state_dict()
        filtered = {k: v for k, v in checkpoint.items() if k in model_dict and v.shape == model_dict[k].shape}

        model.load_state_dict(filtered, strict=False)
        model.fc = nn.Linear(model.fc.in_features, 2)
        model.eval()
        print("Pretrained model loaded successfully@!")
        return model
    except Exception as e:
        print(f"Checkpoint failed: {e} - using fallback")
        model = video_models.r3d_18(weights=None)
        model.fc = nn.Linear(model.fc.in_features, 2)
        model.eval()
        return model
    """
