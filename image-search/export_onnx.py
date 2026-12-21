
import torch
import torch.nn.functional as F
from transformers import AutoImageProcessor, AutoModel

MODEL_NAME = "facebook/dinov2-base"
OUTPUT_PATH = "dinov2-base.onnx"

processor = AutoImageProcessor.from_pretrained(MODEL_NAME)
model = AutoModel.from_pretrained(MODEL_NAME)
model.eval()

dummy_image = torch.randn(1, 3, 224, 224)

class EmbeddingModel(torch.nn.Module):
    def __init__(self, model):
        super().__init__()
        self.model = model

    def forward(self, pixel_values):
        outputs = self.model(pixel_values=pixel_values)
        embedding = outputs.last_hidden_state[:, 0, :]
        embedding = F.normalize(embedding, p=2, dim=1)
        return embedding

export_model = EmbeddingModel(model)
export_model.eval()

with torch.no_grad():
    torch.onnx.export(
        export_model,
        dummy_image,
        OUTPUT_PATH,
        input_names=["pixel_values"],
        output_names=["embedding"],
        opset_version=17,
        dynamic_axes={
            "pixel_values": {0: "batch_size"},
            "embedding": {0: "batch_size"},
        },
        dynamo=False,
    )

print(f"ONNX model exported to {OUTPUT_PATH}")