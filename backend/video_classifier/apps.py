"""
A module that defines a class that loads the app configurations into memory when the server
starts but only once during normal web requests
"""

from django.apps import AppConfig
import os
from .load_model import load_video_model

class VideoClassifierConfig(AppConfig):
	"""
	The class that defines the configurations for the app

	Attributes:
		name (str): Internal Django identifier for the app
		model (VideoMAEForVideoClassification): The loaded model instance
		processor (VideoMAEImageProcessor): The image preprocessing instance
		num_frames (int): The required number of frames for this model

	Methods:
		ready(): Runs custom startup code when Django initializes the app
	"""
	name = 'video_classifier'
	model = None
	processor = None
	num_frames = 16

	def ready(self):
		if os.environ.get('RUN_MAIN') == 'true':
			bundle = load_video_model()
			if bundle:
				self.model = bundle['model']
				self.processor = bundle['processor']
				self.num_frames = bundle['num_frames']
				print(f"VideoClassifier Ready: Active with {self.num_frames} frames.")
