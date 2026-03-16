# CookLens Architecture Overview

CookLens is built using the **Google Agent Development Kit (ADK)** and **Gemini 2.x Flash** to create a state-of-the-art real-time multimodal culinary assistant.

## 🏗️ Technical Workflow (BiDi Streaming)

Our architecture is optimized for low-latency interactions on **Google Cloud**, following the official Bi-directional (BiDi) streaming patterns.

```text
                +----------------+
                |      User      |
                |(Image/Vid/Voice)|
                +-------+--------+
                        |
                        v
                +----------------+
                |  Input Handler |
                |(Interruption   |
                |  & Forwarding) |
                +-------+--------+
                        |
                        v
          +---------------------------+
          |     Live Agent Core       |
          |  (Gemini 2.x Flash Live)  |
          | - Multimodal Processing   |
          | - Google ADK Orchestrator |
          +------+------------------+
                 |
        +--------+---------+
        |                  |
        v                  v
+---------------+    +----------------+
|  Vision Engine |    |  Recipe Logic  |
| (Gemini-native)|    | (Match Pantry  |
|  Ingredient ID |    |  to Recipes )  |
+---------------+    +----------------+
        |                  |
        +--------+---------+
                 |
                 v
          +----------------+
          |   Output Agent |
          | (Native Audio  |
          |  & HUD Frames) |
          +-------+--------+
                  |
                  v
                +----------------+
                |      User      |
                |(Hands-free     |
                | Cooking Guide) |
                +----------------+
```

## 🧩 Google Technology Stack

This project is built 100% on the Google ecosystem to ensure seamless integration and performance:

1.  **AI Models**: Uses **Gemini 2.x Flash** via the **Multimodal Live API** for concurrent audio and vision processing.
2.  **Orchestration**: Built with the **Google Agent Development Kit (ADK)** to manage tool execution and session state.
3.  **Database**: **Google Cloud Firestore** provides persistent, high-performance storage for user pantry data.
4.  **Hosting**: Containerized with **Docker** and deployed on **Google Cloud Run** for serverless scalability.
5.  **Authentication**: **Firebase Auth (Google Sign-In)** provides secure, personalized user sessions.
6.  **Development**: Utilizes **Google Vertex AI** / **AI Studio** environment for model optimization.

---
![CookLens Architecture Diagram](./docs/images/architecture.png)
