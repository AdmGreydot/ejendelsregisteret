from fastapi import FastAPI, UploadFile, File, HTTPException
from PIL import Image
from transformers import AutoImageProcessor, AutoModel
import torch
import io

app = FastAPI()

MODEL_NAME = "facebook/dinov2-base"

device = "cuda" if torch.cuda.is_available() else "cpu"

processor = AutoImageProcessor.from_pretrained(MODEL_NAME)
model = AutoModel.from_pretrained(MODEL_NAME).to(device)
model.eval()


@app.get("/")
def health_check():
    return {"status": "ok"}


@app.post("/embedding")
@app.post("/api/embedding")
async def create_embedding(file: UploadFile = File(...)):
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")

    try:
        contents = await file.read()
        image = Image.open(io.BytesIO(contents)).convert("RGB")

        inputs = processor(images=image, return_tensors="pt")
        inputs = {key: value.to(device) for key, value in inputs.items()}

        with torch.no_grad():
            outputs = model(**inputs)

        embedding = outputs.last_hidden_state[:, 0, :]
        embedding = torch.nn.functional.normalize(embedding, p=2, dim=1)

        return {
            "embedding": embedding[0].cpu().tolist(),
            "dimensions": int(embedding.shape[1]),
            "model": MODEL_NAME
        }

    except Exception as error:
        raise HTTPException(status_code=400, detail=str(error))
