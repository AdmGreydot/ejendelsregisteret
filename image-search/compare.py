
from pathlib import Path
from PIL import Image
from transformers import AutoImageProcessor, AutoModel
import torch
import torch.nn.functional as F

MODEL_NAME = "facebook/dinov2-base"

device = "cuda" if torch.cuda.is_available() else "cpu"

processor = AutoImageProcessor.from_pretrained(MODEL_NAME)
model = AutoModel.from_pretrained(MODEL_NAME).to(device)
model.eval()

IMAGE_DIR = Path("test-images")
QUERY_IMAGE = IMAGE_DIR / "image1 (1).jpg"


def get_embedding(image_path):
    image = Image.open(image_path).convert("RGB")

    inputs = processor(images=image, return_tensors="pt")
    inputs = {
        key: value.to(device)
        for key, value in inputs.items()
    }

    with torch.no_grad():
        outputs = model(**inputs)

    embedding = outputs.last_hidden_state[:, 0, :]

    embedding = F.normalize(embedding, p=2, dim=1)

    return embedding


image_extensions = {".jpg", ".jpeg", ".png", ".webp"}

images = [
    path
    for path in IMAGE_DIR.iterdir()
    if path.suffix.lower() in image_extensions
]

embeddings = {}

for image_path in images:
    print(f"Processing: {image_path.name}")

    embeddings[image_path.name] = get_embedding(image_path)

print(f"\nProcessed {len(embeddings)} images")




print(f"\nSearch image: {QUERY_IMAGE.name}\n")

query_embedding = get_embedding(QUERY_IMAGE)

results = []

for image_name, embedding in embeddings.items():
    if image_name == QUERY_IMAGE.name:
        continue

    similarity = F.cosine_similarity(
        query_embedding,
        embedding
    ).item()

    results.append({
        "image": image_name,
        "similarity": similarity
    })

results.sort(
    key=lambda result: result["similarity"],
    reverse=True
)

print("Most similar images:\n")

for result in results:
    print(
        f'{result["image"]}: '
        f'{result["similarity"]:.4f}'
    )
