from django.apps import AppConfig
# import torch
import os
# from transformers import AutoTokenizer, AutoModelForSequenceClassification


class TextClassifierConfig(AppConfig):
    name = 'text_classifier'
    # model = None
    # tokenizer = None

    def ready(self):
        if os.environ.get('RUN_MAIN'):
            # Load model once when Django starts
            from .load_models import load_model
            load_model()

    # def ready(self):
    #     # prevent double-loading during runserver
    #     if os.environ.get('RUN_MAIN') == 'true':
    #         model_path = os.path.join('final_models', 'text_model')

    #         print("Loading DistilBERT Model...")

    #         # load the Tokenizer
    #         self.tokenizer = AutoTokenizer.from_pretrained(model_path)
    #         self.model = AutoModelForSequenceClassification.from_pretrained(model_path)

    #         self.model.eval()
    #         print("Text Model Loaded Successfully!")

    # def ready(self):
    #     run_main = os.environ.get('RUN_MAIN') == 'true'
    #     is_manage_py = "manage.py" in str(os.sys.argv)

    #     if run_main or not is_manage_py:
    #         print("Initializing Model...")
    #         model_path = os.path.join(os.path.dirname(__file__), '..', 'final_models', 'text_model')

    #         try:
    #             self.tokenizer = AutoTokenizer.from_pretrained(model_path)
    #             self.model = AutoModelForSequenceClassification.from_pretrained(model_path)
    #             self.model.eval()
    #             print("Model loaded and ready for inference")
    #         except Exception as e:
    #             print(f"Critical Error: Could not load model. {e}")