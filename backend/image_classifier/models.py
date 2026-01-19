from django.db import models
from django.conf import settings
from pathlib import Path

# Create your models here.
# class ImageModelConfig(models.Model):
    # name = models.CharField(max_length=100, unique=True)
    # description = models.TextField(blank=True)
    # model_path = models.CharField(max_length=255, help_text="Relative path under final_models/image_model, e.g. best_ai_Detector_model.pth")
    # is_active = models.BooleanField(default=False)
    # created_at = models.DateTimeField(auto_now_add=True)
    # name = models.CharField(max_length=100)
    # model_path = models.CharField(max_length=255)
    # config_path = models.CharField(max_length=255, default=None)
    # is_active = models.BooleanField(default=False)
    # created_at = models.DateTimeField(auto_now_add=True)

    # class Meta:
    #     ordering = ["-created_at"]
    #     verbose_name_plural = "Image Model Configs"
    
    # def __str__(self):
    #     return f"{self.name} ({'ACTIVE' if self.is_active else 'inactive'})"

BASE_DIR = Path(settings.BASE_DIR)

# class TrainingConfig(models.Model):
#     name = models.CharField(max_length=100, unique=True)
#     is_active = models.BooleanField(default=False)
#     created_at = models.DateTimeField(auto_now_add=True)
#     config_file = models.CharField(max_length=100)

#     class Meta:
#         verbose_name = "Training Config"
#         verbose_name_plural = "Training Configs"

# class OriginalModel(models.Model):
#     """Uneditable baseline - shows original .pth training config"""
#     model_path = models.CharField(max_length=200, default="final_models/image_model/best_ai_detector_model.pth")
#     config_path = models.CharField(max_length=200, default="final_models/image_model/config.json")
#     is_baseline = models.BooleanField(default=True)

#     def save(self, *args, **kwargs):
#         if not OriginalModel.objects.exists():
#             super().save(*args, **kwargs)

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
            self.model_path = str(BASE_DIR / "backend" / "final_models" / "image_model" / "best_ai_detector_model.pth")
            self.config_path = str(BASE_DIR / "backend" / "final_models" / "image_model" / "config.json")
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
    name = models.CharField(max_length=100, unique=True)
    zip_file = models.FileField(
        upload_to="image_datasets/",
        help_text="Zipped dataset with training_set/real/ training_set/fake/ and test_set/real/ test_set/fake/ inside",
    )
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name        