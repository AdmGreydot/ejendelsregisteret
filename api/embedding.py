import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
IMAGE_SEARCH_DIR = PROJECT_ROOT / "image-search"

sys.path.insert(0, str(IMAGE_SEARCH_DIR))

from main import app