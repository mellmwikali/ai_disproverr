"""
The Image classifier model admin interface

This module provides the logic for the image classifier admin interface which allows the admin to see the current model initial training parameters and provides them with the option to upload datasets that can be used to train the existing model through finetuning.
"""
from django.contrib import admin, messages
from django.conf import settings
from pathlib import Path
import json
from .models import BaselineModel, TrainingConfig, ImageDataset
import datetime
from django import forms
from django.http import HttpResponseRedirect
from django.shortcuts import render, redirect
from django.urls import path, reverse
from django.template.response import TemplateResponse
from django.core.exceptions import ValidationError
from django.core.validators import FileExtensionValidator
import rarfile
import zipfile

# Register your models here.
BASE_DIR = Path(settings.BASE_DIR)

@admin.register(ImageDataset)
class ImageDatasetAdmin(admin.ModelAdmin):
    """
    A django admin customization for the ImageDataset model that registers the model in the admin and defines the methods to be implemented for the model instances.

    Attributes:
        admin.ModelAdmin: A controller that defines how a Django model appears and behaves in the Django admin site
    
    Methods:
        formfield_for_dbfield(): Attaches a validator to the zip_file field to only allow .zip and .rar files
        validate_dataset_structure(): Checks whether the uploaded archive (ZIP or RAR) has the expected folder structure for the dataset
        save_model(): validates the structure of the imagedataset archive before saving to the database
        response_add(): Determines where Django admin redirects after successfully adding an object
        response_change(): Handles redirects based on the validation flag set in the save_model method when an object instance is edited
    """
    list_display = ("name", "zip_file", "created_at")
    list_filter = ['created_at']

    def formfield_for_dbfield(self, db_field, request, **kwargs):
        """
        Customizes how admin form is built for the ImageDataset model so that the zip_file field only accepts ZIP or RAR files

        Parameters:
            self: The admin configuration for the ImageDataset model
            db_field: The model field object Django is currently processing
            request: The current HTTP request object
            **kwargs: Dictionary of options that will be passed to the form field constructor
        """
        if db_field.name == 'zip_file':
            kwargs['validators'] = [FileExtensionValidator(allowed_extensions=['zip', 'rar'])]
        return super().formfield_for_dbfield(db_field, request, **kwargs)

    def validate_dataset_structure(self, zip_path):
        """
        Validate ZIP/RAR has correct training_set/real, training_set/fake/, test_set/real/, test_set/fake/
        
        Parameters:
            self: The admin class instance
            zip_path: filesystem path to the ZIP/RAR file
        
        Returns:
            Success/Failure with a message on the admin interface
        """
        try:
            if zip_path.suffix.lower() == '.zip':
                with zipfile.ZipFile(zip_path, 'r') as zf:
                    files = zf.namelist()
            elif zip_path.suffix.lower() == '.rar':
                with rarfile.RarFile(zip_path, 'r') as rf:
                    files = rf.namelist()
            else:
                raise ValidationError("Only ZIP and RAR files allowed")
            
            required_paths = [
                'datasets/training_set/Real/',
                'datasets/training_set/Fake/',
                'datasets/test_set/Real/',
                'datasets/test_set/Fake/'
            ]

            missing = [path for path in required_paths if not any(path in f for f in files)]

            if missing:
                return False, f"Missing folders: {', '.join(missing)}. Expected: datasets/training_set/[Real,Fake] and datasets/test_set/[Real,Fake]/"
            
            return True, "Valid structure"

        except Exception as e:
            return False, f"Invalid archive: Expected: datasets/training_set/[Real,Fake] and datasets/test_set/[Real,Fake]/"
    
    def save_model(self, request, obj, form, change):
        """
        Validates archive structure before saving - track validation state
        
        Parameters:
            self: The admin class instance
            request: Current HTTP request
            obj: The imageDataset instance about to be saved
            form: The admin form containing validated data
            change: True if editing existing object, False if adding new

        Returns:
            A success message confirming the dataset has been saved
        """
        self._validation_failed = False # Add instance variable

        if obj.zip_file:
            is_valid, message = self.validate_dataset_structure(Path(obj.zip_file.path))
            if not is_valid:
                messages.error(request, f"Dataset Invalid: {message}")
                self._validation_failed = True
                return  # block saved
        
        super().save_model(request, obj, form, change)
        messages.success(request, f"'{obj.name}' dataset saved successfully!")
    
    def response_add(self, request, obj, post_url_continue=None):
        """
        Control Django admin redirect after adding a new dataset. If validation failed, it sends the user back to the add form with no usccess message. Otherwise, it uses Django's normal success redirect behavior.

        Parameters:
            self: The admin class instance
            request:The current HTTP request
            obj: The newly created ImageDataset object
            post_url_continue: URL for "Save and Continue editing" button
        """
        if getattr(self, '_validation_failed', False):
            # Redirect back to ADD form (no success message)
            self._validation_failed = False # reset flag
            return HttpResponseRedirect(reverse('admin:image_classifier_imagedataset_add'))

        # Normal success redirect
        return super().response_add(request, obj, post_url_continue)
    
    def response_change(self, request, obj):
        """
        Controls where Django aDmin redirects after editing an existing dataset. IF validation fails, it sends the user back to the same edit form with no success message. Otherwise, it uses Django's normal success redirect behavior

        Parameters:
            self: The admin class instance
            request: Current HTTP request
            obj: The edited ImageDataset object
        """
        if getattr(self, '_validation_failed', False):
            self._validation_failed = False
            return HttpResponseRedirect(reverse('admin:image_Classifier_imagedataset_change', args=[obj.pk]))
        
        return super().response_change(request, obj)

