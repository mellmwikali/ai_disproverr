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
    list_display = ("name", "zip_file", "created_at")
    list_filter = ['created_at']

    def formfield_for_dbfield(self, db_field, request, **kwargs):
        if db_field.name == 'zip_file':
            kwargs['validators'] = [FileExtensionValidator(allowed_extensions=['zip', 'rar'])]
        return super().formfield_for_dbfield(db_field, request, **kwargs)

    def validate_dataset_structure(self, zip_path):
        """Validate ZIP/RAR has correct training_set/real, training_set/fake/, test_set/real/, test_set/fake/"""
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
            # if missing:
            #     raise ValidationError(
            #         f"Missing required folders: {', '.join(missing)}. "
            #         "Expected: datasets/training_set/{Real,Fake} and datasets/test_set/{Real,Fake}/"
            #     )
            # return True
        except Exception as e:
            return False, f"Invalid archive: Expected: datasets/training_set/[Real,Fake] and datasets/test_set/[Real,Fake]/"
            # raise ValidationError(f"Invalid archive: {str(e)}")
    
    def save_model(self, request, obj, form, change):
        """Validate before saving - track validation state"""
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
        """Control redirect after ADD - No success message if validation failed"""
        if getattr(self, '_validation_failed', False):
            # Redirect back to ADD form (no success message)
            self._validation_failed = False # reset flag
            return HttpResponseRedirect(reverse('admin:image_classifier_imagedataset_add'))

        # Normal success redirect
        return super().response_add(request, obj, post_url_continue)
    
    def response_change(self, request, obj):
        """Same for CHANGE view"""
        if getattr(self, '_validation_failed', False):
            self._validation_failed = False
            return HttpResponseRedirect(reverse('admin:image_Classifier_imagedataset_change', args=[obj.pk]))
        
        return super().response_change(request, obj)

    #  def save_model(self, request, obj, form, change):
    #     """Validated dataset structure before saving to DB"""
    #     if obj.zip_file:    # only validate if file uploaded
    #         is_valid, message = self.validate_dataset_structure(Path(obj.zip_file.path))
    #         if not is_valid:
    #             messages.error(request, f"Dataset invalid: {message}")
    #             return
            
    #     super().save_model(request, obj, form, change)
    #     messages.success(request, f"'{obj.name}' dataset saved successfully!")

@admin.register(BaselineModel)
class BaselineModelAdmin(admin.ModelAdmin):
    readonly_fields = ['name', 'model_path', 'config_name', 'config_batch_size', 'config_learning_rate', 'config_epochs']
    fields = readonly_fields

    def has_add_permission(self, request): return False
    def has_change_permission(self, request, obj=None): return False
    def has_delete_permission(self, request, obj=None): return False

    def config_name(self, obj):
        try:
            config = json.loads((BASE_DIR /obj.config_path).read_text())
            return config.get('name', 'original')
        except: return 'N/A'
    config_name.short_description = 'Config Name'

    def config_batch_size(self, obj):
        try:
            config = json.loads((BASE_DIR / obj.config_path).read_text())
            return config.get('batch_size', 'N/A')
        except: return 'N/A'
    config_batch_size.short_description = 'Batch Size'

    def config_learning_rate(self, obj):
        try:
            config = json.loads((BASE_DIR / obj.config_path).read_text())
            return config.get('learning_rate', 'N/A')
        except: return 'N/A'
    config_learning_rate.short_description = 'Learning Rate'

    def config_epochs(self, obj):
        try:
            config = json.loads((BASE_DIR / obj.config_path).read_text())
            return config.get('epochs', 'N/A')
        except: return 'N/A'
    config_epochs.short_description = 'Epochs'

class TrainingHyperparamForm(forms.ModelForm):
    batch_size = forms.IntegerField(initial=32, min_value=1, max_value=128, widget=forms.NumberInput(attrs={'class': 'vIntegerField'}))
    learning_rate = forms.CharField(max_length=20, initial='1e-4', widget=forms.TextInput(attrs={'class': 'vTextField'}))
    epochs = forms.IntegerField(initial=10, min_value=1, max_value=50, widget=forms.NumberInput(attrs={'class': 'vIntegerField'}))

    class Meta:
        model = TrainingConfig
        fields = ['name', 'is_active']
    
    # def __init__(self, *args, **kwargs):
    #     super().__init__(*args, **kwargs)
    #     # Load baseline defaults for add
    #     baseline_path = BASE_DIR / "final_models" / "image_model" / "config.json"
    #     try:
    #         baseline = json.loads(baseline_path.read_text())
    #         self.fields['batch_size'].initial = baseline.get('batch_size', 32)
    #         self.fields['learning_rate'].initial = baseline.get('learning_rate', '1e-4')
    #         self.fields['epochs'].initial = baseline.get('epochs', 10)
    #     except:
    #         pass

