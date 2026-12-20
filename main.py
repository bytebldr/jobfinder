import sys
import os

# Add backend/jobscrap directory to Python path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "backend", "jobscrap"))

# Import app from backend/jobscrap/api.py
from api import app

if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
