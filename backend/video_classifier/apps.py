"""
A module that defines a class that loads the app configurations into memory when the server starts but only once during normal web requests
"""

from django.apps import AppConfig
import os
from .load_model import load_video_model


class VideoClassifierConfig(AppConfig):
    """
    The class that defines the configurations for the app
    
    Parameter:
        name: internal Django identifier for the app

    Methods:
        ready(): Runs custom startup code when Django initializes the app
    """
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