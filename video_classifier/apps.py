from django.apps import AppConfig
import torch
import torch.nn as nn
import torchvision.models.video as video_models
from pathlib import Path
from django.conf import settings
import json


class VideoClassifierConfig(AppConfig):
    name = 'video_classifier'

    def ready(self):
        """Load video model once when app starts"""
        BASE_DIR = Path(settings.BASE_DIR)

        # Load active config (json) 
        active_path = BASE_DIR / "video_classifier" / "config" / "active.json"

        if active_path.exists():
            config = json.loads(active_path.read_text())
            model_path = config.get('model_path', 'final_models/video_model/best_model_iteration05.pth')
        else:
            model_path = 'final_models/video_model/best_model_iteration05.pth'

        # if active_path.exists():
        #     config = json.loads(active_path.read_text())
        #     model_path = BASE_DIR / "final_models" / "video_model" / "best_model_iteration05.pth"
        # else:
        #     model_path = BASE_DIR / "final_models" / "video_model" / "best_model_iteration05.pth"
        
        # load model weights
        model_path = BASE_DIR / model_path
        if not model_path.exists():
            print(f"Video model not found: {model_path}")
            self.model = video_models.r3d_is(weights=None)
            self.model.fc = nn.Linear(self.model.fc.in_features, 2)
            self.model.eval()
            return
        
        # initialize R3D-18 + load weights
        self.model = video_models.r3d_18(weights=None)

        # load checkpoint (strict=False ignores fc layer mismatch)
        checkpoint = torch.load(model_path, map_location='cpu')
        self.model.load_state_dict(checkpoint, strict=False)

        # Replace fc layer with binary classification head
        self.model.fc = nn.Linear(self.model.fc.in_features, 2) # Real/Fake
        self.model.eval()

        # original_fc_features = self.model.fc.in_features
        # self.model.load_state_dict(torch.load(model_path, map_location='cpu'), strict=False)
        # self.model.fc = nn.Linear(original_fc_features, 2) # Real/Fake
        # self.model.eval()

        print(f"Video model loaded: {model_path}")