@admin.register(TrainingConfig)
class TrainingConfigAdmin(admin.ModelAdmin):
    form = TrainingHyperparamForm
    list_display = ['name', 'is_active', 'config_summary', 'created_at']
    list_filter = ['is_active', 'created_at']
    readonly_fields = ['config_file']
    fieldsets = (
        ('Basic', {'fields': ('name', 'is_active')}),
        ('Hyperparameters', {'fields': ('batch_size', 'learning_rate', 'epochs'), 'classes': ('wide',)}),
        ('Generated', {'fields': ('config_file',), 'classes': ('collapse',)}),
    )

    # def get_changeform_initial_data(self, request):
    #     initial = super().get_changeform_initial_data(request)

    #     # Add baseline defaults
    #     if request.resolver_match.url_name.endswith('add'):
    #         baseline_path = BASE_DIR / "final_models" / "image_model" / "config.json"
    #         try:
    #             baseline = json.loads(baseline_path.read_text())
    #             initial.update({
    #                 'batch_size': baseline.get('batch_size', 32),
    #                 'learning_rate': baseline.get('learning_rate', '1e-4'),
    #                 'epochs': baseline.get('epochs', 10),
    #             })
    #         except:
    #             pass
    #     else:
    #         # Edit active.json values
    #         active_path = BASE_DIR / "image_classifier" / "config" / "active.json"
    #         try:
    #             active_config = json.loads(active_path.read_text())
    #             initial.update({
    #                 'batch_size': active_config.get('batch_size', 32),
    #                 'learning_rate': active_config.get('learning_rate', '1e-4'),
    #                 'epochs': active_config.get('epochs', 10),
    #             })
    #         except:
    #             pass
        
    #     return initial

    def get_form(self, request, obj=None, **kwargs):
        """Dynamically set initial values for custom fields"""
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
        try:
            config = json.loads((BASE_DIR / obj.config_file).read_text())
            return f"B:{config['batch_size']} LR:{config['learning_rate']} E:{config['epochs']}"
        except:
            return "Missing"
    config_summary.short_description = "Hyperparameters"

# class TrainingHyperparamsForm(forms.Form):
#     name = forms.CharField(max_length=100, label="Config Name")
#     batch_size = forms.IntegerField(initial=32, min_value=1, max_value=128)
#     learning_rate = forms.CharField(max_length=20, initial="1e-4")
#     epochs = forms.IntegerField(initial=10, min_value=1, max_value=50)

# @admin.register(OriginalModel)
# class OriginalModelAdmin(admin.ModelAdmin):
#     """uneditable baseline config display"""
#     # readonly_fields = [''model_path_display', 'config_display'']
#     readonly_fields = ['baseline_name', 'baseline_batch_size', 'baseline_learning_rate', 'baseline_epochs']
#     fields = readonly_fields

#     def has_add_permission(self, request):
#         return False
    
#     def has_delete_permission(self, request, obj=None):
#         return False
    
#     def baseline_name(self, obj):
#         """Original config name"""
#         config_path = BASE_DIR / obj.config_path
#         try:
#             config = json.loads(config_path.read_text())
#             return config.get('name', 'Original Training')
#         except:
#             return 'Original Training'
#     baseline_name.short_description = 'Config Name'

#     def baseline_batch_size(self, obj):
#         """Original batch size"""
#         config_path = BASE_DIR / obj.config_path
#         try:
#             config = json.loads(config_path.read_text())
#             return config.get('batch_size', 32)
#         except:
#             return 32
#     baseline_batch_size.short_description = 'Batch Size'

#     def baseline_learning_rate(self, obj):
#         """Original learning rate"""
#         config_path = BASE_DIR / obj.config_path
#         try:
#             config = json.loads(config_path.read_text())
#             return config.get('learning_rate', '1e-4')
#         except:
#             return '1e-4'
#     baseline_learning_rate.short_description = 'Learning Rate'

#     def baseline_epochs(self, obj):
#         """Original epochs"""
#         config_path = BASE_DIR / obj.config_path
#         try:
#             config = json.loads(config_path.read_text())
#             return config.get('epochs', 10)
#         except:
#             return 10
#     baseline_epochs.short_description = 'Epochs'

    # def config_display(self, obj):
    #     try:
    #         config_path = BASE_DIR / obj.config_path
    #         config = json.loads(config_path.read_text())
    #         return f"""
    #             <strong>Baseline Config (from original training):</strong><br>
    #             - Batch Size: {config.get('batch_size', 'N/A')}<br>
    #             - Learning Rate: {config.get('learning_rate', 'N/A')}<br>
    #             - Epochs: {config.get('epochs', 'N/A')}
    #         """
    #     except:
    #         return "Config.json not found"
    # config_display.short_description = "Original Training Config"
    # config_display.allow_tags = True

# @admin.register(TrainingConfig)
# class TrainingConfigAdmin(admin.ModelAdmin):
#     list_display = ['name', 'is_active', 'config_summary', 'created_at']
#     list_filter = ['is_active', 'created_at']

#     def get_changeform_initial_data(self, request):
#         """Provides initial data for the ADD form only"""
#         initial = super().get_changeform_initial_data(request)
#         baseline_path = BASE_DIR / "final_models" / "image_model" / "config.json"

#         try:
#             baseline = json.loads(baseline_path.read_text())
#             initial.update({
#                 'batch_size': baseline.get('batch_size', 32),
#                 'learning_rate': baseline.get('learning_rate', '1e-4'),
#                 'epochs': baseline.get('epochs', 10),
#             })
#         except:
#             pass
#         return initial

