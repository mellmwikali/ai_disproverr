# load_model.py
import torch
from transformers import VideoMAEForVideoClassification, VideoMAEImageProcessor
from pathlib import Path

def load_video_model():
	"""This function loads VideoMAE architecture and weights from local JSON/Safetensors"""
	print("Starting VideoMAE model load...")

	BASE_DIR = Path(__file__).resolve().parents[1]
	# Path to the Folder containing the video model files
	model_dir = BASE_DIR / "final_models" / "video_model"

	try:
		# 1. Load the preprocessor (preprocessor_config.json) to handle the resizing to 224 and the imageNet normalization
		processor = VideoMAEImageProcessor.from_pretrained(model_dir)

		# 2. Load the Model (config.json + model.safetensors)
		model = VideoMAEForVideoClassification.from_pretrained(
			model_dir,
			local_files_only=True
		)

		model.eval()
		print(f"VideoMAE ready: Labels: {model.config.id2label}")

		return {"model": model, "processor": processor}

	except Exception as e:
		print(f"VideoMAE init failed: {e}")
		return None

# apps.py
from django.apps import AppConfig
import os
from .load_model import load_video_model

class VideoClassifierConfig(AppConfig):
	name = 'video_classifier'
	model = None
	processor = None	# Stores the prep-logic

	def ready(self):
		if os.environ.get('RUN_MAIN') == 'true':
			bundle = load_video_model()
			if bundle:
				self.model = bundle['model']
				self.processor = bundle['processor']
				print("VideoClassifier: Model and Processor loaded into memory")


# views.py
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

def extract_video_clip_sequential(video_path, porcessor, clip_len=16):
	"""Extract 16 frames and pre-processes them for VideoMAE"""
	cap = cv2.VideoCapture(video_path)
	if not cap.isOpened():
		raise Exception("OpenCV could not open video file")

	total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
	if total_frames <= 0:
		total_frames = clip_len

	# Generate 16 indices evenly across the video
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
			frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
			raw_frames.append(frame)

		current_idx += 1
	cap.release()

	# Preprocessor handles resizing to 224, rescaling, and normalizing,
	# returning a tensor of shape: (1, 16, 3, 224, 224)
	inputs = processor(list(raw_frames), return_tensors="pt")
	return inputs["pixel_values"]

@csrf_exempt
@api_view(['POST'])
@parser_classes([MultiPartParser, FormParser])
def predict_video(request):
	# Step One. Get model and preprocessor from apps
	try:
		app_config = apps.get_app_config('video_classifier')
		model = app_config.model
		processor = app_config.processor
	except (LookupError, AttributeError):
		return JsonResponse({'error': 'Video classifier app not found or model not loaded.'}, status=500)

	if model is None or processor is None:
		return JsonResponse({'error': 'Model or processor not loaded in Memory'})

	# Step Two: Retrieve files from request
	video_file = request.FILES.get('file')
	if not video_file:
		return JsonResponse({'error': 'No file provided. Ensure key is "file'}, status=400)

	# Step Three: Validate MIME type
	allowed_mimes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo']
	if video_file.content_type not in allowed_mimes:
		return JsonResponse({'error': f'Unsupported file type: {video_file.content_type}'}, status=400)

	# Step Four: Save to temp file
	_, ext = os.path.splitext(video_file.name or 'upload')
	fd, temp_path = tempfile.mkstemp(suffix=ext)

	try:
		with os.fdopen(fd, 'wb') as tmp:
			for chunk in video_file.chunks():
				tmp.write(chunk)

		# Step Five: Process video into the correct VideoMAE Tensor
		pixel_values = extract_video_clip_sequential(temp_path, processor, clip_len=16)

		# Step Six: Run Inference
		model.eval()
		with torch.no_grad():
			# VideoMAE expects (Batch, Time, Channels, Height, Width)
			# pixel_values is already sheped correctly by the processor
			input_batch = pixel_values.to('cpu')

			outputs = model(input_batch)
			logits = outputs.logits

			# Convert logits to probabilities
			probs = torch.softmax(logits, dim=1)
			confidence, predicted = torch.max(probs, 1)

		# Step Seven: Format output based on config,json (0: real, 1: fake)
		prediction_idx = predicted.item()
		label_map = {0: 'Human Generated', 1: 'AI Generated'}

		return JsonResponse({
			'success': True,
			'filename': video_file.name,
			'predicted_class': prediction_idx,
			'predicted_label': label_map.get(prediction_idx, "Unknown"),
			'confidence': float(confidence.item())	,
			'probabilities': probs[0].tolist()
		})

	except Exception as e:
		return JsonResponse({'error': f'Inference failed: {str(e)}'}, status=500)
	finally:
		# Step Eight: Clean up temp files
		if os.path.exists(temp_path):
			os.remove(temp_path)