from django.db import models
import zipfile
import os
from django.core.exceptions import ValidationError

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
    
    def __str__(self):
        return self.name

class VideoTrainingConfig(models.Model):
    """Editable video hyperparameters -> active.json"""
    name = models.CharField(max_length=100, unique=True)
    is_active = models.BooleanField(default=False)
    config_file = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name

class VideoDataset(models.Model):
    name = models.CharField(max_length=100, unique=True)
    zip_file = models.FileField(
        upload_to="video_datasets/",
        help_text="Zipped dataset with training/real/ training/fake/ and test/real/ test/fake/ inside",
    )
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name
    
    def clean(self):
        """Custom validation - check ZIP structure on save"""
        super().clean()
        if self.zip_file:
            validation = self.validate_dataset_zip(self.zip_file.path)
            self.is_valid = validation['is_valid']
            if not self.is_valid:
                # store first error as field error for admin
                raise ValidationError({
                    'zip_file': [validation['errors'][0] if validation['errors'] else 'Invalid dataset format']
                })
    
    def validate_dataset_zip(self, zip_path):
        """Validate ZIP contains required folder structure"""
        required_dirs = [
            'training/real/',
            'training/fake/',
            'test/real/',
            'test/fake/',
        ]

        errors = []
        try:
            with zipfile.ZipFile(zip_path, 'r') as zip_ref:
                file_list = zip_ref.namelist()

                # Check required directories exist
                for required_dir in required_dirs:
                    if not any(required_dir in name for name in zip_ref.namelist()):
                        raise ValidationError(
                            f'Missing required directory: {required_dir}. '
                            f'Expected: training/real/, training/fake/, '
                            f'Expected: test/real/, test/fake/, '
                        )
                
                # Check each directory is not empty
                for required_dir in required_dirs:
                    video_count = sum(1 for name in zip_ref.namelist() if name.startswith(required_dir) and name.lower().endswith(('.mp4', '.avi', '.mov')))
                    if video_count == 0:
                        raise ValidationError(f'No video files found in {required_dir}')
                
                return {
                    'is_valid': len(errors) == 0,
                    'errors': errors,
                    'total_files': len(file_list)
                }
                
                # print(f"Dataset validation passed: {len(zip_ref.namelist())} files")
        except zipfile.BadZipFile:
            # raise ValidationError("Invalid ZIP file")
            return {'is_valid': False, 'errors': ['Invalid ZIP file']}
        except Exception as e:
            # raise ValidationError(f"Dataset validation failed: {str(e)}")
            return{'is_valid': False, 'errors': ['ZIP error (Upload correctly formatted datasets as described below)']}