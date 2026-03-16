# CookLens System Architecture

CookLens is engineered as a high-performance, real-time multimodal loop. It connects sensory input (vision/audio) with advanced reasoning to provide a seamless interactive experience.

## 🏗️ Technical Pipeline (Real-Time BiDi)

The system is optimized for low-latency delivery, ensuring the AI assistant feels responsive and natural.

```text
                +----------------+
                |      User      |
                |(Primary Input) |
                +-------+--------+
                        |
                        v
                +----------------+
                | Interaction Hub|
                |(Stream Manager |
                | & Interruption)|
                +-------+--------+
                        |
                        v
          +---------------------------+
          |      Intelligence Core    |
          |(Multimodal Reasoning Engine)|
          | - Context Management      |
          | - Real-time Inference     |
          +------+------------------+
                 |
        +--------+---------+
        |                  |
        v                  v
+---------------+    +----------------+
| Vision Service |    | Contextual Logic|
| (Entity Recognition| (Database Sync  |
|  & Analysis)   |  & Recipes)     |
+---------------+    +----------------+
        |                  |
        +--------+---------+
                 |
                 v
          +----------------+
          |  Output System |
          | (Synchronized  |
          |  Media Render) |
          +-------+--------+
                  |
                  v
                +----------------+
                |      User      |
                |(Guidance &     |
                | Visual Feedback)|
                +-------+--------+
```

## 🧩 Technology Stack & Rationale

-   **High-Performance Audio/Vision**: Built on **Gemini 2.x Flash** via a unified Bi-directional Stream. This avoids the latency of multiple API calls and the overhead of separate audio/image processing.
-   **Stateless Backend**: The **FastAPI** gateway is designed to be stateless, allowing it to scale horizontally on **Google Cloud Run**.
-   **Persistent Data Tier**: Uses **Google Cloud Firestore**. This NoSQL document store allows for rapid, real-time updates to user pantry data with global availability.
-   **Security & Identity**: **Firebase Auth (Google Login)** ensures that every user's kitchen context is private and secure.
-   **Optimized Delivery**: A multi-stage **Docker** build compiles the React frontend into static assets, served directly by the backend to minimize network hops and simplify deployment.

---
*Architecture optimized for real-time responsiveness and production reliability.*
