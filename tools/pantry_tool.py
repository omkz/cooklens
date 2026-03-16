import os
import json
from google.cloud import firestore
from dotenv import load_dotenv
from shared_context import current_user_id

load_dotenv()

PANTRY_FILE = "pantry.json"
PANTRY_COLLECTION = "pantries"

# Initialize Firestore Client
try:
    db = firestore.Client()
except Exception:
    db = None

def add_to_pantry(ingredients: list[str]) -> str:
    """Add ingredients (Cloud prioritized, Local fallback)."""
    uid = current_user_id.get()
    pantry = get_pantry()
    pantry.extend(ingredients)
    pantry = list(set(pantry)) 
    
    # Cloud Save
    cloud_status = ""
    if db:
        try:
            db.collection(PANTRY_COLLECTION).document(uid).set({"items": pantry})
            cloud_status = "Cloud synced. "
        except Exception as e:
            cloud_status = f"Cloud sync failed ({e}). "

    # Local Save (For dev redundancy)
    with open(PANTRY_FILE, "w") as f:
        json.dump(pantry, f)
        
    return f"{cloud_status}Added {', '.join(ingredients)} to your pantry ({uid})."

def get_pantry() -> list[str]:
    """Get ingredients for current user (Cloud -> Local fallback)."""
    uid = current_user_id.get()
    
    # Try Cloud
    if db:
        try:
            doc = db.collection(PANTRY_COLLECTION).document(uid).get()
            if doc.exists:
                return doc.to_dict().get("items", [])
        except Exception:
            pass
    
    # Try Local (Note: Local doesn't support multiple uids yet, but safe for dev)
    if os.path.exists(PANTRY_FILE):
        try:
            with open(PANTRY_FILE, "r") as f:
                return json.load(f)
        except Exception:
            return []
            
    return []

def clear_pantry() -> str:
    """Clear pantry for current user."""
    uid = current_user_id.get()
    if db:
        try:
            db.collection(PANTRY_COLLECTION).document(uid).delete()
        except Exception:
            pass
            
    if os.path.exists(PANTRY_FILE):
        os.remove(PANTRY_FILE)
        
    return f"Pantry cleared for user {uid}."
