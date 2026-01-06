from django.db import models
import json

# Create your models here.
class ModelConfig(models.Model):
    name = models.CharField(max_length=100)
    learning_rate = models.FloatField(default=2e-5)
    batch_size = models.IntegerField(default=16)
    num_epochs = models.IntegerField(default=5)
    config_json = models.JSONField(default=dict, blank=True)    # flexible extra params

    def __str__(self):
        return self.name

class Dataset(models.Model):
    name = models.CharField(max_length=100)
    csv_file = models.FileField(upload_to='datasets/')
    uploaded_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name
    
# class ContentType(models.Model):
#     name = models.CharField(max_length=50, unique=True) # e.g. "text", "csv", "json"
#     max_length = models.IntegerField(default=512)
#     supported = models.BooleanField(default=True)

#     def __str__(self):
#         return self.name