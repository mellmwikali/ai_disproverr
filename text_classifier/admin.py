from django.contrib import admin
from django.urls import path
from pathlib import Path
from django.http import JsonResponse
from .models import ModelConfig, Dataset
import json
from .load_models import reload_model

# Register your models here.
@admin.register(ModelConfig)
class ModelConfigAdmin(admin.ModelAdmin):
    list_display = ['name', 'learning_rate', 'batch_size', 'num_epochs']
    list_editable = ['learning_rate', 'batch_size', 'num_epochs']

    actions = ['apply_config']

    def apply_config(self, request, queryset):
        for config in queryset:
            # save config to JSON file
            config_data = {
                'learning_rate': config.learning_rate,
                'batch_size': config.batch_size,
                'num_epochs': config.num_epochs,
                **config.config_json
            }
            current_file = Path(__file__).resolve()
            current_dir = current_file.parent
            data_file = current_dir / "configs" / "active.json"
            with open(data_file, 'w') as f:
                json.dump(config_data, f)
            self.message_user(request, f"Applied config: {config.name}")
            # Reload MODEL Here: updates MAX_LENGTH, LABEL_NAMES from this config
            reload_model()
    apply_config.short_description = "Apply selected config to model"

@admin.register(Dataset)
class DatasetAdmin(admin.ModelAdmin):
    list_display = ['name', 'csv_file', 'uploaded_at']
    actions = ['retrain_model']

    def retrain_model(self, request, queryset):
        for dataset in queryset:
            # Trigger retraining with this CSV
            pass
        self.message_user(request, "Retraining started with selected datasets")

# @admin.register(ContentType)
# class ContentTypeAdmin(admin.ModelAdmin):
#     list_display = ['name', 'max_length', 'supported']
#     list_editable = ['max_length', 'supported']