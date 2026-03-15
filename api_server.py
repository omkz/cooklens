from fastapi import FastAPI, UploadFile, File, Form
from contextlib import asynccontextmanager
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import uvicorn
import asyncio
import base64
import json
from agent import chef_agent
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types

# ────────────────────────────────────────────
# Monkey-patch: fix ADK bug where response_modalities is passed as str, not Modality enum
# This causes Pydantic serialization to fail (1007 invalid argument from Gemini Live API)
# ────────────────────────────────────────────
import google.adk.flows.llm_flows.basic as _basic_module
_original_build_basic_request = _basic_module._build_basic_request

def _patched_build_basic_request(invocation_context, llm_request):
    _original_build_basic_request(invocation_context, llm_request)
    # Convert string modalities to proper Modality enums
    if llm_request.live_connect_config and llm_request.live_connect_config.response_modalities:
        llm_request.live_connect_config.response_modalities = [
            types.Modality[m] if isinstance(m, str) else m
            for m in llm_request.live_connect_config.response_modalities
        ]

_basic_module._build_basic_request = _patched_build_basic_request
# Also patch the class method that calls it
from google.adk.flows.llm_flows.basic import _BasicLlmRequestProcessor
import google.adk.flows.llm_flows.basic as _b
_b.request_processor = _BasicLlmRequestProcessor()
print("[startup] Patched ADK response_modalities enum fix applied.")

session_service = InMemorySessionService()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup logic
    await session_service.create_session(app_name="cooklens", user_id="web_user", session_id="web_session")
    yield

app = FastAPI(title="CookLens API", lifespan=lifespan)

# Enable CORS for frontend development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

runner = Runner(
    app_name="cooklens",
    agent=chef_agent,
    session_service=session_service
)

from fastapi import WebSocket, WebSocketDisconnect
from google.adk.agents.live_request_queue import LiveRequestQueue, LiveRequest

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    
    # We use the session created in lifespan
    user_id = "web_user"
    session_id = "web_session"
    
    live_queue = LiveRequestQueue()
    
    from google.adk.agents.run_config import RunConfig, StreamingMode
    from google.genai import types

    # Native audio model must have AUDIO response modality, passing the proper enum
    run_config = RunConfig(
        streaming_mode=StreamingMode.BIDI,
        response_modalities=[types.Modality.AUDIO],
        input_audio_transcription=types.AudioTranscriptionConfig(),
        output_audio_transcription=types.AudioTranscriptionConfig(),
        session_resumption=types.SessionResumptionConfig()
    )

    async def upstream_task() -> None:
        try:
            while True:
                message = await websocket.receive()
                if "bytes" in message:
                    audio_data = message["bytes"]
                    blob = types.Blob(data=audio_data, mime_type="audio/pcm;rate=16000")
                    live_queue.send_realtime(blob=blob)
                elif "text" in message:
                    import json
                    data = json.loads(message["text"])
                    if "text" in data:
                        live_queue.send_content(types.Content(parts=[types.Part.from_text(text=data["text"])]))
                    elif "realtime_video" in data:
                        import base64
                        video_bytes = base64.b64decode(data["realtime_video"])
                        blob = types.Blob(data=video_bytes, mime_type="image/jpeg")
                        live_queue.send_realtime(blob=blob)
        except WebSocketDisconnect:
            pass
        except Exception as e:
            print(f"Upstream error: {e}")

    async def downstream_task() -> None:
        try:
            async for event in runner.run_live(
                user_id=user_id,
                session_id=session_id,
                live_request_queue=live_queue,
                run_config=run_config
            ):
                response_data = {}
                # Check transcriptions (native-audio returns transcription events)
                if event.output_transcription and event.output_transcription.text:
                    response_data["text"] = event.output_transcription.text
                elif hasattr(event, "text") and event.text:
                    response_data["text"] = event.text
                # Check audio inline data in content.parts
                if event.content and event.content.parts:
                    for part in event.content.parts:
                        if part.inline_data and part.inline_data.mime_type and part.inline_data.mime_type.startswith("audio/"):
                            response_data["audio"] = base64.b64encode(part.inline_data.data).decode("utf-8")
                func_calls = event.get_function_calls()
                if func_calls:
                    response_data["tools"] = [{"name": f.name, "args": f.args} for f in func_calls]
                if response_data:
                    await websocket.send_json(response_data)
        except Exception as e:
            print(f"Downstream error: {e}")

    try:
        await asyncio.gather(upstream_task(), downstream_task())
    finally:
        live_queue.close()

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8001)
