def detect_ingredients(image_description: str) -> dict:
    """
    Finalize ingredient detection based on visual analysis.
    """
    # In a more advanced version, this could call a specific NER model
    # For now, we trust the multimodal model's description
    return {
        "detected_ingredients": image_description.lower().replace(".", "").split(",")
    }
