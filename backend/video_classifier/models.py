from django.db import models
import zipfile
import rarfile
import tempfile
import shutil
import os
from django.core.exceptions import ValidationError
from django.core.validators import FileExtensionValidator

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
        validators=[FileExtensionValidator(allowed_extensions=['zip', 'rar'])],
        help_text="Zipped dataset with datasets/training/real/ datasets/training/fake/ and datasets/test/real/ datasets/test/fake/ inside",
    )
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name

    def get_archive(self, file_obj):
        """Open ZIP or RAR archive from file object or path"""
        temp_path = None

        try:
            # if it's a string path, use it directly
            if isinstance(file_obj, str):
                file_path = file_obj
            else:
                # it's an uploaded file object, save to temp file
                temp_file = tempfile.NamedTemporaryFile(delete=False, suffix='.tmp')
                temp_path = temp_file.name

                # copy uploaded file to temp location
                for chunk in file_obj.chunks():
                    temp_file.write(chunk)
                temp_file.close()

                file_path = temp_path
            
            # Determine archive type and return handler
            if file_obj.name.lower().endswith('.zip') if hasattr(file_obj, 'name') else file_path.lower().endswith('.zip'):
                archive = zipfile.ZipFile(file_path, 'r')
                archive._temp_path = temp_path  # store for cleanup
                return archive
            elif file_obj.name.lower().endswith('.rar') if hasattr(file_obj, 'name') else file_path.lower().endswith('.rar'):
                try:
                    archive = rarfile.RarFile(file_path, 'r')
                    archive._temp_path = temp_path  # store for cleanup
                    return archive
                except Exception as e:
                    if temp_path and os.path.exists(temp_path):
                        os.unlink(temp_path)
                    raise ValidationError(f"RAR support not available: {str(e)}")
            else:
                if temp_path and os.path.exists(temp_path):
                    os.unlink(temp_path)
                raise ValidationError("Only ZIP and RAR formats are supported")
        
        except Exception as e:
            if temp_path and os.path.exists(temp_path):
                os.unlink(temp_path)
            raise
    
    def validate_dataset_archive(self, file_obj):
        """Validate archive contains required folder structure"""
        required_dirs = [
            'datasets/training/real/',
            'datasets/training/fake/',
            'datasets/testing/real/',
            'datasets/testing/fake/',
        ]

        video_extensions = ('.mp4', '.avi', '.mov', '.mkv', '.webm')
        errors = []
        archive = None

        try:
            archive = self.get_archive(file_obj)
            file_list = archive.namelist()

            # Debug: Print first few entries
            print(f"Archive contains {len(file_list)} total entries")
            print("First 10 entries:", file_list[:10])

            # check required directories exist
            for required_dir in required_dirs:
                video_count = sum(
                    1 for name in file_list
                    if name.startswith(required_dir)
                    and not name.endswith('/')
                    and name.lower().endswith(video_extensions)
                )

                if video_count == 0:
                    errors.append(f"No video files found in {required_dir}")
            
            return {
                'is_valid': len(errors) == 0,
                'errors': errors,
                'total_files': len(file_list)
            }
        except zipfile.BadZipFile:
            return {'is_valid': False, 'errors': ['Invalid or corrupted ZIP file']}
        except rarfile.BadRarFile:
            return {'is_valid': False, 'errors': ['Invalid or corrupted RAR file']}
        except Exception as e:
            return {'is_valid': False, 'errors': [f'Validation error: {str(e)}']}
        finally:
            # Clean up temp file if it exists
            if archive:
                archive.close()
                if hasattr(archive, '_temp_path') and archive._temp_path and os.path.exists(archive._temp_path):
                    os.unlink(archive._temp_path)
    
    def clean(self):
        """Custom validation - check archive structure"""
        super().clean()

        # only alidate during fomr submission, not when file is already saved
        if self.zip_file and not self.pk:
            # File is being uploaded (nnot saved to disk yet)
            validation = self.validate_dataset_archive(self.zip_file)
            if not validation['is_valid']:
                error_msg = validation['errors'][0] if validation['errors'] else 'Invalid dataset format'
                raise ValidationError({'zip_file': error_msg})
    
    # def get_archive(self, file_obj):
    #     filename = file_obj if isinstance(file_obj, str) else file_obj.name

    #     if filename.lower().endswith('.zip'):
    #         return zipfile.ZipFile(file_obj, 'r')
    #     elif filename.lower().endswith('.rar'):
    #         try:
    #             return rarfile.RarFile(file_obj, 'r')
    #         except Exception as e:
    #             raise ValidationError(f"RAR support not available: {str(e)}")
    #     else:
    #         raise ValidationError("Only ZIP and RAR formats are supported")

    # def get_archive(self, file_path):
    #     if file_path.lower().endswith('.zip'):
    #         return zipfile.ZipFile(file_path, 'r')
    #     elif file_path.loer().endswith('.rar'):
    #         try:
    #             return rarfile.RarFile(file_path, 'r')
    #         except:
    #             raise ValidationError("RAR support not available")
    #     else:
    #         raise ValidationError("Only ZIP/RAR supported")

    # def get_archive(self, file_obj):
    #     if isinstance(file_obj, str):
    #         file_path = file_obj
    #     else:
    #         temp_file = tempfile.NamedTemporaryFile(delete=False, suffix='.zip')
    #         temp_path = temp_file.name
    #         temp_file.close()

    #         try:
    #             shutil.copyfileobj(file_obj, open(temp_path, 'wb'))
    #         except:
    #             os.unlink(temp_path)
    #             raise ValidationError("Cannot process uploaded file")
    #         file_path = temp_path
        
    #     if file_path.lower().endswith('.zip'):
    #         return zipfile.ZipFile(file_path, 'r')
    #     elif file_path.lower().endswith('.rar'):
    #         return rarfile.RarFile(file_path, 'r')
    #     else:
    #         raise ValidationError("Only ZIP/RAR supported")
        # if isinstance(file_obj, str):
        #     filename = file_obj
        #     file_to_open = file_obj
        # else:
        #     filename = file_obj.name
        #     file_to_open = file_obj
    
        # if filename.lower().endswith('.zip'):
        #     if isinstance(file_to_open, str):
        #         return zipfile.ZipFile(file_to_open, 'r')
        #     else:
        #         return zipfile.ZipFile(file_to_open, 'r')
        # elif filename.lower().endswith('.rar'):
        #     try:
        #         if isinstance(file_to_open, str):
        #             return rarfile.RarFile(file_to_open, 'r')
        #         else:
        #             return rarfile.RarFile(file_to_open, 'r')
        #     except Exception as e:
        #         raise ValidationError("Rar support not available: {str(e)}")
        # else:
        #     raise ValidationError("Only ZIP and RAR supported")

    
    # def validate_dataset_archive(self, file_obj):
    #     required_dirs = [
    #         'datasets/training/real/',
    #         'datasets/training/fake/',
    #         'datasets/testing/real/',
    #         'datasets/testing/fake/',
    #     ]

    #     errors = []
    #     temp_path = None
    #     video_extensions = ('.mp4', '.avi', '.mov', '.mkv', '.webm')

    #     try:
    #         with self.get_archive(file_obj) as archive:
    #             file_list = archive.namelist()

    #             for required_dir in required_dirs:
    #                 if not any(required_dir in name for name in file_list):
    #                     errors.append(f'Missing: {required_dir}')
                
    #             for required_dir in required_dirs:
    #                 video_count = sum(1 for name in file_list if name.startswith(required_dir) and name.lower().endswith(video_extensions))

    #                 if video_count == 0:
    #                     errors.append(f'No videos in {required_dir}')
                
    #             return {
    #                 'is_valid': len(errors) == 0,
    #                 'errors': errors,
    #                 'total_files': len(file_list)
    #             }
    #     except Exception as e:
    #         return {'is_valid': False, 'errors': [f'Error: {str(e)}']}
    #     finally:
    #         if temp_path and os.path.exists(temp_path):
    #             os.unlink(temp_path)

    # def validate_dataset_archive(self, file_obj):
    #     """Validate ZIP contains required folder structure"""
    #     required_dirs = [
    #         'datasets/training/real/',
    #         'datasets/training/fake/',
    #         'datasets/testing/real/',
    #         'datasets/testing/fake/',
    #     ]

    #     video_extensions = ('.mp4', '.avi', '.mov', '.mkv', '.webm')
    #     errors = []
    #     try:
    #         if isinstance(file_obj, str):
    #             archive = self.get_archive(open(file_obj, 'rb'))
    #         else:
    #             archive = self.get_archive(file_obj)

    #         with archive as arch:
    #             file_list = arch.namelist()

    #             # Check required directories exist
    #             for required_dir in required_dirs:
    #                 if not any(required_dir in name for name in file_list):
    #                     # raise ValidationError(
    #                     #     f'Missing required directory: {required_dir}. '
    #                     #     f'Expected: datasets/training/real/, datasets/training/fake/, '
    #                     #     f'Expected: datasets/test/real/, datasets/test/fake/, '
    #                     # )
    #                     errors.append(f'Missing: {required_dir}')
                
    #             # Check each directory is not empty
    #             for required_dir in required_dirs:
    #                 video_count = sum(1 for name in file_list if name.startswith(required_dir) and not name.endswith('/') and name.lower().endswith(video_extensions))
    #                 if video_count == 0:
    #                     # raise ValidationError(f'No video files found in {required_dir}')
    #                     errors.append(f'No videos in {required_dir}')
                
    #             return {
    #                 'is_valid': len(errors) == 0,
    #                 'errors': errors,
    #                 'total_files': len(file_list)
    #             }
                
    #             # print(f"Dataset validation passed: {len(archive.namelist())} files")
    #     except zipfile.BadZipFile:
    #         # raise ValidationError("Invalid ZIP file")
    #         return {'is_valid': False, 'errors': ['Invalid ZIP file']}
    #     except Exception as e:
    #         # raise ValidationError(f"Dataset validation failed: {str(e)}")
    #         return{'is_valid': False, 'errors': [f'ZIP error (Upload correctly formatted datasets as described below) {str(e)}']}
    
    # def clean(self):
    #     """Custom validation - check ZIP structure on save"""
    #     super().clean()
    #     if self.zip_file:
    #         validation = self.validate_dataset_archive(self.zip_file.path)
    #         # self.is_valid = validation['is_valid']
    #         if not validation['is_valid']:
    #             # store first error as field error for admin
    #             error_msg = validation['errors'][0] if validation['errors'] else 'Invalid dataset format'
    #             raise ValidationError({
    #                 'zip_file': error_msg
    #             })