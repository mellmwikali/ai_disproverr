from django.db import models
import zipfile
import rarfile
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
        validators=[
            lambda f: f.name.lower().endswith(('.zip', '.rar'))
        ],
        help_text="Zipped dataset with datasets/training/real/ datasets/training/fake/ and datasets/test/real/ datasets/test/fake/ inside",
    )
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name
    
    def get_archive(self, file_path):
        if file_path.lower().endswith('.zip'):
            return zipfile.ZipFile(file_path, 'r')
        elif file_path.lower().endswith('.rar'):
            try:
                return rarfile.RarFile(file_path, 'r')
            except:
                raise ValidationError("Rar support not available - use ZIP")
        else:
            raise ValidationError("Only ZIP and RAR supported")
    
    def clean(self):
        """Custom validation - check ZIP structure on save"""
        super().clean()
        if self.zip_file:
            validation = self.validate_dataset_zip(self.zip_file.path)
            # self.is_valid = validation['is_valid']
            if not validation['is_valid']:
                # store first error as field error for admin
                error_msg = validation['errors'][0] if validation['errors'] else 'Invalid dataset format'
                raise ValidationError({
                    'zip_file': error_msg
                })
    
    def validate_dataset_archive(self, file_obj):
        """Validate ZIP contains required folder structure"""
        required_dirs = [
            'datasets/training/real/',
            'datasets/training/fake/',
            'datasets/testing/real/',
            'datasets/testing/fake/',
        ]

        video_extensions = ('.mp4', '.avi', '.mov', '.mkv', '.webm')
        errors = []
        try:
            if isinstance(file_obj, str):
                archive = self.get_archive(open(file_obj, 'rb'))
            else:
                archive = self.get_archive(file_obj)

            with archive as arch:
                file_list = arch.namelist()

                # Check required directories exist
                for required_dir in required_dirs:
                    if not any(required_dir in name for name in file_list):
                        # raise ValidationError(
                        #     f'Missing required directory: {required_dir}. '
                        #     f'Expected: datasets/training/real/, datasets/training/fake/, '
                        #     f'Expected: datasets/test/real/, datasets/test/fake/, '
                        # )
                        errors.append(f'Missing: {required_dir}')
                
                # Check each directory is not empty
                for required_dir in required_dirs:
                    video_count = sum(1 for name in file_list if name.startswith(required_dir) and not name.endswith('/') and name.lower().endswith(video_extensions))
                    if video_count == 0:
                        # raise ValidationError(f'No video files found in {required_dir}')
                        errors.append(f'No videos in {required_dir}')
                
                return {
                    'is_valid': len(errors) == 0,
                    'errors': errors,
                    'total_files': len(file_list)
                }
                
                # print(f"Dataset validation passed: {len(archive.namelist())} files")
        except zipfile.BadZipFile:
            # raise ValidationError("Invalid ZIP file")
            return {'is_valid': False, 'errors': ['Invalid ZIP file']}
        except Exception as e:
            # raise ValidationError(f"Dataset validation failed: {str(e)}")
            return{'is_valid': False, 'errors': [f'ZIP error (Upload correctly formatted datasets as described below) {str(e)}']}