#     def get_form(self, request, obj=None, **kwargs):
#         return super().get_form(request, obj, **kwargs)
#         # form_class = super().get_form(request, obj, **kwargs)

#         # if obj is None:
#         #     # Load baseline defaults
#         #     baseline_path = BASE_DIR / "final_models" / "image_model" / "config.json"
#         #     try:
#         #         baseline = json.loads(baseline_path.read_text())
#         #         initial = {
#         #             'batch_size': baseline.get('batch_size', 32),
#         #             'learning_rate' : baseline.get('learning_rate', '1e-4'),
#         #             'epochs': baseline.get('epochs', 10),
#         #         }
#         #     except:
#         #         defaults = {}

#         #     class WrappedForm(form_class):
#         #         def __init__(self, *args, **inner_kwargs):
#         #             if 'initial' in inner_kwargs:
#         #                 inner_kwargs['initial'].update(defaults)
#         #             else:
#         #                 inner_kwargs['initial'] = defaults.copy()
#         #             super().__init__(*args, **inner_kwargs)
            
#         #     return WrappedForm
    
#     def save_model(self, request, obj, form, change):
#         if not change:
#             baseline_path = BASE_DIR / "final_models" / "image_model" / "config.json"
#             try:
#                 base_config = json.loads(baseline_path.read_text())
#             except:
#                 base_config = {}
            
#             # 2. Override ONLY Hyperparams
#             hyperparams = {
#                 'batch_size': form.cleaned_data['batch_size'],
#                 'learning_rate': form.cleaned_data['learning_rate'],
#                 'epochs': form.cleaned_data['epochs'],
#             }
#             base_config.update(hyperparams)
#             base_config['name'] = form.cleaned_data['name']

#             # 3. Save to Unique config file
#             config_dir = BASE_DIR / "imaage_classifier" / "config"
#             config_file = config_dir / "active.json"

#             config_file.write_text(json.dumps(base_config, indent=2))
#             obj.config_file = str(config_file)

#             messages.success(request, f"'{obj.name}' saved -> {config_file}")
        
#         super().save_model(request, obj, form, change)
    
#     def config_summary(self, obj):
#         try:
#             config = json.loads((BASE_DIR / obj.config_file).read_text())
#             return f"B:{config['batch_size']} | LR:{config['learning_rate']} | E{config['epochs']}"
#         except:
#             return "Config missing"
#     config_summary.short_description = "Hyperparameters"

#     def response_change(self, request, obj):
#         if obj.is_active:
#             TrainingConfig.objects.filter(is_active=True).exclude(id=obj.id).update(is_active=False)
#             messages.success(request, f"'{obj.name}' is onow ACTIVE")
#         return super().response_change(request, obj)

# class TrainingHyperparamsForm(forms.Form):

# class RetrainConfigForm(forms.Form):
#     batch_size = forms.IntegerField(
#         initial=16,
#         min_value=1,
#         max_value=128,
#         widget=forms.NumberInput(attrs={'class': 'form-control'})
#     )
#     learning_rate = forms.CharField(
#         max_length=20,
#         initial="1e-4",
#         widget=forms.TextInput(attrs={'class': 'form-control'})
#     )
#     epochs = forms.IntegerField(
#         initial=5,
#         min_value=1,
#         max_value=50,
#         widget=forms.NumberInput(attrs={'class': 'form-control'})
#     )

# class ImageModelConfigAdmin(admin.ModelAdmin):
#     list_display = ['name', 'model_path', 'is_active', 'created_at']
#     list_filter = ['is_active', 'created_at']

#     def has_add_permission(self, request):
#         return False
    
#     def has_change_permission(self, request, obj=None):
#         return False
    
#     def has_delete_permission(self, request, obj=None):
#         return False
    
#     def changelist_view(self, request, extra_context=None):
#         # Show current active_image.json on model list page
#         try:
#             config_path = BASE_DIR / "image_classifier" / "config" / "active.json"
#             current_config = json.loads(config_path.read_text())
#         except:
#             current_config = {}

#             # Add form to list page
#             if request.method == 'POST' and '_save_config' in request.POST:
#                 form = RetrainConfigForm(request.POST)
#                 if form.is_valid():
#                     config_path.write_text(json.dumps(form.cleaned_data, indent=2))
#                     messages.success(request, "Retraining config saved to active.json!")
#                     return redirect(reverse('admin:'))

# @admin.action(description="Set selected Image config as ACTIVE (others inactive)")
# def set_active_image_config(modeladmin, request, queryset):
#     if queryset.count() != 1:
#         modeladmin.message_user(
#             request, "Select exactly ONE image config to activate.",
#             level="error",
#         )
#         return
    
#     active_config = queryset.first()

#     # deactivate all
#     ImageModelConfig.objects.update(is_active=False)

#     active_config.is_active = True
#     active_config.save()

#     active_path = BASE_DIR / "image_classifier" / "config" / "active.json"
#     active_path.write_text(
#         json.dumps({"active_image_config_id": active_config.id}, indent=2),
#         encoding="utf-8",
#     )

#     modeladmin.message_user(
#         request,
#         f"Image config '{active_config.name}' set as ACTIVE.",
#     )

