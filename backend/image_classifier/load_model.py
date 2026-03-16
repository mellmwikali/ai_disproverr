"""
A module that loads a PyTorch image classification model (ResNet50) making it globally available for fast inference requests

Parameters:
    model: The Pytorch neural network
    device: Hardware target (GPU/CPU)
    transform: Image processing pipeline (resizes/normalizes images for model input)
    LABEL_NAMES: Output mapping that converts model predictions to readable labels

Methods:
    load_image_model(): Loads the active Pytorch image classification model by reading model paths and config from the database, building a custom ResNet50 architecture, loading trained weights to GPU/CPU, and setting up image preprocessing transforms.
"""
import torch
import torch.nn as nn
from torchvision import transforms, models
from PIL import Image
from pathlib import Path
import json
from pathlib import Path
from django.conf import settings
  
from .models import BaselineModel   

BASE_DIR = Path(__file__).resolve().parents[1]

# globals loaded once at startup
model = None
device = None
transform = None
LABEL_NAMES = {0: "Human Generated", 1: "AI Generated"}


def load_image_model():
    """
    Loads the Pytorch model into memory
    """
    global model, device, transform

    active_config = BaselineModel.objects.get(is_active=True)
    config_path = BASE_DIR / active_config.config_path
    model_path = BASE_DIR / active_config.model_path

    print(f"Model path is: {model_path}")
    print(f"Config path is: {config_path}")

    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

    # Read architecture from active.json
    config = json.loads(config_path.read_text())
    arch = config['architecture']

    model_base = models.resnet50(weights=None)
    in_features = model_base.fc.in_features
    model_base.fc = nn.Sequential(
        nn.Linear(in_features, arch['fc_layers'][1]),
        nn.ReLU(),
        nn.Dropout(arch['dropout']),
        nn.Linear(arch['fc_layers'][1], arch['fc_layers'][2])
    )

    # load weights
    model_base.load_state_dict(torch.load(model_path, map_location=device))
    model_base.to(device)
    model_base.eval()

    # load transforms from config
    tconfig = config['transforms']
    transform = transforms.Compose([
        transforms.Resize(tuple(tconfig['resize'])),
        transforms.ToTensor(),
        transforms.Normalize(
            mean=config['transforms']['normalize']['mean'],
            std=config['transforms']['normalize']['std']
        )
    ])

    model = model_base
    print(f"Loaded {config['name']} from {model_path}")