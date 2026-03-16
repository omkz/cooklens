def report_sightings(elements: list[str]) -> str:
    """
    Update the real-time vision log with elements (ingredients, kitchen tools, objects) 
    currently seen through the camera. Call this whenever new items are detected.
    
    Args:
        elements: A list of names of objects or ingredients spotted.
    """
    # This tool's primary purpose is to trigger a function call event 
    # that the frontend can intercept to update the UI log.
    log_str = ", ".join(elements)
    print(f"[Vision Tool] Reported sightings: {log_str}")
    return f"Vision log updated with: {log_str}"
