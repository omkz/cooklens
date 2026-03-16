# CookLens: ADK BiDi Streaming Architecture

This document provides a visual and technical guide to how CookLens implements **Real-time Multimodal Bi-directional Streaming** using the Google Agent Development Kit (ADK).

## 🏗️ Technical Architecture (BiDi Flow)

Based on Google ADK best practices, CookLens uses a tiered streaming architecture to maintain sub-second latency for vision and voice.

```mermaid
flowchart TD
    %% Layer 1: Browser Client
    subgraph Client ["<b>BROWSER CLIENT</b><br/>(React Interface)"]
        PCM_IN["<b>PCM Recorder</b><br/>(16kHz Mic Input)"]
        SCAN["<b>Vision Engine</b><br/>(JPEG Frame Capture)"]
        PCM_OUT["<b>PCM Player</b><br/>(24kHz Audio Output)"]
        HUD["<b>AR HUD</b><br/>(Vision Tag Overlay)"]
    end

    %% Layer 2: ADK Interaction Gateway
    subgraph Gateway ["<b>INTERACTION GATEWAY</b><br/>(FastAPI / ADK Runner)"]
        WS["<b>WebSocket Gateway</b><br/>(Full-Duplex)"]
        
        subgraph UP ["<b>UPSTREAM LOOP</b>"]
            LRQ["LiveRequestQueue"]
        end
        
        subgraph DOWN ["<b>DOWNSTREAM LOOP</b>"]
            RESP["Response Streamer"]
        end
    end

    %% Layer 3: Intelligence Core
    subgraph Core ["<b>GOOGLE CLOUD CORE</b>"]
        GEMINI["<b>Gemini Live API</b><br/>(Multimodal Reasoning)"]
        DB[("<b>Firestore</b><br/>(Pantry Sync)")]
    end

    %% Bidirectional Flows
    PCM_IN & SCAN ==>|Upstream Multimodal Stream| WS
    WS -->|Forward| UP
    UP -->|Push| GEMINI
    
    GEMINI <-->|Tool Calls| DB
    
    GEMINI ==>|Audio / Tools / Text| DOWN
    DOWN -->|Binary Stream| WS
    WS ==>|Downstream Response| PCM_OUT & HUD

    %% Styling
    classDef client fill:#f8fafc,stroke:#94a3b8,stroke-width:2px;
    classDef gateway fill:#f0fdf4,stroke:#22c55e,stroke-width:2px;
    classDef core fill:#eff6ff,stroke:#3b82f6,stroke-width:2px;
    classDef loops fill:white,stroke:#10b981,stroke-dasharray: 5 5;

    class Client client;
    class Gateway gateway;
    class Core core;
    class UP,DOWN loops;
```

## 🧩 Architectural Breakdown

Inspired by the "Visual Guide to Real-time Multimodal AI", our architecture is divided into three critical tiers:

### 1. The Real-time Multimodal Stream
Unlike traditional request-response APIs, CookLens maintains a single, persistent **BiDi (Bi-directional) WebSocket**. 
*   **Upstream**: Consolidates raw PCM audio and JPEG image frames into a unified stream for Gemini.
*   **Downstream**: Simultaneously receives native audio, text tokens, and tool metadata.

### 2. The ADK Runner (Upstream/Downstream Loops)
*   **Upstream Loop**: Actively monitors the client connection and buffers data into the `LiveRequestQueue`. This ensures that Gemini always "sees" and "hears" the most current frame and audio chunk.
*   **Downstream Loop**: Listens to Gemini's responses. When the model invokes a `tool_call` (like `get_pantry`), the runner executes it and pushes the result back into the stream.

### 3. Contextual Intelligence
*   **Identity (Firebase Auth)**: Every session is tagged with a UID, allowing the **Pantry Tool** to fetch personalized data from **Cloud Firestore**.
*   **Low-Latency Voice**: Using PCM 16/24kHz ensuring the "Live" session feels like a real phone call with a chef.

---
*Built with ❤️ using Google Gemini Live & ADK.*
