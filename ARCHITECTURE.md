# CookLens Architecture Overview

This diagram illustrates how CookLens orchestrates real-time vision, audio, and tools to provide a premium cooking experience.

```mermaid
graph TD
    subgraph Client [Web Client - React]
        V[Video Capture]
        A[Audio Capture]
        UI[User Interface]
        FA[Firebase Auth]
    end

    subgraph Backend [FastAPI Server - Cloud Run]
        WS[WebSocket Gateway]
        ADK[Google ADK Engine]
        CH[Chef Agent Logic]
    end

    subgraph Google_Cloud [Google Cloud Services]
        FS[(Cloud Firestore)]
        LLM[Gemini 2.x Flash Live]
    end

    %% Data Flows
    V -->|Image Frames| WS
    A -->|PCM Audio| WS
    FA -->|UID| WS
    
    WS <--> ADK
    ADK <--> CH
    
    CH <-->|Multimodal Stream| LLM
    CH <-->|Pantry Sync| FS
    
    LLM -->|Audio Response| WS
    LLM -->|Tool Calls| ADK
    ADK -->|JSON Sightings| WS
```

### Component Breakdown
1. **Multimodal Gateway**: Bridges the browser's raw media streams with Gemini's real-time interface.
2. **Contextual Memory**: Uses Firebase UID and Cloud Firestore to remember the user's pantry even after refreshing.
3. **Vision HUD Logic**: The agent uses the `report_sightings` tool to send metadata back to the UI, creating an Augmented Reality (AR) feeling.
