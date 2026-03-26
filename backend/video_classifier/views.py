"""This module defines all the codes for the video classification endpoint"""

import cv2
import torch
import numpy as np
import tempfile
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import MultiPartParser, FormParser
from django.apps import apps
import os


@csrf_exempt
@api_view(['POST'])
@parser_classes([MultiPartParser, FormParser])
def predict_video(request):
    """
    Django REST API that accepts video file uploads, extracts 16-frame clips, runs R3D-18 inference, and returns Real/Fake prediction + confidence as a JSONResponse
    
    request: The Django HttpRequest object
    """
    # app_config = apps.get_app_config('video_classifier')
    # model = app_config.model
    # if model is None:
    #     return JsonResponse({
    #         'error': 'Model not loaded'
    #     }, status=500)
    
    # video_file = request.FILES.get('file')
    # if not video_file:
    #     return JsonResponse({'error': 'No video file provided (use "file" field)'}, status=400)
    
    # # MIME validation
    # allowed_video_mimes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo']
    # if video_file.content_type not in allowed_video_mimes:
    #     return JsonResponse({
    #         'error': f'Invalid video type: {video_file.content_type}. Expected: {allowed_video_mimes}'
    #     }, status=400)

    # # Process video -> 16-frame clip
    # with tempfile.NamedTemporaryFile(suffix='.mp4', delete=False) as temp_video:
    #     for chunk in video_file.chunks():
    #         temp_video.write(chunk)
    #     temp_video_path = temp_video.name
    
    # try:
    #     clip_tensor = extract_video_clip(temp_video_path)
    #     model.eval()

    #     with torch.no_grad():
    #         clip_tensor = clip_tensor.unsqueeze(0).to('cpu')
    #         outputs = model(clip_tensor)
    #         probabilities = torch.softmax(outputs, dim=1)
    #         confidence, predicted = torch.max(probabilities, 1)

    #         return JsonResponse({
    #             'success': True,
    #             'filename': video_file.name,
    #             'prediction': 'Real' if predicted.item() == 0 else 'AI Generated',
    #             'confidence': confidence.item(),
    #             'probabilities': {
    #                 'Human Generated': probabilities[0][0].item(),
    #                 'AI Generated': probabilities[0][1].item()
    #             }
    #         })
    
    # except Exception as e:
    #     return JsonResponse({'error': f'Video processing failed: {str(e)}'}, status=500)
    # finally:
    #     if os.path.exists(temp_video_path):
    #         os.unlink(temp_video_path)
    app_config = apps.get_app_config('video_classifier')
    model = app_config.model
    if model is None:
        return JsonResponse({'error': 'Model not loaded'}, status=500)

    video_file = request.FILES.get('file')
    if not video_file:
        return JsonResponse({'error': 'No video file provided (use "file" field)'}, status=400)

    allowed_video_mimes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo']
    if video_file.content_type not in allowed_video_mimes:
        return JsonResponse({
            'error': f'Invalid video type: {video_file.content_type}. Expected: {allowed_video_mimes}'
        }, status=400)
    
    # extract original extension dynamically or default to .mp4
    original_name = video_file.name or 'upload'
    _, ext = os.path.splitext(original_name)
    if not ext or ext.lower() not in ['.mp4', '.webm', '.mov', '.av1']:
        ext = '.mp4'

    # Process video -> 16-frame clip
    with tempfile.NamedTemporaryFile(mode='wb', suffix='mp4', delete=False) as temp_video:
        for chunk in video_file.chunks():
            temp_video.write(chunk)
        temp_video_path = temp_video.name

    try:
        clip_tensor = extract_video_clip(temp_video_path)

        # Graceful mode: if tensor is all zeros, mark as uncertain
        if torch.all(clip_tensor == 0):
            return JsonResponse({
                'success': True,
                'filename': video_file.name,
                'prediction': 'uncertain',
                'confidence': 0.0,
                'warning': 'Video metadata missing or unreadable (moov atom not found)',
                'probabilities': {
                    'human': 0.0,
                    'ai_generated': 0.0
                }
            })

        model.eval()
        with torch.no_grad():
            clip_tensor = clip_tensor.unsqueeze(0).to('cpu')
            outputs = model(clip_tensor)
            probabilities = torch.softmax(outputs, dim=1)
            confidence, predicted = torch.max(probabilities, 1)

            verdict_map = {0: "human", 1: "ai_generated"}
            prediction = verdict_map.get(predicted.item(), "uncertain")

            return JsonResponse({
                'success': True,
                'filename': video_file.name,
                'prediction': prediction,
                'confidence': confidence.item(),
                'probabilities': {
                    'human': probabilities[0][0].item(),
                    'ai_generated': probabilities[0][1].item()
                }
            })

    except Exception as e:
        return JsonResponse({'error': f'Video processing failed: {str(e)}'}, status=500)
    finally:
        if os.path.exists(temp_video_path):
            os.unlink(temp_video_path)
# def extract_video_clip(video_path, clip_len=16, size=112):
#     """Extract 16-frame clip from video"""
#     cap = cv2.VideoCapture(video_path)
#     frames = []
#     total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

#     # Evenly spaced frames
#     if total_frames < clip_len:
#         indices = np.tile(np.arange(total_frames), clip_len // total_frames + 1)[:clip_len]
#     else:
#         indices = np.linspace(0, total_frames - 1, clip_len, dtype=int)
    
#     for i in indices:
#         cap.set(cv2.CAP_PROP_POS_FRAMES, i)
#         ret, frame = cap.read()

#         if ret:
#             frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
#             frame = cv2.resize(frame, (size, size))
#             frame = frame.astype(np.float32) / 255.0
#             frames.append(frame)
#         else:
#             frames.append(np.zeros((size, size, 3), np.float32))
    
#     cap.release()
#     video_array = np.array(frames)
#     return torch.from_numpy(video_array).permute(3, 0, 1, 2)    # C, T, H, W
def extract_video_clip(video_path, clip_len=16, size=112):
    """Extract 16-frame clip from video safely"""
    cap = cv2.VideoCapture(video_path)
    frames = []
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

    # Guard against zero frames
    if total_frames <= 0:
        cap.release()
        # Return a dummy tensor of zeros so the model can still run
        video_array = np.zeros((clip_len, size, size, 3), dtype=np.float32)
        return torch.from_numpy(video_array).permute(3, 0, 1, 2)

    # Evenly spaced frames
    if total_frames < clip_len:
        # Repeat frames until we reach clip_len
        reps = (clip_len // max(total_frames, 1)) + 1
        indices = np.tile(np.arange(total_frames), reps)[:clip_len]
    else:
        indices = np.linspace(0, total_frames - 1, clip_len, dtype=int)

    for i in indices:
        cap.set(cv2.CAP_PROP_POS_FRAMES, i)
        ret, frame = cap.read()

        if ret:
            frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            frame = cv2.resize(frame, (size, size))
            frame = frame.astype(np.float32) / 255.0
            frames.append(frame)
        else:
            frames.append(np.zeros((size, size, 3), np.float32))

    cap.release()
    video_array = np.array(frames)
    return torch.from_numpy(video_array).permute(3, 0, 1, 2)  # C, T, H, W
