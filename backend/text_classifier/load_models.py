"""
This module contains the code for loading the HuggingFace transformer model to be used for making inference on the data sent to the text_classifier endpoint

Parameters:
    tokenizer: HuggingFace tokenizer that converts text into tokens
    model: The Huggingface finetuned text classifier
    device: Hardware target (GPU/CPU)
    MAX_LENGTH: Max input tokens
    LABEL_NAMES: Output mapping that converts model predictions to readable labels

Functions:
    load_active_model(): Loads the hyperparameters for the currently active model
    load_model(): Loads the model and its tokenizer
    reload_model(): Reloads model
"""

import torch
import os
from transformers import AutoTokenizer, AutoModelForSequenceClassification
import json
from pathlib import Path
from django.conf import settings
from .models import ModelConfig

# Point to the directory containing the trained model
MODEL_DIR = os.path.join(os.path.dirname(__file__), '..', 'final_models', 'text_model')

# Global variables - loaded once at startup
tokenizer = None
model = None
device = None
MAX_LENGTH = 512
LABEL_NAMES = {0: "Human Generated", 1: "AI Generated"}

def load_active_config():
    """Load hyperparameters/content settings from admin DB or defaults"""
    try:        
        # Get active model config
        active_config = ModelConfig.objects.first()
        if active_config:
            global LABEL_NAMES
            LABEL_NAMES = {
                0: active_config.config_json.get("label_0", "human"),
                1: active_config.config_json.get("label_1", "ai_generated"),
            }
    except Exception:
        pass    # use defaults if DB not ready yet
    return {
        "max_length": MAX_LENGTH,
        "label_names": LABEL_NAMES
    }

def load_model():
    """Load tokenizer and model"""
    global tokenizer, model, device

    
    # Set device (GPU if available, otherwise CPU)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"LOading model from {MODEL_DIR} on {device}...")

    # load tokenizer
    tokenizer = AutoTokenizer.from_pretrained(MODEL_DIR)
    # load model
    model = AutoModelForSequenceClassification.from_pretrained(MODEL_DIR)

    if model is not None and tokenizer is not None:
        return # already loaded, do nothing

    model.to(device)
    model.eval() # inference mode

    print("Model loaded successfully")

    # load an admin configs
    load_active_config()

# Optional: Function to reload if admin changes model
def reload_model():
    """Reload model/tokenizer (call from admin actions)."""
    global tokenizer, model, device
    if model:
        model.cpu() # Free GPU memory
        del model, tokenizer
        torch.cuda.empty_cache()
    load_model()