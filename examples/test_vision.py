import os
import asyncio
from dotenv import load_dotenv
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from agent import chef_agent
from google.genai import types
import PIL.Image

load_dotenv()

async def test_multimodal():
    image_path = "/home/omz/.gemini/antigravity/brain/bc40ca3b-ee3b-4373-9978-440339378390/test_ingredients_1773441088688.png"
    
    session_service = InMemorySessionService()
    # Await session creation
    await session_service.create_session(app_name="cooklens", user_id="test_user", session_id="session_test")
    
    runner = Runner(
        app_name="cooklens",
        agent=chef_agent,
        session_service=session_service
    )
    
    print(f"Testing with image: {image_path}")
    
    with open(image_path, "rb") as f:
        image_bytes = f.read()

    # Use run_async for better integration in async code
    response_gen = runner.run_async(
        user_id="test_user",
        session_id="session_test",
        new_message=types.Content(
            role="user",
            parts=[
                types.Part.from_text(text="What ingredients do you see in this image, and what can I cook with them?"),
                types.Part.from_bytes(data=image_bytes, mime_type="image/png")
            ]
        )
    )
    
    print("\nCookLens Response:")
    async for event in response_gen:
        print(f"\n[EVENT: {type(event).__name__}]")
        if hasattr(event, "text") and event.text:
            print(event.text, end="", flush=True)
        
        # Check for function calls
        func_calls = event.get_function_calls()
        if func_calls:
            for tc in func_calls:
                print(f"\n[Tool Call: {tc.name}({tc.args})]")
                
        # Check for function responses
        func_responses = event.get_function_responses()
        if func_responses:
            for tr in func_responses:
                print(f"\n[Tool Response: {tr.response}]")
                
        # If it's none of the above, print a marker
        if not (hasattr(event, "text") and event.text) and not func_calls and not func_responses:
            pass # Skip empty events
    print()

if __name__ == "__main__":
    asyncio.run(test_multimodal())
