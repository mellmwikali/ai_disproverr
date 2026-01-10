from django.contrib import admin, messages
from django.conf import settings
from pathlib import Path
import json
from .models import ImageModelConfig, ImageDataset
import datetime
from django import forms
from django.http import HttpResponseRedirect
from django.shortcuts import render, redirect
from django.urls import path, reverse
from django.template.response import TemplateResponse

# Register your models here.
BASE_DIR = Path(settings.BASE_DIR)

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

class TrainingConfigForm(forms.Form):
    name = forms.CharField(max_length=100, label="Config Name", widget=forms.TextInput(attrs={'placeholder': 'e.g., Fast Training v2'}))
    batch_size = forms.IntegerField(initial=16, min_value=1, max_value=128, label="Batch Size")
    learning_rate = forms.CharField(max_length=20, initial="1e-4", label="Learning Rate")
    epochs = forms.IntegerField(initial=5, min_value=1, max_value=50, label="Epochs")

class ImageModelConfigForm(forms.ModelForm):
    # config_name = forms.CharField(disabled=True, required=False)
    # config_batch_size = forms.IntegerField(disabled=True, required=False)
    # config_learning_rate = forms.CharField(disabled=True, max_length=20, required=False)
    # config_epochs = forms.IntegerField(disabled=True, required=False)

    class Meta:
        model = ImageModelConfig
        fields = ['name', 'is_active']
        widgets = {
            'name': forms.TextInput(attrs={'placeholder': 'e.g., Fast Training'})
        }

@admin.register(ImageDataset)
class ImageDatasetAdmin(admin.ModelAdmin):
    list_display = ("name", "zip_file", "created_at")
    list_filter = ['created_at']

@admin.register(ImageModelConfig)
class ImageModelConfigAdmin(admin.ModelAdmin):
    list_display = ['name', 'is_active', 'created_at']
    list_filter = ['is_active', 'created_at']
    # list_editable = ['is_active']

    fields = ['name', 'is_active', 'config_name', 'config_batch_size', 'config_learning_rate', 'config_epochs']

    def get_form(self, request, obj=None, **kwargs):
        if obj is None: # adding new config
            return TrainingConfigForm
            
        return ImageModelConfigForm
    
    def save_model(self, request, obj, form, change):
        config_dir = BASE_DIR / "image_classifier" / "config"
        active_path = config_dir / "active.json"

        if isinstance(form, TrainingConfigForm) and not change:
           obj.name = form.cleaned_data['name']
           config_data = form.cleaned_data.copy()
           active_path.write_text(json.dumps(config_data, indent=2))
           messages.sucess(request, "active.json updated with new hyperparameters")
        
        super().save_model(request, obj, form, change)
    
    def config_name(self, obj):
        try:
            config_path = BASE_DIR / obj.config_path
            config = json.loads(config_path.read_text())
            return config.get('name', 'N/A')
        except Exception as e:
            return 'N/A'
    config_name.short_description = 'Config Name'

    def config_batch_size(self, obj):
        try:
            config_path = BASE_DIR / obj.config_path
            config = json.loads(config_path.read_text())
            return config.get('batch_size', 'N/A')
        except Exception as e:
            return 'N/A'
    config_batch_size.short_description = 'Config Batch Size'

    def config_learning_rate(self, obj):
        try:
            config_path = BASE_DIR / obj.config_path
            config = json.loads(config_path.read_text())
            return config.get('learning_rate', 'N/A')
        except Exception as e:
            return 'N/A'
    config_learning_rate.short_description = 'Config Learning Rate'
        
    def config_epochs(self, obj):
        try:
            config_path = BASE_DIR / obj.config_path
            config = json.loads(config_path.read_text())
            return config.get('epochs', 'N/A')
        except Exception as e:
            return 'N/A'
    config_epochs.short_description = 'Config Epochs'

    def get_urls(self):
        urls = super().get_urls()
        custom_urls = [
            path('training-config/', self.admin_site.admin_view(self.training_config_view), name='training_config'),
        ]
        return custom_urls + urls
    
    def training_config_view(self, request):
        """Direct active.json editor"""
        config_dir = BASE_DIR / "image_Classifier" / "config"
        active_path = config_dir / "active.json"

        if request.method == "POST":
            form = TrainingConfigForm(request.POST)
            if form.is_valid():
                config_data = form.cleaned_data
                active_path.write_text(json.dumps(config_data, indent=2))
                messages.success(request, f"'{form.cleaned_data['name']}' saved to active.json!")
                return redirect('.')
        else:
            try:
                current_config = json.loads(active_path.read_text())
                form = TrainingConfigForm(initial=current_config)
            except:
                form = TrainingConfigForm()
        
        context = dict(
            self.admin_site.each_context(request),
            title="Edit active.json",
            form=form,
            active_path=str(active_path)
        )

        return TemplateResponse(request, "admin/Training_config.html", context)
    
    def changelist_view(self, request, extra_context=None):
        extra_context = extra_context or {}
        extra_context['training_config_url'] = reverse('admin:training_config')
        return super().changelist_view(request, extra_context)
    
    def get_query_set(self, request):
        if not ImageModelConfig.objects.filter(name="Original Training Config").exists():
            ImageModelConfig.objects.create(name="Original Training Config", is_active=True)
        return super().get_queryset(request)

    def has_delete_permission(self, request, obj=None):
        if obj and "Original" in obj.name:
            return False
        return super().has_delete_permission(request, obj)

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