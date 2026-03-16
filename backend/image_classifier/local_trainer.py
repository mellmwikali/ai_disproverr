"""
This module implements the functionality of finetuning a model using data uploaded in the admin interface
"""

import json
import zipfile
import rarfile
import tempfile
import os
import sys
import django
import shutil
import torch
import torch.nn as nn
import torch.optim as optim
import torchvision.models as models
import torchvision.transforms as transforms
from torchvision.datasets import ImageFolder
from torch.utils.data import DataLoader
from tqdm import tqdm
from pathlib import Path
from django.conf import settings
from django.core.management.base import BaseCommand
from django.contrib import admin
from datetime import datetime

sys.path.append(str(Path(__file__).resolve().parents[1]))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ai_disprover.settings')
django.setup()

from image_classifier.models import ImageDataset

BASE_DIR = Path(__file__).resolve().parents[1]
MEDIA_ROOT = Path(settings.MEDIA_ROOT)

class Command(BaseCommand):
    """
    A custom Django management command that re-trains an AI image classifier (ResNet50) using hyperparameters from active.json and a specific ImageDataset.
    
    Methods:
        add_arguments(): Defines the command-line arguments the command accepts
        handle():
    """
    help = 'Retrain model using active.json hyperparameters'

    def add_arguments(self, parser):
        """
        Sets up the CLI interface so users can pass flags for the datasets and output directory
        
        Parameters:
            self: The Command class instance
            parser: argparse.ArgumentParser object
        """
        parser.add_argument('--dataset-id', type=int, help='Specific ImageDataset ID (optional)')
        parser.add_argument('--output-dir', type=str, default=f'finetuned_models', help='Output directory for finetuned model')
    
    def handle(self, *args, **options):
        """
        The method that contains the main execution logic for the retraining workflow, from loading dataset to saving the final model.

        Parameters:
            self: The Command class instance
            *args: Positional arguments
            **options: Named arguments from add_arguments()
        """
        dataset_id = options['dataset_id']
        if not dataset_id:
            self.stdout.write(self.style.ERROR("--dataset-id required!"))
            return

        try:
            dataset = ImageDataset.objects.get(id=dataset_id)
        except ImageDataset.DoesNotExist:
            self.stdout.write(self.style.ERROR(f"Dataset ID {dataset_id} not found"))

        # Read active.json
        active_path = BASE_DIR / "image_classifier" / "config" / "active.json"
        if not active_path.exists():
            self.stdout.write(self.style.ERROR("active.json not found!"))
            return
        
        config = json.loads(active_path.read_text())
        self.stdout.write(self.style.SUCCESS(f"Training {config['name']}"))
        self.stdout.write(f"B:{config['batch_size']} LR:{config['learning_rate']} E:{config['epochs']}")

        # Load hyperparameters
        BATCH_SIZE = config['batch_size']
        NUM_EPOCHS = config['epochs']
        LEARNING_RATE = float(config['learning_rate'])
        NUM_CLASSES = 2

        device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.stdout.write(f"Using device: {device}")

        # Data transforms
        normalize = transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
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

        # Extract ZIP/RAR to temp dir + VALIDATE structure
        with tempfile.TemporaryDirectory() as temp_dir:
            self.stdout.write("Extracting dataset....")

            # Extract ZIP or RAR
            zip_path = dataset.zip_file.path
            if zip_path.endswith('.zip'):
                with zipfile.ZipFile(zip_path, 'r') as zf:
                    zf.extractall(temp_dir)
            elif zip_path.endswith('.rar'):
                with rarfile.RarFile(zip_path, 'r') as rf:
                    rf.extractall(temp_dir)
            else:
                self.stdout.write(self.style.ERROR("Only ZIP/RZR supported"))
                return
            
            # Validate structure
            TRAIN_DIR = Path(temp_dir) / "datasets" / "training_set"
            VAL_DIR = Path(temp_dir) / "datasets" / "test_set"

            required_dirs = [
                TRAIN_DIR / "Real", TRAIN_DIR / "Fake",
                VAL_DIR / "Real", VAL_DIR / "Fake"
            ]

            missing = [d for d in required_dirs if not d.exists()]
            if missing:
                self.stdout.write(self.style.ERROR(
                    f"Invalid structure! Missing: {[d.name for d in missing]}\n"
                    f"Expected: datasets/training_set/[Real,Fake]/datasets/test_set/[Real,Fake]"
                ))
                return

        # load data
        train_data = ImageFolder(TRAIN_DIR, transform=train_transforms)
        val_data = ImageFolder(VAL_DIR, transform=val_transforms)
        train_loader = DataLoader(train_data, batch_size=BATCH_SIZE, shuffle=True, num_workers=2)
        val_loader = DataLoader(val_data, batch_size=BATCH_SIZE, shuffle=False, num_workers=2)

        self.stdout.write(f"Training {len(train_data)}, Val: {len(val_data)}")

        # load baseline + finetune
        baseline_path = BASE_DIR / "final_models" / "image_model" / "best_ai_detector_model.pth"
        model = models.resnet50(weights=None)
        model.load_state_dict(torch.load(baseline_path, map_location=device))

        # Freeze base, replace head
        for param in model.parameters():
            param.requires_grad = False
        
        in_features = model.fc.in_features
        model.fc = nn.Sequential(
            nn.Linear(in_features, 512),
            nn.ReLU(),
            nn.Dropout(0.5),
            nn.Linear(512, NUM_CLASSES)
        )
        model.to(device)

        criterion = nn.CrossEntropyLoss()
        optimizer = optim.AdamW(model.fc.parameters(), lr=LEARNING_RATE)

        # Training Loop
        best_val_accuracy = 0.0

        for epoch in range(NUM_EPOCHS):
            model.train()
            train_loss = 0.0
            for inputs, labels in tqdm(train_loader, desc=f"Train {epoch+1}/{NUM_EPOCHS}"):
                inputs, labels = inputs.to(device), labels.to(device)
                optimizer.zero_grad()
                outputs = model(inputs)
                loss = criterion(outputs, labels)
                loss.backward()
                optimizer.step()
                train_loss += loss.item * inputs.size(0)
            
            avg_train_loss = train_loss / len(train_data)

            # validation
            model.eval()
            val_loss, correct, total = 0.0, 0, 0
            with torch.no_grad():
                for inputs, labels in tqdm(val_loader, desc=f"Val {epoch+1}/{NUM_EPOCHS}"):
                    inputs, labels = inputs.to(device), labels.to(device)
                    outputs = model(inputs)
                    loss = criterion(outputs, labels)
                    val_loss += loss.item() * inputs.size(0)
                    _, predicted = torch.max(outputs, 1)
                    total += labels.size(0)
                    correct += (predicted == labels).sum().item()
            
            val_accuracy = correct / total
            self.stdout.write(f"Epoch {epoch+1}: T:{avg_train_loss:.4f} V:{val_loss/len(val_data):.4f} A:{val_accuracy:.4f}")

            # Save best model to finetuned_models/
            if val_accuracy > best_val_accuracy:
                best_val_accuracy = val_accuracy

                finetuned_dir = BASE_DIR / "finetuned_models" / "image_model"

                timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
                config_name = config['name'].replace(' ', '_').replace('/', '_')
                folder_name = f"{config_name}_{timestamp}"
                model_folder = finetuned_dir / folder_name
                model_folder.mkdir(exist_ok=True)

                # Save .pth + config copy
                model_path = model_folder / "model.pth"
                config_path = model_folder / "config.json"

                torch.save(model.state_dict(), model_path)
                shutil.copy(active_path, config_path)

                self.stdout.write(self.style.SUCCESS(f"Saved to folder: {folder_name}/"))
                self.stdout.write(f"{model_folder}")
                self.stdout.write(f"{model_path.name}")
                self.stdout.write(f"{config_path.name}")