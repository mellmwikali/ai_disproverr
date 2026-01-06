#!/usr/bin/env python
# coding: utf-8

# In[ ]:


get_ipython().system('pip install transformers datasets evaluate accelerate')


# In[ ]:


get_ipython().system('pip freeze')


# In[ ]:


import torch
if torch.cuda.is_available():
  print("CUDA is available! Using GPU.")
  device = torch.device("cuda")
else:
  print("CUDA not available. Using CPU.")
  device = torch.device("cpu")


# In[ ]:


from google.colab import files
uploaded = files.upload()


# In[ ]:


from datasets import load_dataset

FILE_PATH = 'balanced_ai_human_prompts.csv'
TEXT_COLUMN_NAME = 'text'
LABEL_COLUMN_NAME = 'generated'

# load the CSV into a DatasetDict object
raw_datasets = load_dataset('csv', data_files=FILE_PATH)

# Access the main 'train' split (Since we loaded one file)
raw_dataset = raw_datasets['train']

# Rename label column
raw_dataset = raw_dataset.rename_column(LABEL_COLUMN_NAME, "labels")

# split into training and validation sets
raw_dataset = raw_dataset.train_test_split(test_size=0.2, seed=42)

train_dataset = raw_dataset["train"]
val_dataset = raw_dataset["test"]


# In[ ]:


from transformers import AutoTokenizer
MODEL_CHECKPOINT = "distilbert-base-uncased"
tokenizer = AutoTokenizer.from_pretrained(MODEL_CHECKPOINT)

def tokenize_function(examples):
  return tokenizer(
      examples[TEXT_COLUMN_NAME],
      truncation=True,
      max_length=512
  )

# Apply tokenization function across both splits
tokenized_train_dataset = train_dataset.map(tokenize_function, batched=True)
tokenized_val_dataset = val_dataset.map(tokenize_function, batched=True)

# set format to PyTorch Tensors
tokenized_train_dataset.set_format(
    "torch",
    columns=["input_ids", "attention_mask", "labels"]
)
tokenized_val_dataset.set_format(
    "torch",
    columns=["input_ids", "attention_mask", "labels"]
)


# In[ ]:


from transformers import AutoModelForSequenceClassification

NUM_LABELS = 2
model = AutoModelForSequenceClassification.from_pretrained(
    MODEL_CHECKPOINT,
    num_labels=NUM_LABELS
).to(device)


# In[ ]:


import numpy as np
import evaluate

# load accuracy, F1-Score, Precision, and Recall metrics
clf_metrics = evaluate.combine(["accuracy", "f1", "precision", "recall"])

def compute_metrics(eval_pred):
  logits, labels = eval_pred
  # convert logits to the predicted class (0 or 1)
  predictions = np.argmax(logits, axis=-1)

  # compute and return all metrics
  return clf_metrics.compute(predictions=predictions, references=labels)


# In[ ]:


get_ipython().system('pip install -U transformers')


# In[ ]:


from transformers import TrainingArguments

OUTPUT_DIR = '/content/ai_detector_results'

training_args = TrainingArguments(
    output_dir=OUTPUT_DIR,
    learning_rate=2e-5,
    per_device_train_batch_size=16,
    per_device_eval_batch_size=16,
    num_train_epochs=3,
    weight_decay=0.01,
    eval_strategy="epoch",
    save_strategy="epoch",
    load_best_model_at_end=True,
    fp16=True,
    report_to="none"
)


# In[ ]:


from transformers import Trainer
from transformers import DataCollatorWithPadding

data_collator = DataCollatorWithPadding(tokenizer=tokenizer)

# Initialize the Trainer
trainer = Trainer(
    model=model,
    args=training_args,
    train_dataset=tokenized_train_dataset,
    eval_dataset=tokenized_val_dataset,
    tokenizer=tokenizer,
    data_collator=data_collator,
    compute_metrics=compute_metrics,
)

# Start fine-tuning
print("Starting training...")
trainer.train()

# save the final best model
trainer.save_model(OUTPUT_DIR + "/final_best_model")


# In[ ]:


import shutil
from google.colab import files

OUTPUT_ROOT_DIR = "/content/ai_detector_results"
MODEL_FOLDER_TO_ZIP = OUTPUT_ROOT_DIR + "/final_best_model"
ZIP_FILENAME = "ai_detector_final_model.zip"

print(f"Zipping folder: {MODEL_FOLDER_TO_ZIP}...")

shutil.make_archive(
    base_name=ZIP_FILENAME.replace(".zip", ""),
    format='zip',
    root_dir='/content/',
    base_dir=MODEL_FOLDER_TO_ZIP.replace("/content/", "")
)

print(f"Zip file created: /content/{ZIP_FILENAME}")


# In[ ]:


files.download(ZIP_FILENAME)

