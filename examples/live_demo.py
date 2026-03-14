import asyncio
import os
from dotenv import load_dotenv
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.adk.agents.live_request_queue import LiveRequestQueue, LiveRequest
from agent import chef_agent
from google.genai import types
from google.adk.models.google_llm import Gemini

# Monkey-patch Gemini to use v1beta for live API
def patched_live_api_version(self):
    print(f"DEBUG: Using API Version v1beta for model {self.model}")
    return 'v1beta'
Gemini._live_api_version = property(patched_live_api_version)

load_dotenv()

async def live_cooking_session():
    print("🎨 Welcome to CookLens Live Demo!")
    
    session_service = InMemorySessionService()
    await session_service.create_session(app_name="cooklens", user_id="demo_user", session_id="live_session")
    
    runner = Runner(
        app_name="cooklens",
        agent=chef_agent,
        session_service=session_service
    )
    
    live_queue = LiveRequestQueue()
    
    print("🧵 Starting Live Runner...")
    live_task = asyncio.create_task(
        _consume_live_events(runner.run_live(
            user_id="demo_user",
            session_id="live_session",
            live_request_queue=live_queue
        ))
    )
    
    await asyncio.sleep(2)
    print("\n👤 User: I want to cook something quick. What's in my pantry?")
    live_queue.send_content(types.Content(parts=[types.Part.from_text(text="What's in my pantry?")]))
    
    await asyncio.sleep(10)
    print("\n👤 User: Add some garlic and pasta to it.")
    live_queue.send_content(types.Content(parts=[types.Part.from_text(text="Add garlic and pasta to my pantry.")]))
    
    await asyncio.sleep(10)
    print("\n👤 User: Suggest a recipe and set a timer for 1 minutes.")
    live_queue.send_content(types.Content(parts=[types.Part.from_text(text="Suggest a recipe and set a timer for 1 minutes.")]))
    
    await asyncio.sleep(20)
    
    live_task.cancel()
    print("\n🏁 Live Session Ended.")

async def _consume_live_events(agen):
    try:
        async for event in agen:
            if hasattr(event, "text") and event.text:
                print(f"🍳 CookLens: {event.text}", end="", flush=True)
            
            func_calls = event.get_function_calls()
            if func_calls:
                for tc in func_calls:
                    print(f"\n⚙️  [System: Executing {tc.name} with {tc.args}]")
    except asyncio.CancelledError:
        pass
    except Exception as e:
        print(f"\n❌ Error in live session: {e}")

if __name__ == "__main__":
    asyncio.run(live_cooking_session())
