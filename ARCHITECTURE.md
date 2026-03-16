# CookLens Architecture Overview

This document illustrates how CookLens orchestrates real-time vision, audio, and tools to provide a premium cooking experience.

## 🖼️ System Diagram

![CookLens Architecture](./docs/images/architecture.png)

## 🏗️ Technical Workflow

```text
                +----------------+
                |     User       |
                |(Foto/Video/Voice)|
                +-------+--------+
                        |
                        v
                +----------------+
                |  Input Handler |
                |(detect interupsi|
                | & forward input)|
                +-------+--------+
                        |
                        v
          +---------------------------+
          |       Live Agent          |
          |(Gemini Live API / logic) |
          | - Menerima input          |
          | - Bisa dibatalkan/interupsi|
          +------+------------------+
                 |
        +--------+---------+
        |                  |
        v                  v
+---------------+    +----------------+
| Vision / OCR  |    | Recipe Engine  |
| (bahan food)  |    | (match bahan → |
| Google Vision |    |  resep & tips) |
+---------------+    +----------------+
        |                  |
        +--------+---------+
                 |
                 v
          +----------------+
          |   Output Agent |
          | (Text / Voice  |
          |  / Video)      |
          +-------+--------+
                  |
                  v
                +----------------+
                |     User       |
                |(Lihat / Dengar |
                | resep & tips)  |
                +----------------+
```

### Component Breakdown
1. **Multimodal Gateway**: Bridges the browser's raw media streams with Gemini's real-time interface.
2. **Contextual Memory**: Uses Firebase UID and Cloud Firestore to remember the user's pantry even after refreshing.
3. **Vision HUD Logic**: The agent uses the `report_sightings` tool to send metadata back to the UI, creating an Augmented Reality (AR) feeling.