# class TrainingConfigForm(forms.ModelForm):
#     batch_size = forms.IntegerField(initial=16, min_value=1, max_value=128, label="Batch Size")
#     learning_rate = forms.CharField(max_length=20, initial="1e-4", label="Learning Rate")
#     epochs = forms.IntegerField(initial=5, min_value=1, max_value=50, label="Epochs")

#     class Meta:
#         model = ImageModelConfig
#         fields = ['name']
#         widgets = {
#             'name': forms.TextInput(attrs={'placeholder': 'Fast Training v2'}),
#             # 'config_path': forms.HiddenInput(),
#             # 'model_path': forms.HiddenInput(),
#         }

#     def __init__(self, *args, **kwargs):
#         instance = kwargs.pop('instance', None)
#         super().__init__(*args, **kwargs)

#         # Make form fields readonly when editing existing config
#         if instance:
#             for field in self.fields.values():
#                 field.widget.attrs['readonly'] = True
#                 field.disabled = True
#                 # field.required = False
    
#     def has_changed(self):
#         """Prevent saving when editing readonly existing conigs"""
#         if self.instance:
#             return False
#         return super().has_changed()


# @admin.register(ImageModelConfig)
# class ImageModelConfigAdmin(admin.ModelAdmin):
#     list_display = ['name', 'is_active', 'created_at']
#     list_filter = ['is_active', 'created_at']
#     exclude = ['model_path', 'config_path']

#     # def get_form(self, request, obj=None, **kwargs):
#     #     """Single form handles both ADD (editable) and CHANGE (readonly)"""
#     #     return TrainingConfigForm

#     def get_form(self, request, obj=None, **kwargs):
#         # form = super().get_form(request, obj, **kwargs)
#         class DynamicTrainingConfigForm(TrainingConfigForm):
#             pass

#         # Set initial values from original config.json
#         orig_path = BASE_DIR / "final_models" / "image_model" / "config.json"
#         try:
#             orig_config = json.loads(orig_path.read_text())
#             DynamicTrainingConfigForm.base_fields['batch_size'].initial = orig_config.get('batch_size', 16)
#             DynamicTrainingConfigForm.base_fields['learning_rate'].initial = orig_config.get('learning_rate', '1e-4')
#             DynamicTrainingConfigForm.base_fields['epochs'].initial = orig_config.get('epochs', 5)
#         except:
#             pass
    
#         return DynamicTrainingConfigForm
    
#     def save_model(self, request, obj, form, change):
#         was_active = obj.is_active if change else False

#         if not change:  # ADD only
#             orig_config_path = BASE_DIR / "final_models" / "image_model" / "config.json"
#             try:
#                 base_config = json.loads(orig_config_path.read_text())
#             except:
#                 base_config = {} # Fallback
            
#             # ADMIN OVERRIDES (only 3 fields)
#             # overrides = {
#             #     'batch_size': form.cleaned_data['batch_size'],
#             #     'learning_rate': form.cleaned_data['learning_rate'],
#             #     'epochs': form.cleaned_data['epochs'],
#             # }
#             overrides = {
#                 'batch_size': form.cleaned_data.get('batch_size', 16),
#                 'learning_rate': form.cleaned_data.get('learning_rate', '1e-4'),
#                 'epochs': form.cleaned_data.get('epochs', 5),
#             }

#             # MERGE: original + overrides
#             active_config = base_config.copy()
#             active_config.update(overrides)
#             active_config['name'] = form.cleaned_data['name']

#             # Save merged config
#             config_dir = BASE_DIR / "image_classifier" / "config"
#             active_path = config_dir / "active.json"
#             active_path.write_text(json.dumps(active_config, indent=2))

#             # Required model fields
#             obj.name = form.cleaned_data['name']
#             obj.config_path = str(BASE_DIR / "final_models" / "image_model" / "config.json")
#             obj.model_path = str(BASE_DIR / "final_models" / "image_model" / "best_ai_detector_model.pth")

#             messages.success(request, f"'{obj.name}' merged & saved to active.json!")
        
#         super().save_model(request, obj, form, change)

#         if obj.is_active and (not change or not was_active):
#             ImageModelConfig.objects.filter(is_active=True).exclude(id=obj.id).update(is_active=False)
            
#             # Regenerate active.json from this config's state
#             self.regenerate_active_json_from_config(obj)
#             messages.success(request, f"'{obj.name}' activated! Others deactivated.")
#         elif change and was_active and not obj.is_active:
#             messages.info(request, f" '{obj.name}' deactivated. No auto-activation")
        
#         if not change:
#             messages.success(request, f"'{obj.name}' created!")
    
#     def regenerate_active_json_from_config(self, config_obj):
#         orig_config_path = BASE_DIR / "final_models" / "image_model" / "config.json"
#         try:
#             base_config = json.loads(orig_config_path.read_text())
#         except:
#             base_config = {}
        
#         overrides = {
#             'batch_size': base_config.get('batch_size', 16),
#             'learning_rate': base_config.get('learning_rate', '1e-4'),
#             'epochs': base_config.get('epochs', 5)
#         }

#         active_config = base_config.copy()
#         active_config.update(overrides)
#         active_config['name'] = config_obj.name

#         config_dir = BASE_DIR / "image_classifier" / "config"
#         (config_dir / "active.json").write_text(json.dumps(active_config, indent=2))

