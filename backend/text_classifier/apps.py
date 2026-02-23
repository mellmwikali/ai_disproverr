"""
A module that defines a class that loads the app configurations into memory when the server starts but only once during normal web requests
"""

from django.apps import AppConfig
import os


class TextClassifierConfig(AppConfig):
    """
    The class that defines the configurations for the app
    
    Parameter:
        name: internal Django identifier for the app

    Methods:
        ready(): Runs custom startup code when Django initializes the app
    """
    name = 'text_classifier'

    def ready(self):
        if os.environ.get('RUN_MAIN'):
            # Load model once when Django starts
            from .load_models import load_model
            load_model()