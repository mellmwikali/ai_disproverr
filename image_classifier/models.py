from django.db import models

# Create your models here.
class ImageModelConfig(models.Model):
    # name = models.CharField(max_length=100, unique=True)
    # description = models.TextField(blank=True)
    # model_path = models.CharField(max_length=255, help_text="Relative path under final_models/image_model, e.g. best_ai_Detector_model.pth")
    # is_active = models.BooleanField(default=False)
    # created_at = models.DateTimeField(auto_now_add=True)
    name = models.CharField(max_length=100)
    model_path = models.CharField(max_length=255)
    config_path = models.CharField(max_length=255, default=None)
    is_active = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name_plural = "Image Model Configs"
    
    def __str__(self):
        return f"{self.name} ({'ACTIVE' if self.is_active else 'inactive'})"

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