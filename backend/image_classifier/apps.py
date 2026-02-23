"""
A module that defines a class that loads the app configurations into memory when the server starts but only once during normal web requests
"""

from django.apps import AppConfig
import os


class ImageClassifierConfig(AppConfig):
    """
    The class that defines the configurations for the app
    
    Parameter:
        name: internal Django identifier for the app

    Methods:
        ready(): Runs custom startup code when Django initializes the app
    """
    name = 'image_classifier'


    def ready(self):
        """Loads the image model"""
        if os.environ.get('RUN_MAIN'):
            from .load_model import load_image_model
            load_image_model()