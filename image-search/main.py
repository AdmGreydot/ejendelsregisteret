
from fastapi import FastAPI, UploadFile, File, HTTPException, Header
from PIL import Image
import onnxruntime as ort
import numpy as np
import io
import os
import secrets
import time

app = FastAPI()

MODEL_PATH = os.path.join(
    os.path.dirname(__file__),
    "dinov2-base.onnx",
)

device = "cpu"

# Configure ONNX Runtime
session_options = ort.SessionOptions()
session_options.intra_op_num_threads = 2
session_options.inter_op_num_threads = 1
session_options.graph_optimization_level = (
    ort.GraphOptimizationLevel.ORT_ENABLE_ALL
)

model_start = time.perf_counter()

session = ort.InferenceSession(
    MODEL_PATH,
    sess_options=session_options,
    providers=["CPUExecutionProvider"],
)

model_load_time = time.perf_counter() - model_start

print(
    f"ONNX MODEL INITIALIZATION COMPLETE | "
    f"total={model_load_time:.3f}s | "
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
        or not secrets.compare_digest(
            x_internal_api_key,
            expected_key,
        )
    ):
        raise HTTPException(
            status_code=401,
            detail="Unauthorized",
        )

    try:
        # 1. Read file
        start = time.perf_counter()
        contents = await file.read()
        read_time = time.perf_counter() - start

        # 2. Decode image
        start = time.perf_counter()
        image = Image.open(
            io.BytesIO(contents)
        ).convert("RGB")
        image_size = image.size
        decode_time = time.perf_counter() - start

        # 3. Preprocessing
        start = time.perf_counter()

        image = image.resize((224, 224), Image.Resampling.BICUBIC)

        image_array = np.asarray(image).astype(np.float32) / 255.0

        mean = np.array(
            [0.485, 0.456, 0.406],
            dtype=np.float32,
        )
        std = np.array(
            [0.229, 0.224, 0.225],
            dtype=np.float32,
        )

        image_array = (image_array - mean) / std

        pixel_values = np.transpose(
            image_array,
            (2, 0, 1),
        )[None, ...]

        preprocess_time = time.perf_counter() - start

        # 4. Inference
        start = time.perf_counter()

        outputs = session.run(
            ["embedding"],
            {"pixel_values": pixel_values},
        )

        embedding = outputs[0][0]

        inference_time = time.perf_counter() - start

        # 5. Convert embedding
        start = time.perf_counter()
        result = embedding.tolist()
        conversion_time = time.perf_counter() - start

        total_time = time.perf_counter() - request_start

        print(
            f"ONNX IMAGE EMBEDDING TIMING | "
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
            "model": "facebook/dinov2-base",
        }

    except Exception as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )