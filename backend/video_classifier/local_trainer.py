"""
Local script that can be used to finetune the video model on datasets uploaded in the admin interface
"""

import os
import django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ai_disprover.settings')

import json
import tempfile
import shutil
import torch
import torch.nn as nn
import torch.optim as optim
import torchvision.models.video as video_models
import torchvision.transforms as transforms
import cv2
import zipfile
import rarfile
from torch.utils.data import DataLoader, Dataset
from torchvision.datasets import ImageFolder
from tqdm import tqdm
from pathlib import Path
from django.conf import settings
from django.core.management.base import BaseCommand
from datetime import datetime
import numpy as np
from video_classifier.models import VideoDataset
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[1]

class Deepfake3dDataset(Dataset):
    """Extract 16-frame clips from videos"""
    def __init__(self, video_paths, labels, clip_len=16, size=112):
        self.video_path = video_paths
        self.labels = labels
        self.clip_len = clip_len
        self.size = size
    
    def __len__(self):
        return len(self.video_paths)
    
    def __getitem__(self, idx):
        path = self.video_paths[idx]
        label = self.labels[idx]

        cap = cv2.VideoCapture(str(path))
        frames = []
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

        # Evenly spaced frames
        if total_frames < self.clip_len:
            indices = np.tile(np.arange(total_frames), self.clip_len // total_frames + 1)[:self.clip_len]
        else:
            indices = np.linspace(0, total_frames - 1, self.clip_len, dtype=int)
        
        for i in indices:
            cap.set(cv2.CAP_PROP_POS_FRAMES, i)
            ret, frame = cap.read()
            if ret:
                frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                frame = cv2.resize(frame, (self.size, self.size))
                frame = frame.astype(np.float32) / 255.0
                frames.append(frame)
            else:
                frames.append(np.zeros((self.size, self.size, 3), np.float32))
        cap.release()

        video_array = np.array(frames)
        video_tensor = torch.from_numpy(video_array).permute(3, 0, 1, 2)    # C,T,H,W
        return video_tensor, torch.tensor(label, dtype=torch.long)

class Command(BaseCommand):
    help = 'Finetune video 3D CNN using active.json + ImageDataset'

    def add_arguments(self, parser):
        parser.add_argument('--dataset-id', type=int, required=True, help='ImageDataset ID containing video ZIP/RAR')
        
    def handle(self, *args, **options):
        dataset_id = options['dataset_id']

        # Get dataset
        try:
            dataset = VideoDataset.objects.get(id=dataset_id)
            self.stdout.write(self.style.SUCCESS(f"Dataset: {dataset.name}"))
        except VideoDataset.DoesNotExist:
            self.stdout.write(self.style.ERROR(f"Dataset ID {dataset_id} not found"))
            return
        
        # Read active.json
        active_path = BASE_DIR / "video_classifier" / "config" / "active.json"
        if not active_path.exists():
            self.stdout.write(self.style.ERROR("Active.json not found"))
            return
        
        config = json.loads(active_path.read_text())
        self.stdout.write(self.style.SUCCESS(f"Vidoe Training: {config['name']}"))
        self.stdout.write(f"Clip:{config['clip_len']} Size: {config['frame_size']} B:{config['batch_size']} LR:{config['learning_rate']} E:{config['epochs']}")

        # Hyperparameters
        CLIP_LEN = config['clip_len']
        FRAME_SIZE = config['frame_size']
        BATCH_SIZE = config['batch_size']
        NUM_EPOCHS = config['epochs']
        LEARNING_RATE = float(config['learning_rate'])
        NUM_CLASSES = config['num_classes']

        device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.stdout.write(f"Device: {device}")

        # Extract ZIP/RAR to get Video paths
        video_paths, labels = [], []
        with tempfile.TemporaryDirectory() as temp_dir:
            self.stdout.write("Extracting videos...")

            zip_path = Path(dataset.zip_file.path)
            if zip_path.suffix.lower() == '.zip':
                with zipfile.ZipFile(zip_path, 'r') as zf:
                    zf.extractall(temp_dir)
            elif zip_path.suffix.lower() == '.rar':
                with rarfile.RarFile(zip_path, 'r') as rf:
                    rf.extractall(temp_dir)
            else:
                self.stdout.write(self.style.ERROR("Only ZIP/RAR supported"))
                return
            
            # Find videos in expected structure
            train_real = Path(temp_dir) / "datasets" / "training_set" / "Real"
            train_fake = Path(temp_dir) / "datasets" / "training_set" / "Fake"

            for video_path in train_real.glob("*.mp4"):
                video_paths.append(video_path)
                labels.append(0)    # real
            for video_path in train_fake.glob("*.mp4"):
                video_paths.append(video_path)
                labels.append(1)    # fake
            
            if not video_paths:
                self.stdout.write(self.style.ERROR("No MP4 Videos Found!"))
                return
        
        # Create dataset/loader
        train_dataset = Deepfake3dDataset(video_paths, labels, CLIP_LEN, FRAME_SIZE)
        train_loader = DataLoader(train_dataset, batch_size=BATCH_SIZE, shuffle=True, num_workers=2)
        self.stdout.write(f"{len(video_paths)} videos loaded")

        # Load Baseline 3D CNN
        baseline_path = BASE_DIR / "final_models" / "video_model" / "best_model_iteration05.pth"
        if not baseline_path.exists():
            self.stdout.write(self.style.ERROR(f"Baseline model missing: {baseline_path}"))
            return
        
        model = video_models.r3d_18(weights=None)
        model.load_state_dict(torch.load(baseline_path, map_location=device))

        # Replace head for binary classification
        num_features = model.fc.in_features
        model.fc = nn.Linear(num_features, NUM_CLASSES)
        model.to(device)

        criterion = nn.CrossEntropyLoss()
        optimizer = optim.Adam(model.fc.parameters(), lr=LEARNING_RATE) # finetune head only

        self.stdout.write("Starting video model finetuning")

        # Training loop
        best_val_accuracy = 0.0

        for epoch in range(NUM_EPOCHS):
            model.train()
            train_loss = 0.0

            pbar = tqdm(train_loader, desc=f"Video Epoch {epoch+1}/{NUM_EPOCHS}")
            for inputs, labels in pbar:
                inputs, labels = inputs.to(device), labels.to(device)

                optimizer.zero_grad()
                outputs = model(inputs)
                loss = criterion(outputs, labels)
                loss.backward()
                optimizer.step()

                train_loss += loss.item()
                pbar.set_postfix(loss=f"{loss.item():.4f}")
            
            avg_train_loss = train_loss / len(train_loader)
            self.stdout.write(f"Epoch {epoch+1}: Loss={avg_train_loss:.4f}")

            # Save best model to timestamped folder
            if avg_train_loss > best_val_accuracy or epoch == 0:
                best_val_accuracy = avg_train_loss

                finetuned_dir = BASE_DIR / "finetuned_models" / "video_models"
                timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
                config_name = config['name'].replace(' ', '_').replace('/', '_')
                folder_name = f"{config_name}_{timestamp}"
                model_folder = finetuned_dir / folder_name
                model_folder.mkdir(exist_ok=True)

                model_path = model_folder / "model.pth"
                config_path = model_folder / "config.json"

                torch.save(model.state_dict(), model_path)
                shutil.copy(active_path, config_path)

                self.stdout.write(self.style.SUCCESS(f"NEW BEST VIDEO: {folder_name}/"))
                self.stdout.write(f"{model_folder}")
            
        self.stdout.write(self.style.SUCCESS("Video finetuning complete!"))