#     #  def save_model(self, request, obj, form, change):
#     #     """Only save to active.json on ADD new config"""
#     #     if not change:  # ADD mode only
#     #         config_dir = BASE_DIR / "image_classifier" / "config"
#     #         active_path = config_dir / "active.json"

#     #         # Extract ALL form data for active.json
#     #         config_data = {
#     #             'name': form.cleaned_data['name'],
#     #             'batch_size': form.cleaned_data['batch_size'],
#     #             'learning_rate': form.cleaned_data['learning_rate'],
#     #             'epochs': form.cleaned_data['epochs']
#     #         }

#     #         # Save to active.json
#     #         active_path.write_text(json.dumps(config_data, indent=2))

#     #         # update model instance
#     #         # obj.model_path = pass
#     #         # obj.config_path = active_path

#     #         messages.success(request, f"'{obj.name}' saved to active.json!")
        
#     #     super().save_model(request, obj, form, change)

#     readonly_fields = ['config_name', 'config_batch_size', 'config_learning_rate', 'config_epochs']

#     def config_name(self, obj):
#         try:
#             config_path = BASE_DIR / obj.config_path
#             config = json.loads(config_path.read_text())
#             return config.get('name', 'N/A')
#         except Exception as e:
#             return 'N/A'
#     config_name.short_description = 'Config Name'

#     def config_batch_size(self, obj):
#         try:
#             config_path = BASE_DIR / obj.config_path
#             config = json.loads(config_path.read_text())
#             return config.get('batch_size', 'N/A')
#         except Exception as e:
#             return 'N/A'
#     config_batch_size.short_description = 'Config Batch Size'

#     def config_learning_rate(self, obj):
#         try:
#             config_path = BASE_DIR / obj.config_path
#             config = json.loads(config_path.read_text())
#             return config.get('learning_rate', 'N/A')
#         except Exception as e:
#             return 'N/A'
#     config_learning_rate.short_description = 'Config Learning Rate'
        
#     def config_epochs(self, obj):
#         try:
#             config_path = BASE_DIR / obj.config_path
#             config = json.loads(config_path.read_text())
#             return config.get('epochs', 'N/A')
#         except Exception as e:
#             return 'N/A'
#     config_epochs.short_description = 'Config Epochs'

#     def get_urls(self):
#         urls = super().get_urls()
#         custom_urls = [
#             path('edit_active/', self.admin_site.admin_view(self.edit_active_json), name='edit_active_json'),
#         ]
#         return custom_urls + urls
    
#     def edit_active_json(self, request):
#         config_dir = BASE_DIR / "image_classifier" / "config"
#         active_path = config_dir / "active.json"

#         if request.method == "POST":
#             form = TrainingConfigForm(request.POST)
#             if form.is_valid():
#                 config_data = {
#                     'name': form.cleaned_data['name'],
#                     'batch_size': form.cleaned_data['batch_size'],
#                     'learning_rate': form.cleaned_data['learning_rate'],
#                     'epochs': form.cleaned_data['epochs'],
#                 }
#                 active_path.write_text(json.dumps(config_data, indent=2))
#                 messages.success(request, f"'{form.cleaned_data['name']}' saved to active.json!")
#                 return redirect('.')
            
#         try:
#             current_config = json.loads(active_path.read_text())
#             form = TrainingConfigForm(initial=current_config)
#         except:
#             form = TrainingConfigForm()
        
#         context = dict(
#             self.admin_site.each_context(request),
#             title="Edit active.json Directly",
#             form=form
#         )
#         return TemplateResponse(request, "admin/edit_active_json.html", context)
    
#     def changelist_view(self, request, extra_context=None):
#         extra_context = extra_context or {}
#         extra_context['edit_active_url'] = reverse('admin:edit_active_json')
#         return super().changelist_view(request, extra_context)
    
#     def get_queryset(self, request):
#         try:
#             if not ImageModelConfig.objects.filter(name="Original Training Config").exists():
#                 FINAL_MODELS_DIR = BASE_DIR / "final_models" / "image_model"
#                 ImageModelConfig.objects.create(
#                     name="Original Training Config",
#                     model_path=str(FINAL_MODELS_DIR / "best_ai_detector_model.pth"),
#                     config_path=str(FINAL_MODELS_DIR/ "config.json"),
#                     is_active=True
#                 )
#         except:
#             pass
#         return super().get_queryset(request)
    
#     def has_delete_permission(self, request, obj=None):
#         if obj and "Original" in obj.name:
#             return True
#         return super().has_delete_permission(request, obj)

# class ImageModelConfigForm(forms.ModelForm):
    # config_name = forms.CharField(disabled=True, required=False)
    # config_batch_size = forms.IntegerField(disabled=True, required=False)
    # config_learning_rate = forms.CharField(disabled=True, max_length=20, required=False)
    # config_epochs = forms.IntegerField(disabled=True, required=False)

    # class Meta:
    #     model = ImageModelConfig
    #     fields = ['name', 'is_active']
    #     widgets = {
    #         'name': forms.TextInput(attrs={'placeholder': 'e.g., Fast Training', 'readonly': True}),
    #         'is_active': forms.CheckboxInput(attrs={'redonly': True}),
    #     }

