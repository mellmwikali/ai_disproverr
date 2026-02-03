import cv2
import torch
import numpy as np
import tempfile
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import MultiPartParser, FormParser
from video_classifier.apps import VideoClassifierConfig
from django.apps import apps
import zipfile
import os

'''Integration code'''
@csrf_exempt
@api_view(['POST'])
@parser_classes([MultiPartParser, FormParser])
def predict_video(request):
    app_config = apps.get_app_config('video_classifier')
    model = app_config.model
    if model is None:
        return JsonResponse({
            'error': 'Model not loaded. Check Django logs'
        }, status=500)
    
    video_file = request.FILES.get('file')
    if not video_file:
        return JsonResponse({'error': 'No video file provided (use "file" field)'}, status=400)
    
    # MIME validation
    allowed_video_mimes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo']
    if video_file.content_type not in allowed_video_mimes:
        return JsonResponse({
            'error': f'Invalid video type: {video_file.content_type}. Expected: {allowed_video_mimes}'
        }, status=400)

    # Process video -> 16-frame clip
    with tempfile.NamedTemporaryFile(suffix='.mp4', delete=False) as temp_video:
        for chunk in video_file.chunks():
            temp_video.write(chunk)
        temp_video_path = temp_video.name
    
    try:
        clip_tensor = extract_video_clip(temp_video_path)
        model.eval()

        with torch.no_grad():
            clip_tensor = clip_tensor.unsqueeze(0).to('cpu')
            outputs = model(clip_tensor)
            probabilities = torch.softmax(outputs, dim=1)
            confidence, predicted = torch.max(probabilities, 1)

            return JsonResponse({
                'success': True,
                'filename': video_file.name,
                'prediction': 'Real' if predicted.item() == 0 else 'AI Generated',
                'confidence': confidence.item(),
                'probabilities': {
                    'real': probabilities[0][0].item(),
                    'fake': probabilities[0][1].item()
                }
            })

            # result = {
            #     'prediction': 'Real' if predicted.item() == 0 else 'Fake',
            #     'confidence': confidence.item(),
            #     'probabilities': {
            #         'real': probabilities[0][0].item(),
            #         'fake': probabilities[0][1].item()
            #     }
            # }

            # return JsonResponse({
            #     'success': True,
            #     'filename': video_file.name,
            #     'result': result
            # })
    
    except Exception as e:
        return JsonResponse({'error': f'Video processing failed: {str(e)}'}, status=500)
    finally:
        if os.path.exists(temp_video_path):
            os.unlink(temp_video_path)
'''End of code'''

# @csrf_exempt
# @require_http_methods(["POST"])
# def predict_video(request):
#     # model = getattr(VideoClassifierConfig, 'model', None)
#     app_config = apps.get_app_config('video_classifier')
#     model = app_config.model

#     if model is None:
#         return JsonResponse({
#             'error': 'Model not loaded/ check Django logs for loading errors.'
#         }, status=500)

#     # model.eval()

#     if request.method == 'POST':
#         # GEt uploaded video file
#         video_file = request.FILES.get('video')
#         if not video_file:
#             return JsonResponse({'error': 'No video file provided'}, status=400)

#         # Process video -> 16-frame clip
#         with tempfile.NamedTemporaryFile(suffix='.mp4', delete=False) as temp_video:
#             for chunk in video_file.chunks():
#                 temp_video.write(chunk)
#             temp_video_path = temp_video.name

#         try:
#             # Extract 16-frame clip
#             clip_tensor = extract_video_clip(temp_video_path)

#             # Get model from apps.py (loaded once)
#             model = app_config.model
#             model.eval()

#             with torch.no_grad():
#                 clip_tensor = clip_tensor.unsqueeze(0).to('cpu')    # Add batch dim
#                 outputs = model(clip_tensor)
#                 probabilities = torch.softmax(outputs, dim=1)
#                 confidence, predicted = torch.max(probabilities, 1)

#                 result = {
#                     'prediction': 'Real' if predicted.item() == 0 else 'Fake',
#                     'confidence': confidence.item(),
#                     'probabilities': {
#                         'real': probabilities[0][0].item(),
#                         'fake': probabilities[0][1].item()
#                     }
#                 }
            
#             return JsonResponse({'result': result})
#         finally:
#             os.unlink(temp_video_path)
    
#     return JsonResponse({'error': 'POST required'}, status=405)

def extract_video_clip(video_path, clip_len=16, size=112):
    """Extract 16-frame clip from video"""
    cap = cv2.VideoCapture(video_path)
    frames = []
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

    # Evenly spaced frames
    if total_frames < clip_len:
        indices = np.tile(np.arange(total_frames), clip_len // total_frames + 1)[:clip_len]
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
    return torch.from_numpy(video_array).permute(3, 0, 1, 2)    # C, T, H, W