"""This module contains all the code used to customize the admin interface for the text classifer model aand the associated datasets"""

from django.contrib import admin
from pathlib import Path
from .models import ModelConfig, Dataset
import json
from .load_models import reload_model

# Register your models here.
@admin.register(ModelConfig)
class ModelConfigAdmin(admin.ModelAdmin):
    """
    This class contains all the code for the Model admin interface that lets admins edit training hyperparameters inline and apply the selected configs to generate active.json and reload the Machine Leraning model in memory

    Methods:
        apply_config(): Applies configurations defined in the ModelAdin class and applies them to the admin form fields.
    """
    list_display = ['name', 'learning_rate', 'batch_size', 'num_epochs']
    list_editable = ['learning_rate', 'batch_size', 'num_epochs']

    actions = ['apply_config']

    def apply_config(self, request, queryset):
        """
        Takes selected ModelConfig rows, merges their hyperparameters into JSON, overwrites the active.json file in the config folder, shows success message, and reloads the Machine Learning model in memory.

        Parameters:
            self - ModelConfigAdmin instance
            request - Current admin HTTP request
            queryset - List of selected ModelConfig objects
        """
        for config in queryset:
            # save config to JSON file
            config_data = {
                'learning_rate': config.learning_rate,
                'batch_size': config.batch_size,
                'num_epochs': config.num_epochs,
                **config.config_json
            }
            BASE_DIR = Path(__file__).resolve().parents[1]
            configs_dir = BASE_DIR / "text_classifier" / "configs"
            data_file = configs_dir / "active.json"
            with open(data_file, 'w') as f:
                json.dump(config_data, f)
            self.message_user(request, f"Applied config: {config.name}")
            # Reload MODEL Here: updates MAX_LENGTH, LABEL_NAMES from this config
            reload_model()
    apply_config.short_description = "Apply selected config to model"

@admin.register(Dataset)
class DatasetAdmin(admin.ModelAdmin):
    """
    Django admin interface for Dataset model that shows datasets in a table and provides a "Retrain model" bulk action
    """
    list_display = ['name', 'csv_file', 'uploaded_at']
    actions = ['retrain_model']

    def retrain_model(self, request, queryset):
        """
        Django admin bulk action placeholder that loops through selected Dataset objects and would trigger retraining for each

        Parameters:
            self - DatasetAdmin instance
            request - current admin HTTP request
            queryset - List of selected Dataset objects
        """
        for dataset in queryset:
            # Trigger retraining with this CSV
            pass
        self.message_user(request, "Retraining started with selected datasets")