# @admin.register(ImageModelConfig)
# class ImageModelConfigAdmin(admin.ModelAdmin):
#     list_display = ['name', 'is_active', 'created_at']
#     list_filter = ['is_active', 'created_at']

#     def get_form(self, request, obj=None, **kwargs):
#         """Two forms: TrainingConfig (EDIT) avs OriginalConfigDisplayForm (DISPLAY)"""
#         if obj is None: # ADD new Config
#             return TrainingConfigForm
#         return ImageModelConfigForm

# @admin.register(ImageModelConfig)
# class ImageModelConfigAdmin(admin.ModelAdmin):
#     list_display = ['name', 'is_active', 'created_at']
#     list_filter = ['is_active', 'created_at']
#     # list_editable = ['is_active']

#     def get_fields(self, request, obj=None):
#         if obj is None:
#             # Add view: Let TrainingConfigForm handle its own fields
#             return []
#         return ['name', 'is_active', 'config_name', 'config_batch_size', 'config_learning_rate', 'config_epochs']

#     def get_form(self, request, obj=None, **kwargs):
#         if obj is None: # adding new config
#             return TrainingConfigForm
            
#         return ImageModelConfigForm
    
#     def save_model(self, request, obj, form, change):
#         config_dir = BASE_DIR / "image_classifier" / "config"
#         active_path = config_dir / "active.json"

#         if isinstance(form, TrainingConfigForm) and not change:
#            obj.name = form.cleaned_data['name']
#            config_data = form.cleaned_data.copy()
#            active_path.write_text(json.dumps(config_data, indent=2))
#            messages.success(request, "active.json updated with new hyperparameters")
        
#         super().save_model(request, obj, form, change)
    
#     def config_name(self, obj):
#         try:
#             config_path = BASE_DIR / obj.config_path
#             config = json.loads(config_path.read_text())
#             return config.get('name', 'N/A')
#         except Exception as e:
#             return 'N/A'
#     config_name.short_description = 'Config Name'

#     def config_batch_size(self, obj):
#         try:
#             config_path = BASE_DIR / obj.config_path
#             config = json.loads(config_path.read_text())
#             return config.get('batch_size', 'N/A')
#         except Exception as e:
#             return 'N/A'
#     config_batch_size.short_description = 'Config Batch Size'

#     def config_learning_rate(self, obj):
#         try:
#             config_path = BASE_DIR / obj.config_path
#             config = json.loads(config_path.read_text())
#             return config.get('learning_rate', 'N/A')
#         except Exception as e:
#             return 'N/A'
#     config_learning_rate.short_description = 'Config Learning Rate'
        
#     def config_epochs(self, obj):
#         try:
#             config_path = BASE_DIR / obj.config_path
#             config = json.loads(config_path.read_text())
#             return config.get('epochs', 'N/A')
#         except Exception as e:
#             return 'N/A'
#     config_epochs.short_description = 'Config Epochs'

#     def get_urls(self):
#         urls = super().get_urls()
#         custom_urls = [
#             path('training-config/', self.admin_site.admin_view(self.training_config_view), name='training_config'),
#         ]
#         return custom_urls + urls
    
#     def training_config_view(self, request):
#         """Direct active.json editor"""
#         config_dir = BASE_DIR / "image_classifier" / "config"
#         active_path = config_dir / "active.json"

#         if request.method == "POST":
#             form = TrainingConfigForm(request.POST)
#             if form.is_valid():
#                 config_data = form.cleaned_data
#                 active_path.write_text(json.dumps(config_data, indent=2))
#                 messages.success(request, f"'{form.cleaned_data['name']}' saved to active.json!")
#                 return redirect('.')
#         else:
#             try:
#                 current_config = json.loads(active_path.read_text())
#                 form = TrainingConfigForm(initial=current_config)
#             except:
#                 form = TrainingConfigForm()
        
#         context = dict(
#             self.admin_site.each_context(request),
#             title="Edit active.json",
#             form=form,
#             active_path=str(active_path)
#         )

#         return TemplateResponse(request, "admin/training_config.html", context)
    
#     def changelist_view(self, request, extra_context=None):
#         extra_context = extra_context or {}
#         extra_context['training_config_url'] = reverse('admin:training_config')
#         return super().changelist_view(request, extra_context)
    
#     def get_queryset(self, request):
#         if not ImageModelConfig.objects.filter(name="Original Training Config").exists():
#             ImageModelConfig.objects.create(name="Original Training Config", is_active=True)
#         return super().get_queryset(request)

    # def has_delete_permission(self, request, obj=None):
    #     if obj and "Original" in obj.name:
    #         return False
    #     return super().has_delete_permission(request, obj)

# @admin.register(ImageModelConfig)
# class ImageModelConfigAdmin(admin.ModelAdmin):
#     fields = ['name', 'is_active', 'config_name', 'config_learning_rate', 'config_batch_size', 'config_epochs']
#     exclude = ['model_path', 'config_path']
#     list_display = ['name', 'is_active', 'created_at']

#     readonly_fields = ['original_config_display', 'name', 'config_name', 'config_batch_size', 'config_learning_rate', 'config_batch_size', 'config_epochs']

