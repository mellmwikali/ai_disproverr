"""
This module defines the video classification endpoint for the VideoMAE model
Mapping Prediction Logic :
	- Model Internals: 0 (real), 1 (fake)
	- API output: 0 (Human Generated), 1 (AI Generated)
	- Probability Array: [idx_0: Human, idx_1: AI]
"""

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

def set_deterministic_mode(seed=42):
	"""
	This function ensures consistent results across different runs by fixing seeds
	and disabling non-deterministic GPU/CPU optimizations

	Parameters:
		seed: The integer seed used to initialize random state. Default is 42

	Returns:
		None
	"""
	random.seed(seed)
	np.random.seed(seed)
	torch.manual_seed(seed)
	if torch.cuda.is_available():
		torch.cuda.manual_seed_all(seed)

	torch.backends.cudnn.deterministic = True
	torch.backends.cudnn.benchmark = False

	if hasattr(torch, 'use_deterministic_algorithms'):
		torch.use_deterministic_algorithms(True, warn_only=True)

set_deterministic_mode()

def extract_video_clip_sequential(video_path, processor, clip_len=16):
	"""
	Extracts exactly clip_len frames from a video and prepares the model tensor.

	Args:
		- video_path (str): Path to the temporary video file on disk
		- processor (VideoMAEImageProcessor): Processor for normalization and resizing
		- clip_len (int): Number of frames to extract (Default 16)

	Returns:
		torch Tensor: Preprocessed 5D tensor ready for the VideoMAE forward pass
	"""
	cap = cv2.VideoCapture(video_path)
	if not cap.isOpened():
		raise Exception("OpenCV could not open video file.")

	total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
	if total_frames <= 0:
		total_frames = clip_len

	target_indices = set(np.linspace(0, max(0, total_frames - 1), clip_len, dtype=int))

	raw_frames = []
	current_idx = 0

	while len(raw_frames) < clip_len:
		ret, frame = cap.read()
		if not ret:
			while len(raw_frames) < clip_len:
				raw_frames.append(np.zeros((224, 224, 3), np.uint8))
				break

		if current_idx in target_indices:
			frame - cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
			raw_frames.append(frame)
		current_idx += 1
	cap.release()
	inputs = processor(list(raw_frames), return_tensors="pt")
	return inputs['pixel_values']

@csrf_exempt
@api_view(["POST"])
@parser_classes([MultiPartParser, FormParser])
def predict_video(request):
	"""
	API Endpoint that receives a video and returns an AI vs Human classification
	
	Args:
		request (HttpRequest): The Django request containing the file uploaded by the user

	Returns:
		JsonResponse: A Json response containing:
			- success (bool): Indicator of successful processing
			- filename (str): Name of the uploaded file
			- predicted_class (int): 1 for AI, 0 for human
			- predicted_label (str): Descriptive label
			- confidence (float): Probability score of the winner
			- probabilities (list): [Human_score, AI_score]
	"""
	try:
		app_config = apps.get_app_config('video_classifier')
		model = app_config.model
		processor = app_config.processor
		num_frames = app_config.num_frames
	except (LookupError, AttributeError):
		return JsonResponse({'error': 'Video Classifier app or model not loaded.'}, status=500)

	if model is None:
		return JsonResponse({'error': 'Model weights not loaded in memory.'}, status=500)

	video_file = request.FILES.get('file')
	if not video_file:
		return JsonResponse({'error': 'No file provided. Ensure key is "file"'}, status=400)

	allowed_mimes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo']
	if video_file.content_type not in allowed_mimes:
		return JsonResponse({'error': f'Unsupported file type: {video_file.content_type}'}, status=400)

	fd, temp_path = tempfile.mkstemp(suffix=os.path.splitext(video_file.name)[1])

	try:
		with os.fdopen(fd, 'wb') as tmp:
			for chunk in video_file.chunks():
				tmp.write(chunk)

		pixel_values = extract_video_clip_sequential(temp_path, processor, clip_len=num_frames)

		model.eval()
		with torch.no_grad():
			set_deterministic_mode()
			outputs = model(pixel_values.to('cpu'))
			logits = outputs.logits
			probs = torch.softmax(logits, dim=1)[0].tolist()

		prob_human = probs[0]
		prob_ai = probs[1]

		if prob_ai > prob_human:
			final_class = 1
			final_label = "AI Generated"
			final_confidence = prob_ai
		else:
			final_class = 0
			final_label = "Human Generated"
			final_confidence = prob_human

		return JsonResponse({
			'success': True,
			'filename': video_file.name,
			'predicted_class': final_class,
			'predicted_label': final_label,
			'confidence': float(final_confidence),
			'probabilities': [prob_human, prob_ai]
		})
	except Exception as e:
		return JsonResponse({'error': f'Inference failed: {str(e)}'}, status=500)
	finally:
		if os.path.exists(temp_path):
			os.remove(temp_path)
