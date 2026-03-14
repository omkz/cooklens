import json
import os

PANTRY_FILE = "pantry.json"

def add_to_pantry(ingredients: list[str]) -> str:
    """Add ingredients to the virtual pantry."""
    pantry = get_pantry()
    pantry.extend(ingredients)
    pantry = list(set(pantry)) # Remove duplicates
    with open(PANTRY_FILE, "w") as f:
        json.dump(pantry, f)
    return f"Added {', '.join(ingredients)} to pantry. Current pantry: {', '.join(pantry)}"

def get_pantry() -> list[str]:
    """Get the current list of ingredients in the pantry."""
    if not os.path.exists(PANTRY_FILE):
        return []
    with open(PANTRY_FILE, "r") as f:
        return json.load(f)

def clear_pantry() -> str:
    """Clear all ingredients from the pantry."""
    if os.path.exists(PANTRY_FILE):
        os.remove(PANTRY_FILE)
    return "Pantry cleared."
