from django.db import models
from django.conf import settings
from pathlib import Path

BASE_DIR = Path(settings.BASE_DIR)

class BaselineModel(models.Model):
    """Original .pth training parameters"""
    name = models.CharField(max_length=100, default="Original Baseline")
    model_path = models.CharField(max_length=200)
    config_path = models.CharField(max_length=200)
    is_active = models.BooleanField(default=False)

    class Meta:
        verbose_name = "Baseline Model"
        verbose_name_plural = "Baseline Models"
    
    def save(self, *args, **kwargs):
        if not self.pk:
            BASE_DIR = Path(__file__).resolve().parents[1]
            self.model_path = str(BASE_DIR / "final_models" / "image_model" / "best_ai_detector_model.pth")
            self.config_path = str(BASE_DIR / "final_models" / "image_model" / "config.json")
            super().save(*args, **kwargs)
    
    def __str__(self):
        return self.name

class TrainingConfig(models.Model):
    """Editable hyperparams -> generates JSON -> Trains finetuned model"""
    name = models.CharField(max_length=100, unique=True)
    is_active = models.BooleanField(default=False)
    config_file = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Training Config"

class ImageDataset(models.Model):
    """Model for uploading the datasets for retraining purposes"""
    name = models.CharField(max_length=100, unique=True)
    zip_file = models.FileField(
        upload_to="image_datasets/",
        help_text="Zipped dataset with training_set/real/ training_set/fake/ and test_set/real/ test_set/fake/ inside",
    )
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name        