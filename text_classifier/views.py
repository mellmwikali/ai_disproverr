import torch
from django.http import JsonResponse, HttpResponseBadRequest
import json
from .load_models import tokenizer, model, device, LABEL_NAMES, MAX_LENGTH, load_model
from django.views.decorators.csrf import csrf_exempt
# from .apps import TextClassifierConfig

LABEL_NAMES = {0: "human", 1: "ai_generated"}

# Create your views here.
@csrf_exempt
def classify_text_api(request):
    if request.method != "POST":
        return HttpResponseBadRequest("POST required")
    
    
    try:
        text = json.loads(request.body)["text"]
    except (json.JSONDecodeError, KeyError):
        return HttpResponseBadRequest("Invalid JSON. Expected: {'text': '...'}")

    load_model()    # heavy load only on the first request
    
    # Tokenize using loaded tokenizer
    encoding = tokenizer(
        text, truncation=True, max_length=MAX_LENGTH, padding="max_length", return_tensors="pt"
    )
    encoding = {k: v.to(device) for k, v in encoding.items()}

    # redict with loaded model
    with torch.inference_mode():
        outputs = model(**encoding)
        probs = torch.softmax(outputs.logits, dim=-1)[0]
        predicted_class = int(torch.argmax(probs))
    
    return JsonResponse({
        "predicted_class": predicted_class,
        "predicted_label": LABEL_NAMES[predicted_class],
        "confidence": float(probs[predicted_class]),
        "probabilities": probs.tolist()
    })

# @csrf_exempt
# @torch.inference_mode()
# def classify_text_api(request):
#     if request.method != "POST":
#         return HttpResponseBadRequest("Only POST is allowed")
    
#     # read JSON body
#     try:
#         body = request.body
#         print(body)
#         data = json.loads(body)
#         text = data["text"]
#     except (json.JSONDecodeError, KeyError):
#         return HttpResponseBadRequest("Invalid Json. Expected: {'text': '...'}")
    
#     # Tokenize input text
#     encoding = tokenizer(
#         text,
#         truncation=True,
#         max_length=512,
#         padding="max_length",
#         return_tensors="pt"
#     )

#     # move tensors to the same device as the model
#     encoding = {k: v.to(device) for k, v in encoding.items()}

#     # run model
#     outputs = model(**encoding) # forward pass
#     logits = outputs.logits     # shape [1, num_labels]

#     # Convert logits to probabilities and predicted label
#     probs = torch.softmax(logits, dim=-1)[0]        # [num_labels]
#     predicted_class_id = int(torch.argmax(probs))   # 0 or 1
#     probabilities = probs.tolist()

#     # Return JSON response
#     return JsonResponse({
#         "predicted_class": predicted_class_id,
#         "probabilities": probabilities,
#     })

# @csrf_exempt
# def detect_text_api(request):
#     if request.method != 'POST':
#         return JsonResponse({'error': 'Please use a POST request'}, status=405)
    
#     # 1. Get text from the POST data or raw body
#     input_text = request.POST.get('text', '') or request.body.decode('utf-8')

#     if not input_text or len(input_text.strip()) < 5:
#         return JsonResponse({'error': 'Text is too short or empty'}, status=400)

#     try:
#         # 2. Tokenize (Prepare the text for DistilBERT)
#         inputs = TextClassifierConfig.tokenizer(
#             input_text,
#             return_tensors="pt",
#             padding=True,
#             truncation=True,
#             max_length=512
#         )

#         # 3. Inference (Predict)
#         with torch.no_grad():
#             outputs = TextClassifierConfig.model(**inputs)

#             # convert model outputs (logits) into probabilities using Softmax
#             probabilities = torch.nn.functional.softmax(outputs.logits, dim=-1)

#             # Get the highest score and its index
#             confidence, prediction_idx = torch.max(probabilities, dim=-1)

#             confidence_score = confidence.item()
#             label_id = prediction_idx.item()
        
#         # 4. Map the label (0 or 1) to a readable string
#         label_map = {0: "Human-Written", 1: "AI-Generated"}
#         result_label = label_map.get(label_id, "UnKnown")

#         return JsonResponse({
#             'status': 'success',
#             'prediction': result_label,
#             'confidence': f"{confidence_score * 100:.2f}%",
#             'text_length': len(input_text)
#         })
        
#     except Exception as e:
#         return JsonResponse({'status': 'error', 'message': str(e)}, status=500)