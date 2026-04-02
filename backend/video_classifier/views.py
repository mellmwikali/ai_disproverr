"""
This module defines the video classification endpoint for the VideoMAE model
The model's prediction labels, classes, and probabilities have been flipped
Mapping Logic :
    - Model Internals: 0 (deepfake), 1 (real)
    - API output: 1 (AI Generated), 0 (Human Generated)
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

	torch.backends.cudnn.deterministinc = True
	torch.backends.cudnn.benchmark = False

	if hasattr(torch, 'use_deterministic_algorithms'):
		torch.use_deterministic_algorithms(True, warn_only=True)

set_deterministic_mode()

def extract_video_clip_sequential(video_path, processor, clip_len=32):
    """
    This function extracts 32 frames from a video and prepares the tensor for
    the VideoMAE model

    Parameters:
        video_path - The absolute file system path to the temporary video file
        processor - The huggingface processor used for resizing (224x224),
                    rescaling (1/255), and ImageNet normalization
        clip_len - The number of frames required by the model. Default is 32

    Returns:
        torch.Tensor: A 5D tensor of shape (1, clip_len, 3, 224, 224) representing
                      the processed video clip
    """
	cap = cv2.VideoCapture(video_path)
	if not cap.isOpened():
		raise Exception("OpenCV could not open video file.")

	total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
	if total_frames <= 0:
		total_frames = clip_len

	# Evenly sample indices across the video length
	target_indices = set(np.linspace(0, max(0, total_frames - 1), clip_len, dtype=int))

	raw_frames = []
	current_idx = 0

	while len(raw_frames) < clip_len:
		ret, frame = cap.read()
		if not ret:
			# Padding if video is too short
			while len(raw_frames) < clip_len:
				raw_frames.append(np.zeros((224, 224, 3), np.uint8))
			break

		if current_idx in target_indices:
			# VideoMAE requires RGB
			frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
			raw_frames.append(frame)

		current_idx += 1

	cap.release()

	# Processor handles resizing to 224 rescaling, and ImageNet normalization
	inputs = processor(list(raw_frames), return_tensors="pt")
	return inputs['pixel_values']

@csrf_exempt
@api_view(["POST"])
@parser_classes([MultiPartParser, FormParser])
def predict_video(request):
    """
    API endpoint that accepts a video upload and returns a deefake prediction

    It handles model retrieval from Django apps, temporary file storage, inference
    execution, and the label/probability "Full flip" mapping.

    Args:
        request (HttpRequest): Django's request object containing the Multipart
                               video file in request.FILES['file']

    Returns:
        JsonResponse: A JSON object containing:
            - success (bool): True if processing completed
            - filename (str): The name of the analyzed file
            - predicted_class (int): 1 for AI, 0 for human
            - predicted_label (str): "AI Generated" or "Human Generated"
            - confidence (float): Probability of the winning class
            - probabilities (list) [Human_score, AI_score]
    """
	try:
		app_config = apps.get_app_config('video_classifier')
		model = app_config.model
		processor = app_config.processor
		num_frames = app_config.num_frames
	except (LookupError, AttributeError):
		return JsonResponse({'error': 'Video Classifier app or model not loaded.'}, status=500)

	if model is None or processor is None:
		return JsonResponse({'error': 'Model weights not loaded in memory'}, status=500)

	# Retrieve file
	video_file = request.FILES.get('file')
	if not video_file:
		return JsonResponse({'error': 'No file provided. Ensure key is "file"'}, status=400)

	# Validate file type
	allowed_mimes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo']
	if video_file.content_type not in allowed_mimes:
		return JsonResponse({'error': f'Unsupported file type: {video_file.content_type}'}, status=400)

	# save to temp file
	_, ext = os.path.splitext(video_file.name or 'upload')
	fd, temp_path = tempfile.mkstemp(suffix=ext)

	try:
		with os.fdopen(fd, 'wb') as tmp:
			for chunk in video_file.chunks():
				tmp.write(chunk)

		# Process frames (32 frames)
		pixel_values = extract_video_clip_sequential(temp_path, processor, clip_len=num_frames)

		# inference
		model.eval()
		with torch.no_grad():
			# Force determinism before forward pass
			set_deterministic_mode()

			# Move tensor to CPU/Device
			input_batch = pixel_values.to('cpu')
			outputs = model(input_batch)
			logits = outputs.logits

			# Get raw probabilities: [0: deepfake, 1: real]
			probs = torch.softmax(logits, dim=1)[0].tolist()

		# Flip logic
		prob_deepfake = probs[0]
		prob_real = probs[1]

		# Flip probability list: [idx_0: Human, idx_1: AI]
		flipped_probabilities = [prob_real, prob_deepfake]

		# Flip class and labels
		if prob_deepfake > prob_real:
			final_class = 1
			final_label = "AI Generated"
			final_confidence = prob_deepfake
		else:
			final_class = 0
			final_label = "Human Generated"
			final_confidence = prob_real

		return JsonResponse({
			'success': True,
			'filename': video_file.name,
			'predicted_class': final_class,
			'predicted_label': final_label,
			'confidence': float(final_confidence),
			'probabilities': flipped_probabilities
		})
	except Exception as e:
		return JsonResponse({'error': f'Inference failed: {str(e)}'}, status=500)
	finally:
		if os.path.exists(temp_path):
			os.remove(temp_path)
