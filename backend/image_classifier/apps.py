from django.apps import AppConfig
import os


class ImageClassifierConfig(AppConfig):
    name = 'image_classifier'


    def ready(self):
        if os.environ.get('RUN_MAIN'):
            from .load_model import load_image_model
            load_image_model()