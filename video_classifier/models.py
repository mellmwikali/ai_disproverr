from django.db import models

# Create your models here.
class VideoBaselineModel(models.Model):
    """Uneditable video baseline - shows original .pth hyperparameters"""
    name = models.CharField(max_length=100, default="Video Baseline")
    model_path = models.CharField(max_length=200)
    config_path = models.CharField(max_length=200)

    def save(self, *args, **kwargs):
        if not self.pk:
            self.model_path = "final_models/video_model/best_model_iteration05.pth"
            self.config_path = "final_models/video_model/config.json"
        super().save(*args, **kwargs)

class VideoTrainingConfig(models.Model):
    """Editable video hyperparameters -> active.json"""
    name = models.CharField(max_length=100, unique=True)
    is_active = models.BooleanField(default=False)
    config_file = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

class VideoDataset(models.Model):
    name = models.CharField(max_length=100, unique=True)
    zip_file = models.FileField(
        upload_to="video_datasets/",
        help_text="Zipped dataset with training_set/real/ training_set/fake/ and test_set/real/ test_set/fake/ inside",
    )
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name 