"""This module defines all the routes to the video classification model endpoints"""

from django.urls import path
from .views import predict_video

urlpatterns = [
    path('classify-video/', predict_video, name='predict_video'),
]
