from django.urls import path
from .views import classify_image_api

urlpatterns = [
    path('classify-image/', classify_image_api, name='classify_image'),
]