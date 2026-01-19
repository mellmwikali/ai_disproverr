"""
This script finetunes the local text model using the uploaded datasets from the admin interface and saves it in the finetuned_models folder

Script Usage:
    python local_trainer.py dataset_file.csv
"""

import argparse
import os
import sys
import json
from pathlib import Path
import evaluate
import numpy as np
import torch
from datetime import datetime
from datasets import load_dataset
from transformers import (
    AutoTokenizer,
    AutoModelForSequenceClassification,
    TrainingArguments,
    Trainer,
    DataCollatorWithPadding,
)

# add Django to Python path
sys.path.append(str(Path(__file__).resolve().parents[1]))
# print(Path(__file__).resolve().parents[1])
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "disprover.settings")

import django
django.setup()

from text_classifier.models import Dataset

BASE_DIR = Path(__file__).resolve().parents[1]
PROD_MODEL_DIR = BASE_DIR / "final_models" / "text_model"
# print(BASE_DIR)
# print(PROD_MODEL_DIR)

# Where to save new fine-tuned models
EXPERIMENTS_DIR = BASE_DIR / "finetuned_models"
EXPERIMENTS_DIR.mkdir(exist_ok=True)
# print(EXPERIMENTS_DIR)

# Name for the run
timestamp = datetime.now().strftime("%Y-%m-%d_%H:%M:%S")
RUN_NAME = f"ai_text_classifier_{timestamp}"
OUTPUT_MODEL_DIR = EXPERIMENTS_DIR / "text_models" / RUN_NAME
OUTPUT_MODEL_DIR.mkdir(exist_ok=True)
# print(OUTPUT_MODEL_DIR)

# take the filename from the command line
parser = argparse.ArgumentParser(description="Fine-tune AI text classifier by filename")
parser.add_argument("filename", help="Path to CSV file (filename or full path)")
args = parser.parse_args()

# Find dataset by name
dataset_path = None
try:
    # look for the filename in media/datasets/
    datasets_dir = Path("media/datasets")
    dataset_path = datasets_dir / args.filename

    if not dataset_path.exists():
        print(f"Error: File '{args.filename}' not found in {datasets_dir}")
        print("Available files:")
        for csv_file in datasets_dir.glob("*.csv"):
            print(f"{csv_file.name}")
        sys.exit(1)
    
    print(f"Using dataset: {dataset_path}")
except Exception as e:
    print(f"Error finding dataset: {e}")
    sys.exit(1)

# Load hyperparameters from the latest ModelConfig
from text_classifier.models import ModelConfig
config = ModelConfig.objects.order_by('-id').first()

if not config:
    print("Error: No ModelConfig found. Create one in Django admin first.")
    sys.exit(1)

print(f"Using config '{config.name}': lr={config.learning_rate}, bs={config.batch_size}, epochs={config.num_epochs}")

hyperparams = {
    "learning_rate": config.learning_rate,
    "batch_size": config.batch_size,
    "num_epochs": config.num_epochs,
    "weight_decay": getattr(config.config_json, 'get', lambda k, d=0.01: d)("weights_decay"),
    "fp16": getattr(config.config_json, 'get', lambda k, d: d)("fp16", False),
}

# Save hyperparameters
hyperparams["run_timestamp"] = timestamp
hyperparams["dataset_filename"] = args.filename
hyperparams["dataset_path"] = str(dataset_path)
hyperparams["config_name"] = config.name
hyperparams["input_model"] = str(PROD_MODEL_DIR)

with open(OUTPUT_MODEL_DIR / "hyperparameters.json", "w") as f:
    json.dump(hyperparams, f, indent=2)

print("Hyperparameters saved.")

# Training
TEXT_COLUMN_NAME = "text"
LABEL_COLUMN_NAME = "generated"
NUM_LABELS = 2

print(f"Loading dataset from {dataset_path}")
raw_datasets = load_dataset("csv", data_files=str(dataset_path))
raw_dataset = raw_datasets["train"]
raw_dataset = raw_dataset.rename_column(LABEL_COLUMN_NAME, "labels")
raw_dataset = raw_dataset.train_test_split(test_size=0.2, seed=42)
train_dataset = raw_dataset["train"]
val_dataset = raw_dataset["test"]

print(f"Loading model from {PROD_MODEL_DIR}")
tokenizer = AutoTokenizer.from_pretrained(PROD_MODEL_DIR)
model = AutoModelForSequenceClassification.from_pretrained(PROD_MODEL_DIR, num_labels=NUM_LABELS)

def tokenize_function(examples):
    return tokenizer(examples[TEXT_COLUMN_NAME], truncation=True, max_length=512)

tokenized_train = train_dataset.map(tokenize_function, batched=True)
tokenized_val = val_dataset.map(tokenize_function, batched=True)

tokenized_train.set_format("torch", columns=["input_ids", "attention_mask", "labels"])
tokenized_val.set_format("torch", columns=["input_ids", "attention_mask", "labels"])

clf_metrics = evaluate.combine(["accuracy", "f1", "precision", "recall"])

def compute_metrics(eval_pred):
    logits, labels = eval_pred
    preds = np.argmax(logits, axis=-1)
    return clf_metrics.compute(predictions=preds, references=labels)

training_args = TrainingArguments(
    output_dir=str(OUTPUT_MODEL_DIR / "checkpoints"),
    learning_rate=hyperparams["learning_rate"],
    per_device_train_batch_size=hyperparams["batch_size"],
    per_device_eval_batch_size=hyperparams["batch_size"],
    num_train_epochs=hyperparams["num_epochs"],
    weight_decay=hyperparams["weight_decay"],
    eval_strategy="epoch",
    save_strategy="epoch",
    load_best_model_at_end=True,
    fp16=hyperparams["fp16"],
    report_to="none",
)

data_collator = DataCollatorWithPadding(tokenizer=tokenizer)
trainer = Trainer(
    model=model,
    args=training_args,
    train_dataset=tokenized_train,
    eval_dataset=tokenized_val,
    tokenizer=tokenizer,
    data_collator=data_collator,
    compute_metrics=compute_metrics,
)

print("Starting Training...")
trainer.train()
print("Training Complete")

print(f"Saving final model to {OUTPUT_MODEL_DIR}")
trainer.save_model(OUTPUT_MODEL_DIR)
tokenizer.save_pretrained(OUTPUT_MODEL_DIR)
print("Done!")