import torch
import torch.nn as nn
from torchvision import transforms, models
from PIL import Image
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
# print(BASE_DIR)

# globals loaded once at startup
models = None
device = None
transform = None
LABEL_NAMES = {0: "human", 1: "ai_generated"}


def load_image_model():
    global model, device, transform

    model_path = BASE_DIR / "final_models" / "image_model" / "best_ai_detector_model.pth"

    print(model_path)

    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

    model = models.resnet50(weights=None)

    in_features = model.fc.in_features
    model.fc = nn.Sequential(
        nn.Linear(in_features, 512),
        nn.ReLU(),
        nn.Dropout(0.5),
        nn.Linear(512, 2) # NUM_CLASSES=2
    )

    model.load_state_dict(torch.load(model_path, map_location=device))
    model.to(device)
    model.eval()

    transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
    ])

    print(f"Image model loaded from {model_path} on {device}")