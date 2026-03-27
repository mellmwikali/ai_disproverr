"""This module defines all the codes for the video classification endpoint"""

import cv2
import torch
import numpy as np
import tempfile
import os
import random
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import MultiPartParser, FormParser
from django.apps import apps

# Implementing Standard Determinism to prevent OpenCV from giving different results everytime the model reloads
def set_deterministic_mode(seed=42):
    """
	Forces all libraries to use a fixed seed and disables non-deterministic CPU/GPU optimizations
	"""
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    torch.cuda.manual_seed_all(seed)
    # These flags prevent tiny variations in floating point math
    torch.backends.cudnn.deterministic = True
    torch.backends.cudnn.benchmark = False
	# Force PyTorch to use deterministic algorithms where possible
    if hasattr(torch, 'use_deterministic_algorithms'):
        torch.use_deterministic_algorithms(True, warn_only=True)

# Execute globally on module lod
set_deterministic_mode()

# Standard normalization constants for R3d-18
MEAN = np.array([0.43216, 0.394666, 0.37645], dtype=np.float32)
STD = np.array([0.22803, 0.22145, 0.216989], dtype=np.float32)

def extract_video_clip_sequential(video_path, clip_len=16, size=112):
	""" Extract 16-frame clips from video sequentially"""
	cap = cv2.VideoCapture(video_path)
	if not cap.isOpened():
		raise Exception("OpenCV could not open video file.")

	frames = []
	total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

	# better fallback if frame count is 0 or error
	if total_frames <= 0:
		total_frames = clip_len

	target_indices = set(np.linspace(0, max(0, total_frames - 1), clip_len, dtype=int))

	frames = []
	current_frame_idx = 0

	# walk through the video frame-by-frame instead of "jumping"
	while len(frames) < clip_len:
		ret, frame = cap.read()
		if not ret:
			# If video ends early, pad with the last known frame or zeros
			while len(frames) < clip_len:
				frames.append((np.zeros((size, size, 3), np.float32) - MEAN) / STD)
			break
			
		if current_frame_idx in target_indices:
			frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
			frame = cv2.resize(frame, (size, size))
			frame = (frame.astype(np.float32) / 255.0 - MEAN) / STD
			frames.append(frame)
		
		current_frame_idx += 1
	
	cap.release()
	video_array = np.array(frames[:clip_len])	# Shape: (T, H, W, C)
	return torch.from_numpy(video_array).permute(3, 0, 1, 2)	# Shape: (C, T, H, W)

	# for i in indices:
	# 	cap.set(cv2.CAP_PROP_POS_FRAMES, i)
	# 	ret, frame = cap.read()

	# 	if ret:
	# 		frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
	# 		frame = cv2.resize(frame, (size, size))
	# 		# Normalize with Mean and STD
	# 		frame = (frame.astype(np.float32) / 255.0 - MEAN) / STD
	# 		frames.append(frame)
	# 	else:
	# 		# Fallback for missing frames: use a blank frame (normalized)
	# 		frames.append((np.zeros((size, size, 3), np.float32) - MEAN) / STD)

	# cap.release()
	# video_array = np.array(frames) # Shape: (T, H, W, C)
	# return torch.from_numpy(video_array).permute(3, 0, 1, 2) # Shape: (C, T, H, W)

@csrf_exempt
@api_view(['POST'])
@parser_classes([MultiPartParser, FormParser])
def predict_video(request):
	"""
    Django REST API that accepts video file uploads, extracts 16-frame clips, runs R3D-18 inference, and returns Real/Fake prediction + confidence as a JSONResponse
    
    request: The Django HttpRequest object
    """
	# Step One: Access the pre-loaded model from AppConfig
	try:
		app_config = apps.get_app_config('video_classifier')
		model = app_config.model
	except (LookupError, AttributeError):
		return JsonResponse({'error': 'Video Classifier app not found or model not loaded.'}, status=500)

	if model is None:
		return JsonResponse({'error': 'Model weights not loaded in memory.'}, status=500)

	# Step Two: Retrieve file from request
	video_file = request.FILES.get('file')
	if not video_file:
		return JsonResponse({'error': 'No file provided. Ensure key is "file'}, status=400)

	# Step Three: Validate MIME type
	allowed_mimes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo']
	if video_file.content_type not in allowed_mimes:
		return JsonResponse({'error': f'Unsupported file type: {video_file.content_type}'}, status=400)

	# Step Four: Save to temp file (Handled carefully for OS file-locking)
	_, ext = os.path.splitext(video_file.name or 'upload')
	fd, temp_path = tempfile.mkstemp(suffix=ext)

	try:
		with os.fdopen(fd, 'wb') as tmp:
			for chunk in video_file.chunks():
				tmp.write(chunk)

		# Step Five: Process video into Tensor
		clip_tensor = extract_video_clip_sequential(temp_path, clip_len=16, size=112)

		# Step Six: Run Inference
		model.eval()
		with torch.no_grad():
			# Add batch dimension (1, C, T, H, W)
			input_batch = clip_tensor.unsqueeze(0).to('cpu')

			# Re-seed right before forward pass to catch any middleware interference
			set_deterministic_mode()

			outputs = model(input_batch)
			
			# Convert logits to probabilities
			probs = torch.softmax(outputs, dim=1)
			confidence, predicted = torch.max(probs, 1)

		# Step Seven: Format output
		is_ai = predicted.item() == 1

		return JsonResponse({
			'success': True,
			'filename': video_file.name,
			'prediction': 'AI Generated' if is_ai else 'Human Generated',
			'confidence': float(confidence.item()),
			'probabilities': {
				'Human Generated': float(probs[0][0].item()),
				'AI Generated': float(probs[0][1].item())
				}
			})
	except Exception as e:
		return JsonResponse({'error': f'Inference failed: {str(e)}'}, status=500)
	finally:
		# Step Eight: Clean up temp files regardless of success or failure
		if os.path.exists(temp_path):
			os.remove(temp_path)
