from fastapi import FastAPI, UploadFile, File, HTTPException, Header
from PIL import Image
from transformers import AutoImageProcessor, AutoModel
import torch
import io
import os
import secrets
import time

torch.set_num_threads(2)
torch.set_num_interop_threads(1)

app = FastAPI()

MODEL_NAME = "facebook/dinov2-base"

device = "cuda" if torch.cuda.is_available() else "cpu"

HF_TOKEN = os.getenv("HF_TOKEN")

# Model initialization timing
model_start = time.perf_counter()

print("MODEL INITIALIZATION START")

start = time.perf_counter()
processor = AutoImageProcessor.from_pretrained(
    MODEL_NAME,
    token=HF_TOKEN,
)
processor_load_time = time.perf_counter() - start

print(f"PROCESSOR LOAD TIME: {processor_load_time:.3f}s")

start = time.perf_counter()
model = AutoModel.from_pretrained(
    MODEL_NAME,
    token=HF_TOKEN,
).to(device)
model_load_time = time.perf_counter() - start

print(f"MODEL LOAD TIME: {model_load_time:.3f}s")

model.eval()

total_model_load_time = time.perf_counter() - model_start

print(
    f"MODEL INITIALIZATION COMPLETE | "
    f"total={total_model_load_time:.3f}s | "
    f"device={device}"
)


@app.get("/")
def health_check():
    return {"status": "ok"}

@app.post("/embedding")
@app.post("/api/embedding")
async def create_embedding(
    file: UploadFile = File(...),
    x_internal_api_key: str | None = Header(default=None),
):
    request_start = time.perf_counter()

    expected_key = os.getenv("EMBEDDING_API_SECRET")

    if (
        not expected_key
        or not x_internal_api_key
        or not secrets.compare_digest(x_internal_api_key, expected_key)
    ):
        raise HTTPException(status_code=401, detail="Unauthorized")

    try:
        # 1. Read file
        start = time.perf_counter()
        contents = await file.read()
        read_time = time.perf_counter() - start

        # 2. Decode image
        start = time.perf_counter()
        image = Image.open(io.BytesIO(contents)).convert("RGB")
        image_size = image.size
        decode_time = time.perf_counter() - start

        # 3. Preprocessing
        start = time.perf_counter()
        inputs = processor(images=image, return_tensors="pt")
        inputs = {
            key: value.to(device)
            for key, value in inputs.items()
        }
        preprocess_time = time.perf_counter() - start

        # 4. Model inference
        start = time.perf_counter()

        with torch.inference_mode():
            outputs = model(**inputs)

        embedding = outputs.last_hidden_state[:, 0, :]
        embedding = torch.nn.functional.normalize(
            embedding,
            p=2,
            dim=1,
        )

        inference_time = time.perf_counter() - start

        # 5. Convert embedding
        start = time.perf_counter()
        result = embedding[0].cpu().tolist()
        conversion_time = time.perf_counter() - start

        total_time = time.perf_counter() - request_start

        print(
            f"IMAGE EMBEDDING TIMING | "
            f"read={read_time:.3f}s | "
            f"decode={decode_time:.3f}s | "
            f"preprocess={preprocess_time:.3f}s | "
            f"inference={inference_time:.3f}s | "
            f"conversion={conversion_time:.3f}s | "
            f"total={total_time:.3f}s | "
            f"image_size={image_size} | "
            f"device={device}"
        )

        return {
            "embedding": result,
            "dimensions": len(result),
            "model": MODEL_NAME,
        }

    except Exception as error:
        raise HTTPException(status_code=400, detail=str(error))