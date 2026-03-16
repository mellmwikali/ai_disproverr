"""This module contains the code for the video classification model Django admin interface"""

from django.contrib import admin
from django import forms
from .models import VideoTrainingConfig, VideoBaselineModel, VideoDataset
import json
from pathlib import Path
from django.contrib import messages

BASE_DIR = Path(__file__).resolve().parents[1]

# Register your models here.
class VideoHyperparamForm(forms.ModelForm):
    """A ModelForm that adds custom video training fields beyond the model's database fields"""
    clip_len = forms.IntegerField(initial=16, min_value=8, max_value=32)
    frame_size = forms.IntegerField(initial=112, min_value=64, max_value=224)
    batch_size = forms.IntegerField(initial=8, min_value=1, max_value=16)
    learning_rate = forms.CharField(max_length=20, initial="0.0001")
    epochs = forms.IntegerField(initial=5, min_value=1, max_value=20)

    class Meta:
        model = VideoTrainingConfig
        fields = ['name', 'is_active']

@admin.register(VideoBaselineModel)
class VideoBaselineModelAdmin(admin.ModelAdmin):
    readonly_fields = ['name', 'config_clip_len', 'config_frame_size', 'config_batch_size', 'config_lr', 'config_epochs']
    exclude = ['model_path', 'config_path']

    def has_add_permission(self, request):
        """
        Completely disables the ADD button for the current model when set to False

        Parameters:
            self: the admin class instance
            request: the current HTTP request
        """
        return False
    def has_delete_permission(self, request, obj=None):
        """
        Completely disables deletion for the current model in the Django admin when set to False

        Parameters:
            self: the admin class instance
            request: the current HTTP request
            obj: actual model instance being edited. If none, Django checks general change permission and if not none, it checks object-level permission
        """
        return False
    def has_change_permission(self, request, obj=None):
        """
        Completely disables editing for the current model in the Django admin when set to False

        Parameters:
            self: the admin class instance
            request: the current HTTP request
            obj: actual model instance being edited. If none, Django checks general change permission and if not none, it checks object-level permission
        """
        return False
    def config_clip_len(self, obj):
        """
        Django admin column that reads clip_len from each config's JSON file and shows it in the table. Fas back to 16 if JSON missing/corrupted

        Parameters:
            self - VideoTrainingConfigAdmin instance
            obj - Single VideoTrainingConfig row
        """
        try:
            config = json.loads((BASE_DIR / obj.config_path).read_text())
            return config.get('clip_len', 16)
        except: return 16
    config_clip_len.description = 'Clip Length'

    def config_frame_size(self, obj):
        """
        Django admin column that reads frame_size from each config's JSON file and displays it in the table. Falls back to 112 if the file is missing/corrupt
        """
        try:
            config = json.loads((BASE_DIR / obj.config_path).read_text())
            return config.get('frame_size', 112)
        except:
            return 112
    config_frame_size.short_description = 'Frame Size'

    def config_batch_size(self, obj):
        """
        Django admin column that reads batch_size from each config's JSON file and displays it in the table. Falls back to 8 if the file is missing/corrupt
        """
        try:
            config = json.loads((BASE_DIR / obj.config_path).read_text())
            return config.get('batch_size', 8)
        except:
            return 8
    config_batch_size.short_description = 'Batch Size'

    def config_lr(self, obj):
        """
        Django admin column that reads learning_rate from each config's JSON file and displays it in the table. Falls back to 0.0001 if file is missing/corrupt
        """
        try:
            config = json.loads((BASE_DIR / obj.config_path).read_text())
            return config.get('learning_rate', '0.0001')
        except:
            return '0.0001'
    config_lr.short_description = 'Learning Rate'

    def config_epochs(self, obj):
        """
        Django admin column that reads epochs from each config's JSON file and displays it in the table. Falls back to 5 if the file is missing/corrupt
        """
        try:
            config = json.loads((BASE_DIR / obj.config_path).read_text())
            return config.get('epochs', 5)
        except:
            return 5
    config_epochs.short_description = 'Epochs'

