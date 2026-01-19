from django.shortcuts import render
import json
import base64
import io
from django.http import JsonResponse, HttpResponseBadRequest
from django.views.decorators.csrf import csrf_exempt
from PIL import Image
import torch
from .load_model import model, device, transform, LABEL_NAMES

# Create your views here.
@csrf_exempt
def classify_image_api(request):
    if request.method != "POST":
        return HttpResponseBadRequest("POST required")

    # Expect file upload from curl -F or browser form
    image_file = request.FILES.get("image")
    if not image_file:
        return HttpResponseBadRequest("Missing file field 'image'")
    
    try:
        image = Image.open(image_file).convert("RGB")
    except Exception:
        return HttpResponseBadRequest("Invalid image file.")

    input_tensor = transform(image).unsqueeze(0).to(device)

    with torch.inference_mode():
        outputs = model(input_tensor)
        probs = torch.softmax(outputs, dim=1)[0]
        predicted_class = int(torch.argmax(probs))
    
    return JsonResponse({
        "predicted_class": predicted_class,
        "predicted_label": LABEL_NAMES[predicted_class],
        "confidence": float(probs[predicted_class]),
        "probabilities": probs.tolist(),
    })
    
    # try:
    #     body = json.loads(request.body)
    #     img_Data = body["image"]

    #     # decode base64 image
    #     if img_data.startswith('data:image'):
    #         img_data = img_data.split('.')[1]
    #     img_bytes = base64.b64decode(img_data)
    #     image = Image.open(io.BytesIO(img_bytes)).convert('RGB')
    # except Exception as e:
    #     return HttpResponseBadRequest(f"Invalid image: {str(e)}")

    # # Preprocess -> tensor -> GPU
    # input_tensor = transform(image).unsqueeze(0).to(device)

    # # Predict
    # with torch.inference_mode():
    #     outputs = model(input_tensor)
    #     probs = torch.softmax(outputs, dim=1)[0]
    #     predicted_class = int(torch.argmax(probs))
    
    # return JsonResponse({
    #     "predicted_class": predicted_class,
    #     "redicted_label": LABEL_NAMES[predicted_class],
    #     "confidence": float(probs[predicted_class]),
    #     "probabilities": probs.tolist()
    # })