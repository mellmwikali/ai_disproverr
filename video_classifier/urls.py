from django.urls import path
from .views import predict_video

urlpatterns = [
    path('classify-video/', predict_video, name='predict_video'),
]