#     def config_name(self, obj):
#         try:
#             config_path = BASE_DIR / obj.config_path
#             config = json.loads(config_path.read_text())
#             return config.get('name', 'N/A')
#         except Exception as e:
#             return 'N/A'
#     config_name.short_description = 'Config Name'

#     def config_batch_size(self, obj):
#         try:
#             config_path = BASE_DIR / obj.config_path
#             config = json.loads(config_path.read_text())
#             return config.get('batch_size', 'N/A')
#         except Exception as e:
#             return 'N/A'
#     config_batch_size.short_description = 'Config Batch Size'

#     def config_learning_rate(self, obj):
#         try:
#             config_path = BASE_DIR / obj.config_path
#             config = json.loads(config_path.read_text())
#             return config.get('learning_rate', 'N/A')
#         except Exception as e:
#             return 'N/A'
#     config_learning_rate.short_description = 'Config Learning Rate'
        
#     def config_epochs(self, obj):
#         try:
#             config_path = BASE_DIR / obj.config_path
#             config = json.loads(config_path.read_text())
#             return config.get('epochs', 'N/A')
#         except Exception as e:
#             return 'N/A'
#     config_epochs.short_description = 'Config Epochs'

#     def get_urls(self):
#         urls = super().get_urls()
#         custom_urls = [
#             path('training-config/', self.admin_site.admin_view(self.training_config_view), name='training_config'),
#         ]
#         return custom_urls + urls
    
#     def training_config_view(self, request):
#         """Custom admin view: Edit hyperparameters -> save to active.json"""
#         config_dir = BASE_DIR / "image_classifier" / "config"
#         active_path = config_dir / "active.json"

#         if request.method == "POST":
#             form = TrainingConfigForm(request.POST)
#             if form.is_valid():
#                 # Overwrite active.json with new hyperparameters
#                 config_data = form.cleaned_data
#                 active_path.write_text(json.dumps(config_data, indent=2))
#                 messages.success(request, "active.json updated with new hyperparameters")
#                 return redirect('.')
#         else:
#             # Load current active.json or original config.json as default
#             try:
#                 current_config = json.loads(active_path.read_text())
#                 form = TrainingConfigForm(initial=current_config)
#             except:
#                 # Default to original config.json
#                 orig_path = BASE_DIR / "final_models" / "image_model" / "config.json"
#                 try:
#                     orig_config = json.loads(orig_path.read_text())
#                     form = TrainingConfigForm(initial=orig_config)
#                 except:
#                     form = TrainingConfigForm()
        
#         context = dict(
#             self.admin_site.each_context(request),
#             title="Training Hyperparameters",
#             form=form,
#             original_config_path=str(orig_path),
#             active_config_path=str(active_path)
#         )
#         return TemplateResponse(request, "admin/training_config.html", context)
    
#     def original_config_display(self, obj):
#         """Show original config.json (read-only)"""
#         orig_path = BASE_DIR / "final_models" / "image_model" / "config.json"
#         try:
#             config = json.loads(orig_path.read_text())
#             return f"Original (uneditable): batch_size={config.get('batch_size')}, epochs={config.get('epochs')}"
#         except:
#             return "Original config.json not found"
    
#     original_config_display.short_description = "Original Config"

#     def changelist_view(self, request, extra_context=None):
#         """Show Training config link in list view"""
#         extra_context = extra_context or {}
#         extra_context['training_config_url'] = reverse('admin:training_config')
#         return super().changelist_view(request, extra_context)
    
#     def has_add_permission(self, request): return True
    
#     def has_delete_permission(self, request, obj=None):
#         """Prevent deleting original config"""
#         if obj and obj.name:
#             return False
#         return super().has_delete_permission(request, obj)

#     def delete_model(self, request, obj):
#         """Never delete physical files"""
#         obj.delete()
    
#     def delete_queryset(self, request, queryset):
#         """Bulk delete"""
#         for obj in queryset:
#             obj.delete()

# @admin.register(ImageModelConfig)
# class ImageModelConfigAdmin(admin.ModelAdmin):
#     list_display = ("name", "is_active", "created_at")
#     list_filter = ("is_active", "created_at")
    
#     form = ImageModelConfigForm
#     readonly_fields = ['name', 'config_path', 'config_name', 'config_batch_size', 'config_learning_rate', 'config_epochs']

#     def config_name(self, obj):
#         try:
#             config_path = BASE_DIR / obj.config_path
#             config = json.loads(config_path.read_text())
#             return config.get('name', 'N/A')
#         except Exception as e:
#             return 'N/A'
#     config_name.short_description = 'Config Name'

#     def config_batch_size(self, obj):
#         try:
#             config_path = BASE_DIR / obj.config_path
#             config = json.loads(config_path.read_text())
#             return config.get('batch_size', 'N/A')
#         except Exception as e:
#             return 'N/A'
#     config_batch_size.short_description = 'Config Batch Size'

#     def config_learning_rate(self, obj):
#         try:
#             config_path = BASE_DIR / obj.config_path
#             config = json.loads(config_path.read_text())
#             return config.get('learning_rate', 'N/A')
#         except Exception as e:
#             return 'N/A'
#     config_learning_rate.short_description = 'Config Learning Rate'
        