@admin.register(BaselineModel)
class BaselineModelAdmin(admin.ModelAdmin):
    """
    A django admin customization for the BaselineModel model that contains the path to the currently in-use model together with the configuration file path and whether the model is active or not

    Parameters:
        admin.ModelAdmin: A controller that defines how a Django model appears and behaves in the Django admin site

    Methods:
        has_add_permission(): Determines whether the current user is allowed to create new model objects in the admin
        has_change_permission(): Determines whether the current user is allowed to edit existing model objects in the admin
        has_delete_permission(): Determines whether the current user is allowed to delete exisitng model objects in the admin
        config_name(): custom column for Django admin list view that reads a JSON config file and extracts/displays the name training parameter
        config_batch_size(): custom column for Django admin list view that reads a JSON config file and extracts/displays the batch_size training parameter
        config_learning_rate(): custom column for Django admin list view that reads a JSON config file and extracts/displays the learning_rate training parameter
        config_epochs(): custom column for Django admin list view that reads a JSON config file and extracts/displays the epochs training parameter
    """
    readonly_fields = ['name', 'config_name', 'config_batch_size', 'config_learning_rate', 'config_epochs']
    fields = readonly_fields

    def has_add_permission(self, request):
        """
        Completely disables the ADD button for the current model when set to False

        Parameters:
            self: the admin class instance
            request: the current HTTP request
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
    def has_delete_permission(self, request, obj=None):
        """
        Completely disables deletion for the current model in the Django admin when set to False

        Parameters:
            self: the admin class instance
            request: the current HTTP request
            obj: actual model instance being edited. If none, Django checks general change permission and if not none, it checks object-level permission
        """
        return False

    def config_name(self, obj):
        """
        Custom admin column that displays the model name
        """
        try:
            config = json.loads((BASE_DIR /obj.config_path).read_text())
            return config.get('name', 'original')
        except: return 'N/A'
    config_name.short_description = 'Config Name'

    def config_batch_size(self, obj):
        """
        Custom admin column that displays the model's original batch size used in training
        """
        try:
            config = json.loads((BASE_DIR / obj.config_path).read_text())
            return config.get('batch_size', 'N/A')
        except: return 'N/A'
    config_batch_size.short_description = 'Batch Size'

    def config_learning_rate(self, obj):
        """
        Custom admin column that displays the model's learning rate used in training
        """
        try:
            config = json.loads((BASE_DIR / obj.config_path).read_text())
            return config.get('learning_rate', 'N/A')
        except: return 'N/A'
    config_learning_rate.short_description = 'Learning Rate'

    def config_epochs(self, obj):
        """
        Custom admin column that displays the model's number of epochs used in training
        """
        try:
            config = json.loads((BASE_DIR / obj.config_path).read_text())
            return config.get('epochs', 'N/A')
        except: return 'N/A'
    config_epochs.short_description = 'Epochs'

class TrainingHyperparamForm(forms.ModelForm):
    """
    Custom Django admin form that overrides the default form fields for TrainingConfig model to provide pre-filled training hyperparameters with validation and styling

    Fields:
        batch_size (IntegerField): The batch size used to traing the model
        learning_rate (CharField): The set learning rate for the model
        epochs (IntegerField): The number of epochs used to train the model
    """
    batch_size = forms.IntegerField(initial=32, min_value=1, max_value=128, widget=forms.NumberInput(attrs={'class': 'vIntegerField'}))
    learning_rate = forms.CharField(max_length=20, initial='1e-4', widget=forms.TextInput(attrs={'class': 'vTextField'}))
    epochs = forms.IntegerField(initial=10, min_value=1, max_value=50, widget=forms.NumberInput(attrs={'class': 'vIntegerField'}))

    class Meta:
        model = TrainingConfig
        fields = ['name', 'is_active']

@admin.register(TrainingConfig)
class TrainingConfigAdmin(admin.ModelAdmin):
    """
    A Django admin customization for the TrainingConfig model that allows a user to edit the original hyperparameters used but stores them in a separate JSON file to be used for retraining purposes

    Methods:
        get_form(): Lets you customize or control the form class that the admin uses
        save_model(): Lets you control what happens when an object is saved
        config_summary()
    """
    form = TrainingHyperparamForm
    list_display = ['name', 'is_active', 'config_summary', 'created_at']
    list_filter = ['is_active', 'created_at']
    readonly_fields = ['config_file']
    fieldsets = (
        ('Basic', {'fields': ('name', 'is_active')}),
        ('Hyperparameters', {'fields': ('batch_size', 'learning_rate', 'epochs'), 'classes': ('wide',)}),
        ('Generated', {'fields': ('config_file',), 'classes': ('collapse',)}),
    )

    def get_form(self, request, obj=None, **kwargs):
        """
        customizes the admin form by dynamically setting default values for batch_size, learning_rate, and epochs fields by reading from different JSON config files depending on whether the user is adding a new config or editing and existing one

        Parameters:
            self: The TrainingConfigAdmin class instance
            request: Current HTTP request
            obj: model instance being edited (None for add form)
            **kwargs: Extra arguments passed to form construction
        """
        form_class = super().get_form(request, obj, **kwargs)

        # load correct config based on ADD vs Edit
        if request.resolver_match.url_name.endswith('add'):
            # ADD: baseline config.json
            config_path = BASE_DIR / "final_models" / "image_model" / "config.json"
        else:
            # Edit: active.json
            config_path = BASE_DIR / "image_classifier" / "config" / "active.json"
        
        try:
            config_data = json.loads(config_path.read_text())
            # override form fields defaults with real values
            form_class.base_fields['batch_size'].initial = int(config_data.get('batch_size', 32))
            form_class.base_fields['learning_rate'].initial = str(config_data.get('learning_rate', '1e-4'))
            form_class.base_fields['epochs'].initial = int(config_data.get('epochs', 10))
        except:
            pass # keep form defaults

        return form_class

    def save_model(self, request, obj, form, change):
        """
        Generates a JSON config file with training hyperpearameters when saving an "active" config, then deactivates all other configs to ensure only one is active at a time.

        Parameters:
            self: the admin class instance
            request: HTTP request (for user messages)
            obj: TrainingConfig instance being saved
            form: Validated form with cleaned data
            change: True if editing existing object, False if creating new
        """
        if obj.is_active:  # New config
            baseline_path = BASE_DIR / "final_models" / "image_model" / "config.json"
            try:
                base_config = json.loads(baseline_path.read_text())
            except:
                base_config = {}

            base_config.update({
                'batch_size': int(form.cleaned_data['batch_size']),
                'learning_rate': str(form.cleaned_data['learning_rate']),
                'epochs': int(form.cleaned_data['epochs']),
                'name': str(form.cleaned_data['name'])
            })

            config_dir = BASE_DIR / "image_classifier" / "config"
            config_file = config_dir / "active.json"
            config_file.write_text(json.dumps(base_config, indent=2))
            obj.config_file = str(config_file)

            messages.success(request, f"Config saved: {config_file.name}")
        
        if obj.is_active:
            TrainingConfig.objects.filter(is_active=True).exclude(id=obj.id).update(is_active=False)
        super().save_model(request, obj, form, change)
    
    def config_summary(self, obj):
        """
        Custom admin list column that reads the JSON config file from obj.config_file and shows a compact summary of key training hyperparameters

        Parameters:
            self: The admin class instance
            obj: The model instance
        """
        try:
            config = json.loads((BASE_DIR / obj.config_file).read_text())
            return f"B:{config['batch_size']} LR:{config['learning_rate']} E:{config['epochs']}"
        except:
            return "Missing"
    config_summary.short_description = "Hyperparameters"