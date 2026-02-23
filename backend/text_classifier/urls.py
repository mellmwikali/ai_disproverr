"""A module that defines the paths for the text classifier application"""

from django.urls import path
from .views import classify_text_api

urlpatterns = [
    path('detect-text/', classify_text_api, name='detect_text_api'),
]