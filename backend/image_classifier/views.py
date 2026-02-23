"""Module containing the model processing logic for the image data sent from the client"""

from django.shortcuts import render
import json
import base64
import io
from django.http import JsonResponse, HttpResponseBadRequest
from django.views.decorators.csrf import csrf_exempt
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.decorators import api_view
from PIL import Image
import torch
from .load_model import model, device, transform, LABEL_NAMES


@csrf_exempt
@api_view(['POST'])
def classify_image_api(request):
    """
    REST API endpoint that uses the PytOrch model to make inference about the type of image and returns the results of the inference to the frontend
    
    Parameters:
        request: Django HttpRequest object

    Returns:
        JSON response with the model prediction results
    """
    if request.method != 'POST':
        return JsonResponse({'error': 'POST required'}, status=400)
    
    image_file = request.FILES.get("file")
    if not image_file:
        return JsonResponse({'error': "Missing file field 'file'"}, status=400)
    
    # Validate MIME type
    allowed_mimes = ['image/jpeg', 'image/png', 'image/gif', 'image/bmp', 'image/webp']
    if image_file.content_type not in allowed_mimes:
        return JsonResponse({
            'error': f"Invalid image type: {image_file.content_type}"
        }, status=400)
    
    try:
        image = Image.open(image_file).convert("RGB")
    except Exception as e:
        return JsonResponse({'error': f"Invalid image: {str(e)}"}, status=400)
    
    input_tensor = transform(image).unsqueeze(0).to(device)

    with torch.inference_mode():
        outputs = model(input_tensor)
        probs = torch.softmax(outputs, dim=1)[0]
        predicted_class = int(torch.argmax(probs))
    
    return JsonResponse({
        "success": True,
        "filename": image_file.name,
        "predicted_class": predicted_class,
        "predicted_label": LABEL_NAMES[predicted_class],
        "confidence": float(probs[predicted_class]),
        "probabilities": probs.tolist(),
    })