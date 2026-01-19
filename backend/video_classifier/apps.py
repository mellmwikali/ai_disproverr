from django.apps import AppConfig
# import torch
# import torch.nn as nn
# import torchvision.models.video as video_models
# from pathlib import Path
# from django.conf import settings
# import json
# import sys
import os
from .load_model import load_video_model


class VideoClassifierConfig(AppConfig):
    name = 'video_classifier'
    model = None

    def ready(self):
        """Load video model once when app starts"""
        if os.environ.get('RUN_MAIN') != 'true':
            print("Skipping model load in reloader process")
            return
        
        try:
            self.model = load_video_model()
            print(f"VideoClassifier ready: {self.model is not None}")
        except Exception as e:
            print(f"Model init failed: {e}")
            self.model = None
        # if not hasattr(settings, 'ALLOWED_HOSTS'):
        #     return
        
        # management_commands = ['makemigrations', 'migrate', 'collectstatic', 'check', 'test']
        # if any(cmd in sys.argv for cmd in management_commands): return

        # if not os.environ.get('RUN_MAIN'): return

        # self._model_loaded = True

        # BASE_DIR = Path(settings.BASE_DIR)

        # Load active config (json) 
        # active_path = BASE_DIR / "video_classifier" / "config" / "active.json"

        # if active_path.exists():
        #     config = json.loads(active_path.read_text())
        #     model_path = config.get('model_path', 'final_models/video_model/best_model_iteration05.pth')
        # else:
        #     model_path = 'final_models/video_model/best_model_iteration05.pth'

        # if active_path.exists():
        #     config = json.loads(active_path.read_text())
        #     model_path = BASE_DIR / "final_models" / "video_model" / "best_model_iteration05.pth"
        # else:
        #     model_path = BASE_DIR / "final_models" / "video_model" / "best_model_iteration05.pth"
        
        # load model weights
        # model_path = BASE_DIR / model_path
        # if not model_path.exists():
        #     print(f"Video model not found: {model_path}")
        #     self.model = video_models.r3d_18(weights=None)
        #     self.model.fc = nn.Linear(self.model.fc.in_features, 2)
        #     self.model.eval()
        #     return

        # print(f"Loading video model: {model_path}")
        
        # checkpoint = torch.load(model_path, map_location='cpu')
        # self.model = video_models.r3d_18(weights=None)

        # model_dict = self.model.state_dict()
        # filtered_state_dict = {k: v for k, v in checkpoint.items() if k in model_dict and v.shape == model_dict[k].shape}

        # self.model.load_state_dict(filtered_state_dict, strict=False)
        # self.model.fc = nn.Linear(self.model.fc.in_features, 2)
        # self.model.eval()

        # for name, param in checkpoint.items():
        #     if name in model_dict and param.shape == model_dict[name].shape:
        #         filtered_state_dict[name] = param
        
        # model.load_state_dict(filtered_state_dict, strict=False)

        # model.fc = nn.Linear(model.fc.in_features, 2)
        # model.eval()

        # self.model = model
        # print("Video model loaded successfully")
        
        # initialize R3D-18 + load weights
        # self.model = video_models.r3d_18(weights=None)

        # load checkpoint (strict=False ignores fc layer mismatch)
        # checkpoint = torch.load(model_path, map_location='cpu')
        # self.model.load_state_dict(checkpoint, strict=False)

        # Replace fc layer with binary classification head
        # self.model.fc = nn.Linear(self.model.fc.in_features, 2) # Real/Fake
        # self.model.eval()

        # original_fc_features = self.model.fc.in_features
        # self.model.load_state_dict(torch.load(model_path, map_location='cpu'), strict=False)
        # self.model.fc = nn.Linear(original_fc_features, 2) # Real/Fake
        # self.model.eval()

        # print(f"Video model loaded: {model_path}")