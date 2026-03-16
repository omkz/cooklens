import uvicorn
import asyncio
import base64
import json
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
import os
from contextlib import asynccontextmanager
from contextvars import ContextVar

# ADK and Gemini Live Imports
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.adk.agents.live_request_queue import LiveRequestQueue
from google.adk.agents.run_config import RunConfig, StreamingMode
from google.genai import types

# Local Imports
from agent import chef_agent
from shared_context import current_user_id

# ──────────────────────────────────────────────────────────────────────────────
# MONKEY-PATCH: Fix ADK Type Mismatch for response_modalities
# ADK expects list[str] but Gemini Live API requires list[types.Modality] enum.
# ──────────────────────────────────────────────────────────────────────────────
import google.adk.flows.llm_flows.basic as _basic_module
_original_build_basic_request = _basic_module._build_basic_request

def _patched_build_basic_request(invocation_context, llm_request):
    _original_build_basic_request(invocation_context, llm_request)
    if llm_request.live_connect_config and llm_request.live_connect_config.response_modalities:
        llm_request.live_connect_config.response_modalities = [
            types.Modality[m] if isinstance(m, str) else m
            for m in llm_request.live_connect_config.response_modalities
        ]

_basic_module._build_basic_request = _patched_build_basic_request
# Re-initialize the request processor to use the patched function
from google.adk.flows.llm_flows.basic import _BasicLlmRequestProcessor
_basic_module.request_processor = _BasicLlmRequestProcessor()
print("[CookLens] ADK Patch: response_modalities types fixed.")

# ──────────────────────────────────────────────────────────────────────────────
# APP INITIALIZATION
# ──────────────────────────────────────────────────────────────────────────────
session_service = InMemorySessionService()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize the default session for the web user
    await session_service.create_session(
        app_name="cooklens", 
        user_id="web_user", 
        session_id="web_session"
    )
    yield

app = FastAPI(title="CookLens API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve Frontend Static Files (from 'web/dist')
if os.path.exists("web/dist"):
    app.mount("/assets", StaticFiles(directory="web/dist/assets"), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        # Serve the index.html for any route not caught by API or static files
        return FileResponse("web/dist/index.html")

runner = Runner(
    app_name="cooklens",
    agent=chef_agent,
    session_service=session_service
)

# ─── WebSocket Endpoint ──────────────────────────────────────────────────────
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    
    uid = websocket.query_params.get("uid", "web_user")
    current_user_id.set(uid)
    
    user_id = uid
    session_id = f"session_{uid}"
    
    # Ensure session exists (Lazy creation)
    await session_service.create_session(
        app_name="cooklens", 
        user_id=user_id, 
        session_id=session_id
    )
    
    live_queue = LiveRequestQueue()
    
    run_config = RunConfig(
        streaming_mode=StreamingMode.BIDI,
        response_modalities=[types.Modality.AUDIO], # Native audio response
        input_audio_transcription=types.AudioTranscriptionConfig(),
        output_audio_transcription=types.AudioTranscriptionConfig(),
        session_resumption=types.SessionResumptionConfig()
    )

    async def upstream_task() -> None:
        """Handle incoming data from the Web client (Microphone & Camera)"""
        try:
            while websocket.client_state.name != "DISCONNECTED":
                message = await websocket.receive()
                
                # 1. Binary Audio (Raw PCM 16kHz)
                if "bytes" in message:
                    blob = types.Blob(data=message["bytes"], mime_type="audio/pcm;rate=16000")
                    live_queue.send_realtime(blob=blob)
                
                # 2. JSON Commands (Text & Image frames)
                elif "text" in message:
                    payload = json.loads(message["text"])
                    
                    # Manual Text input
                    if "text" in payload:
                        live_queue.send_content(types.Content(parts=[types.Part.from_text(text=payload["text"])]))
                    
                    # Vision input (Snapshot or Auto-Scan)
                    elif payload.get("type") == "image" or "realtime_video" in payload:
                        b64_data = payload.get("data") or payload.get("realtime_video")
                        image_bytes = base64.b64decode(b64_data)
                        mime_type = payload.get("mimeType", "image/jpeg")
                        
                        image_blob = types.Blob(mime_type=mime_type, data=image_bytes)
                        live_queue.send_realtime(blob=image_blob)
        except (WebSocketDisconnect, RuntimeError):
            pass
        except Exception as e:
            print(f"[Error] Upstream: {e}")

    async def downstream_task() -> None:
        """Handle outgoing data from Gemini Live back to the client"""
        try:
            async for event in runner.run_live(
                user_id=user_id,
                session_id=session_id,
                live_request_queue=live_queue,
                run_config=run_config
            ):
                response = {}
                
                # Extract Text (Transcription)
                if event.output_transcription and event.output_transcription.text:
                    response["text"] = event.output_transcription.text
                elif hasattr(event, "text") and event.text:
                    response["text"] = event.text
                
                # Extract Audio (Inline PCM data)
                if event.content and event.content.parts:
                    for part in event.content.parts:
                        if part.inline_data and part.inline_data.mime_type.startswith("audio/"):
                            response["audio"] = base64.b64encode(part.inline_data.data).decode("utf-8")
                
                # Extract Tool Calls
                func_calls = event.get_function_calls()
                if func_calls:
                    response["tools"] = [{"name": f.name, "args": f.args} for f in func_calls]
                
                if response:
                    await websocket.send_json(response)
                    
        except Exception as e:
            print(f"[Error] Downstream: {e}")

    try:
        # Run both tasks. Wait for any to finish then cancel the other.
        done, pending = await asyncio.wait(
            [asyncio.create_task(upstream_task()), asyncio.create_task(downstream_task())],
            return_when=asyncio.FIRST_COMPLETED
        )
        for p in pending:
            p.cancel()
    except Exception as e:
        print(f"[Error] WebSocket Gather: {e}")
    finally:
        live_queue.close()
        if websocket.client_state.name != "DISCONNECTED":
            await websocket.close()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8001))
    uvicorn.run(app, host="0.0.0.0", port=port)
