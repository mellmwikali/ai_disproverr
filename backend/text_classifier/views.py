"""Module that contains the logic for the text classification endpoint"""

import torch
from django.http import JsonResponse, HttpResponseBadRequest
import json
from docx import Document
import fitz
from .load_models import tokenizer, model, device, LABEL_NAMES, MAX_LENGTH, load_model
from django.views.decorators.csrf import csrf_exempt
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from rest_framework import status
import tempfile
import os
from django.core.files.uploadedfile import UploadedFile


@csrf_exempt
@api_view(['POST'])
@parser_classes([MultiPartParser, FormParser])
def classify_text_api(request):
    """
    REST API endpoint that accepts text file uploads, runs them through a pre-loaded transformer model and returns JSON with the results of the model predictions.

    Parameters:
        request: Django HttpRequest object

    Returns:
        JSONResponse with either the model prediction outcomes or an error if the analysis fails
    """
    if request.method != 'POST':
        return JsonResponse({"error": "POST required"}, status=400)
    
    file_obj = request.FILES.get('file')
    if not file_obj:
        return JsonResponse({"error": "No file provided"}, status=400)

    # Validate MIME type (text files only)
    allowed_mimes = [
            'text/plain',
            'text/markdown',
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/octet-stream'
        ]

    if file_obj.content_type not in allowed_mimes:
        return JsonResponse({
            "error": f"Invalid MIME type: {file_obj.content_type}. Expected: {allowed_mimes}"
        }, status=400)

    try:
        content = ""

        if ('wordprocessingml.document' in file_obj.content_type or
            file_obj.name.lower().endswith(('.docx', '.doc'))):
            temp_docx_path = None
            try:
                with tempfile.NamedTemporaryFile(suffix='.docx', delete=False) as temp_docx:
                    for chunk in file_obj.chunks():
                        temp_docx.write(chunk)
                    
                    temp_docx_path = temp_docx.name
                    temp_docx.flush()

                    doc = Document(temp_docx_path)
                    content = '\n'.join([para.text for para in doc.paragraphs if para.text.strip()])
            finally:
                if os.path.exists(temp_docx_path):
                    os.unlink(temp_docx_path)

        elif 'pdf' in file_obj.content_type or file_obj.name.lower().endswith('.pdf'):
            file_obj.seek(0)
            pdf_bytes = file_obj.read()
            pdf_doc = fitz.open(stream=pdf_bytes, filetype="pdf")
            content = ""
            for page in pdf_doc:
                content += page.get_text()
            pdf_doc.close()

        else:
            # Read file content
            file_obj.seek(0)
            content = file_obj.read().decode('utf-8', errors='ignore')
        
        if not content.strip():
            return JsonResponse({"error": "Empty file"}, status=400)
        
        # Tokenize using existing tokenizer
        encoding = tokenizer(
            content,
            truncation=True,
            max_length=MAX_LENGTH,
            padding="max_length",
            return_tensors="pt"
        )
        encoding = {k: v.to(device) for k, v in encoding.items()}

        # Predict with existing model
        with torch.inference_mode():
            outputs = model(**encoding)
            probs = torch.softmax(outputs.logits, dim=-1)[0]
            predicted_class = int(torch.argmax(probs))
        
        return JsonResponse({
            "success": True,
            "filename": getattr(file_obj, 'name', 'unknown'),
            "predicted_class": predicted_class,
            "predicted_label": LABEL_NAMES[predicted_class],
            "confidence": float(probs[predicted_class]),
            "probabilities": probs.tolist(),
            "word_count": len(content.split()),
            "preview": content[:20] + "..." if len(content) > 20 else content
        })
    
    except Exception as e:
        return JsonResponse({
            "error": f"Analysis failed: {str(e)}"
        }, status=500)
