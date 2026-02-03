import torch
import torch.nn as nn
from torchvision import transforms, models
from PIL import Image
from pathlib import Path
import json
from pathlib import Path
from django.conf import settings
# import os
# import django

# os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ai_disprover.settings')
# django.setup()

# from image_classifier.models import BaselineModel   
from .models import BaselineModel   

BASE_DIR = Path(__file__).resolve().parents[1]
# print(BASE_DIR)

# globals loaded once at startup
model = None
device = None
transform = None
LABEL_NAMES = {0: "Human Generated", 1: "AI Generated"}


def load_image_model():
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

    # model = models.resnet50(weights=None)
    # in_features = model.fc.in_features
    # model.fc = nn.Sequential(
    #     nn.Linear(in_features, 512),
    #     nn.ReLU(),
    #     nn.Dropout(0.5),
    #     nn.Linear(512, 2) # NUM_CLASSES=2
    # )

    # model.load_state_dict(torch.load(model_path, map_location=device))
    # model.to(device)
    # model.eval()

    # transform = transforms.Compose([
    #     transforms.Resize((224, 224)),
    #     transforms.ToTensor(),
    #     transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
    # ])

    # print(f"Image model loaded from {model_path} on {device}")