#     def config_epochs(self, obj):
#         try:
#             config_path = BASE_DIR / obj.config_path
#             config = json.loads(config_path.read_text())
#             return config.get('epochs', 'N/A')
#         except Exception as e:
#             return 'N/A'
#     config_epochs.short_description = 'Config Epochs'

#     def has_add_permission(self, request): return True
#     def has_change_permission(self, request, obj=None): return True
#     def has_delete_permission(self, request, obj=None): return False

#     def get_form(self, request, obj=None, **kwargs):
#         form = super().get_form(request, obj, **kwargs)

#         if obj:
#             try:
#                 config_path = BASE_DIR / obj.config_path
#                 config = json.loads(config_path.read_text())

#                 # populate readonly fields from config.json
#                 form.base_fields['config_name'].initial = config.get('name', 'N/A')
#                 form.base_fields['config_batch_size'].initial = config.get('batch_size', 'N/A')
#                 form.base_fields['config_learning_rate'].initial = config.get('learning_rate', 'N/A')
#                 form.base_fields['config_epochs'].initial = config.get('epochs', 'N/A')
#             except Exception as e:
#                 print(f"An error occurred in the get_form for this model. {e}")
        
#         return form
    
#     def changelist_view(self, request, extra_context=None):
#         default_config = {}
#         try:
#             default_path = BASE_DIR / "final_models" / "image_model" / "config.json"
#             default_config = json.loads(default_path.read_text())
#         except Exception as e:
#             default_config = {
#                 "batch_size": 32, "learning_rate": "1e-4", "epochs": 10
#             }
        
#         training_form = None
#         if request.method == "POST":
#             form = TrainingConfigForm(request.POST)
#             if form.is_valid():
#                 active_path = BASE_DIR / "image_classifier" / "config" / "active.json"
#                 active_path.write_text(json.dumps(form.cleaned_data, indent=2))
#                 messages.success(request, "Training config saved to active.json!")
#                 return redirect('.')
#             else:
#                 training_form = form
#         else:
#             # write existing active.json or use original config.json as default
#             try:
#                 active_path = BASE_DIR / "image_classifier" / "config" / "active.json"
#                 current_config = json.loads(active_path.read_text())
#                 training_form = TrainingConfigForm(initial=current_config)
#             except:
#                 training_form = TrainingConfigForm(initial=default_config)
        
#         extra_context = extra_context or {}
#         extra_context.update({
#             'training_form': training_form,
#             'source_config': 'Original config.json' if default_path.exists() else 'Hardcoded defaults'
#         })
#         return super().changelist_view(request, extra_context)
    
#     def save_model(self, request, obj, form, change):
#         """Save new config on update active status"""
#         if not change:  # new config being added
#             # Generate unique config filename
#             timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
#             config_filename = f"training"
    
    # def changelist_view(self, request, extra_context=None):
    #     # Training config form (active.json)
    #     if request.method == 'POST' and '_save_training_config' in request.POST:
    #         form = TrainingConfigForm(request.POST)
    #         if form.is_valid():
    #             (BASE_DIR / "image_classifier" / "config" / "active.json").write_text(
    #                 json.dumps(form.cleaned_data, indent=2)
    #             )
    #             messages.success(request, "Training Config saved!")
    #             return redirect(reverse('admin:image_classifier_imagemodelconfig_changelist'))
        
    #     training_form = TrainingConfigForm()
    #     extra_context = extra_context or {}
    #     extra_context['training_form'] = training_form
    #     return super().changelist_view(request, extra_context)

    # def config_summary(self, obj):
    #     """Display config.json contents as READ-ONLY"""
    #     try:
    #         config_path = BASE_DIR / obj.config_path
    #         config = json.loads(config_path.read_text())
    #         return f"""
    #             <strong>Name:</strong>{config.get('name', 'N/A')}<br/>
    #             <strong>Batch Size:</strong>{config.get('batch_size', 'N/A')}<br/>
    #             <strong>LR:</strong>{config.get('learning_rate', 'N/A')}<br/>
    #             <strong>Epochs: </strong>{config.get('epochs', 'N/A')}<br/>
    #         """
    #     except:
    #         return "Config not found"
    # config_summary.short_description = 'Training Config (read-only)'
    # config_summary.allow_tags = True

    # def changelist_view(self, request, extra_context=None):
    #     # Training config form (writes to active.json)
    #     if request.method == "POST" and "_save_training_config" in request.POST:
    #         form = TrainingConfigForm(request.POST)
    #         if form.is_valid():
    #             (BASE_DIR / "image_classifier" / "config" / "active.json").write_text(
    #                 json.dumps(form.cleaned_Data, indent=2)
    #             )
    #             messages.success(request, "Training config saved to active.json")
    #             return redirect(reverse('admin:image_classifier_imagemodelconfig_changelist'))
        
    #     try:
    #         active_path = BASE_DIR / "image_classifier" / "config" / "active.json"
    #         training_config = json.loads(active_path.read_text())
    #     except:
    #         training_config = {}
    #     form = TrainingConfigForm(initial=training_config)

    #     extra_context = extra_context or {}
    #     extra_context.update({
    #         'training_form': form,
    #         'current_training_config': training_config,
    #     })
    #     return super().changelist_view(request, extra_context)