@admin.register(VideoTrainingConfig)
class VideoTrainingConfigAdmin(admin.ModelAdmin):
    """
    A Django admin that pre-populates froms from JSON configs and auto-generates active.json when saving active configs.

    Methods:
        get_form(): Lets you customize or control the form class that the admin uses
        save_model(): Lets you control what happens when an object is saved
    """
    form = VideoHyperparamForm

    def get_form(self, request, obj=None, **kwargs):
        """
        A form pre-population that loads current config values into the admin form fields

        Parameters:
            self: The TrainingConfigAdmin class instance
            request: Current HTTP request
            obj: model instance being edited (None for add form)
            **kwargs: Extra arguments passed to form construction
        """
        form_class = super().get_form(request, obj, **kwargs)

        # Load baseline for ADD, active.json for EDIT
        if request.resolver_match.url_name.endswith('add'):
            config_path = BASE_DIR / "final_models" / "video_model" / "config.json"
        else:
            config_path = BASE_DIR / "video_classifier" / "config" / "active.json"

        try:
            config_data = json.loads(config_path.read_text())
            form_class.base_fields['clip_len'].initial = config_data.get('clip_len', 16)
            form_class.base_fields['frame_size'].initial = config_data.get('frame_size', 112),
            form_class.base_fields['batch_size'].initial = config_data.get('batch_size', 8)
            form_class.base_fields['learning_rate'].initial = str(config_data.get('learning_rate', '0.0001'))
            form_class.base_fields['epochs'].initial = config_data.get('epochs', 5)
        except:
            pass
        return form_class
    
    def save_model(self, request, obj, form, change):
        """
        Auto generates actve.json when admin saves a config with is_active=True, merging form hyperparameters with baseline config

        Parameters:
            self: the admin class instance
            request: HTTP request (for user messages)
            obj: TrainingConfig instance being saved
            form: Validated form with cleaned data
            change: True if editing existing object, False if creating new
        """
        if obj.is_active:
            # Load video baseline + override
            baseline_path = BASE_DIR / "final_models" / "video_model" / "config.json"
            base_config = json.loads(baseline_path.read_text())

            base_config.update({
                'clip_len': form.cleaned_data['clip_len'],
                'frame_size': form.cleaned_data['frame_size'],
                'batch_size': form.cleaned_data['batch_size'],
                'learning_rate': str(form.cleaned_data['learning_rate']),
                'epochs': form.cleaned_data['epochs'],
                'name': form.cleaned_data['name']
            })

            # save to active.json
            config_dir = BASE_DIR / "video_classifier" / "config"
            active_path = config_dir / "active.json"
            active_path.write_text(json.dumps(base_config, indent=2))

            # Single active enforcement
            VideoTrainingConfig.objects.filter(is_active=True).exclude(id=obj.id).update(is_active=False)
            messages.success(request, f"Video active.json updated!")
        
        super().save_model(request, obj, form, change)

class VideoDatasetForm(forms.ModelForm):
    """
    This is a Django admin form for VideoDataset that validates ZIPRAR uploads with strict structure checking before saving to database.

    Methods:
        clean_zip_file(): Custom form validation for zip_file field that checks file extension + dataset structure before allowing save
    """
    class Meta:
        model = VideoDataset
        fields = '__all__'
    
    def clean_zip_file(self):
        zip_file = self.cleaned_data.get('zip_file')
        if zip_file:
            if not zip_file.name.lower().endswith(('.zip', '.rar')):
                raise forms.ValidationError(
                    "Please upload ZIP (.zip) or RAR (.rar) files only"
                )

            from .models import VideoDataset
            temp_dataset = VideoDataset()
            validation = temp_dataset.validate_dataset_archive(zip_file)

            if not validation['is_valid']:
                error_messages = '\n'.join(f". {error}" for error in validation['errors'])
                raise forms.ValidationError(
                    f"Dataset structure validation failed:n{error_messages}"
                )
        return zip_file

@admin.register(VideoDataset)
class VideoDatasetAdmin(admin.ModelAdmin):
    """
    A Django admin for validated video dataset uploads with readonly protection and inline validation

    Methods:
        archive_type(): Django admin list_display column
        get_readonly_fields(): Dynamically locks zip_file on Edit to prevent accidental dataset replacement
    """
    form = VideoDatasetForm
    list_display = ['name', 'zip_file', 'created_at']
    list_filter = ['created_at']
    readonly_fields = ['created_at']
    fieldsets = (
        ('Dataset Info', {
            'fields': ('name', 'description')
        }),
        ('ZIP File', {
            'fields': ('zip_file',),
            'description': """
                <strong>Supported formats:</strong> ZIP (.zip) or RAR (.rar)<br>
                <strong>Required structure:</strong><br>
                - datasets/training/real/ (videos: .mp4, .avi, .mov, .mkv) <br>
                - datasets/training/fake/ <br>
                - datasets/testing/real/ <br>
                - datasets/testing/fake/ <br>
            """
        }),
        ('Validation', {
            'fields': ('created_at',),
            'classes': ('collapse',)
        })
    )

    def archive_type(self, obj):
        if obj.zip_file:
            return obj.zip_file.name.split('.')[-1].upper()
        return '-'
    archive_type.short_description = 'Type'

    def get_readonly_fields(self, request, obj=None):
        """Make zip_file readonly after creation to prevent accidental changes"""
        if obj: # Editing existing object
            return self.readonly_fields + ['zip_file']
        return self.readonly_fields