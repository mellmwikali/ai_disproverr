#!/usr/bin/env python
# coding: utf-8

# In[ ]:


import torch
import torch.nn as nn
import torch.optim as optim
import torchvision.models as models
import torchvision.transforms as transforms
from torchvision.datasets import ImageFolder
from torch.utils.data import DataLoader
from tqdm.notebook import tqdm


# In[ ]:


from google.colab import files
print("Please selected your zipped image dataset file to upload:")
uploaded = files.upload()


# In[ ]:


uploaded_file_name = list(uploaded.keys())[0]


# In[ ]:


get_ipython().system('apt install unrar')


# In[ ]:


import os
import shutil

UNZIP_PATH = '/content/dataset_root'

os.makedirs(UNZIP_PATH, exist_ok=True)

get_ipython().system('unrar x -o+ "{uploaded_file_name}" "{UNZIP_PATH}"')


# In[ ]:


if os.path.exists(uploaded_file_name):
  os.remove(uploaded_file_name)


# In[ ]:


TRAIN_DIR = UNZIP_PATH + '/datasets/training_set'
VAL_DIR = UNZIP_PATH + '/datasets/test_set'


# In[ ]:


BATCH_SIZE = 32
NUM_EPOCHS = 10
NUM_CLASSES = 2


# In[ ]:


device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
print(f"Using device: {device}")


# In[ ]:


# Define transformations
normalize = transforms.Normalize(
    mean=[0.485, 0.456, 0.406],
    std=[0.229, 0.224, 0.225]
)

train_transforms = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.RandomHorizontalFlip(),
    transforms.RandomRotation(10),
    transforms.ToTensor(),
    normalize
])

val_transforms = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    normalize
])

# load data
train_data = ImageFolder(TRAIN_DIR, transform=train_transforms)
val_data = ImageFolder(VAL_DIR, transform=val_transforms)

train_loader = DataLoader(train_data, batch_size=BATCH_SIZE, shuffle=True, num_workers=2)
val_loader = DataLoader(val_data, batch_size=BATCH_SIZE, shuffle=False, num_workers=2)

print(f"Training images: {len(train_data)}, validation images: {len(val_data)}")


# In[ ]:


# Load pre-trained ResNet-50
model = models.resnet50(weights=models.ResNet50_Weights.DEFAULT)

# Modify the final layer for binary classification
# Freeze all the base layers (optional, but good for stability in early epochs)
for param in model.parameters():
  param.requires_grad = False

# Replace the final fully connected layer (model.fc)
in_features = model.fc.in_features
model.fc = nn.Sequential(
    nn.Linear(in_features, 512), # add an intermediate dense layer
    nn.ReLU(),
    nn.Dropout(0.5), # Dropout for regularization
    nn.Linear(512, NUM_CLASSES) # Final output layer for 2 classes
)

# Move the modified model to the GPU
model.to(device)

# Define Loss and Optimizer
criterion = nn.CrossEntropyLoss()

# Only optimize the new, un-frozen layers (the classification head)
# Use a very small learning rate for fine-tuning
optimizer = optim.AdamW(model.fc.parameters(), lr=1e-4)


# In[ ]:


# Training loop
best_val_accuracy = 0.0
MODEL_SAVE_PATH = '/content/best_ai_detector_model.pth'

for epoch in range(NUM_EPOCHS):
  # Training Phase
  model.train() # Set model to training mode
  train_loss = 0.0

  # use tqdm to show a progress bar for the training batches
  for inputs, labels in tqdm(train_loader, desc=f"Epoch {epoch+1}/{NUM_EPOCHS} (Train)"):
    inputs, labels = inputs.to(device), labels.to(device)

    optimizer.zero_grad()
    outputs = model(inputs)
    loss = criterion(outputs, labels)

    loss.backward()
    optimizer.step()

    train_loss += loss.item() * inputs.size(0)

  avg_train_loss = train_loss / len(train_data)

  # Validation Phase
  model.eval() # set model to evaluation mode
  val_loss = 0.0
  correct = 0
  total = 0

  with torch.no_grad(): # Critical: Disables gradient calculations during validation
    for inputs, labels in tqdm(val_loader, desc=f"Epoch {epoch+1}/{NUM_EPOCHS} (Val)"):
      inputs, labels = inputs.to(device), labels.to(device)
      outputs = model(inputs)
      loss = criterion(outputs, labels)
      val_loss += loss.item() * inputs.size(0)

      _, predicted = torch.max(outputs.data, 1)
      total += labels.size(0)
      correct += (predicted == labels).sum().item()

  avg_val_loss = val_loss / len(val_data)
  val_accuracy = correct / total

  print(f"\nEpochj {epoch+1} Results:")
  print(f"Train Loss: {avg_train_loss:.4f}, Val Loss: {avg_val_loss:.4f}, Val Accuracy: {val_accuracy:.4f}")

  # Save the best model
  if val_accuracy > best_val_accuracy:
    best_val_accuracy = val_accuracy
    torch.save(model.state_dict(), MODEL_SAVE_PATH)
    print(f">>> New best model saved to {MODEL_SAVE_PATH} with accuracy: {val_accuracy:.4f}")

print("\n--- Training Complete ---")

# Download the saved model
import shutil
from google.colab import files

# zip the saved file
get_ipython().system('zip -r final_ai_detector_model.zip {MODEL_SAVE_PATH}')

# trigger the browser download
files.download('final_ai_detector_model.zip')
print("Model download initiated. Please check your browser.")

