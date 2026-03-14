def get_recipe_details(recipe_name: str) -> dict:
    """
    Get detailed instructions and ingredients for a specific recipe.
    """
    # In a real app, this could fetch from a database or a cooking API
    # For the hackathon, we can provide a few curated ones or let the agent generate them
    return {
        "recipe_name": recipe_name,
        "instructions": [
            "Prepare your ingredients.",
            "Follow the cooking steps carefully.",
            "Enjoy your meal!"
        ]
    }
