# 🍳 CookLens: Your AI Sous-Chef

CookLens is an immersive, real-time multimodal cooking assistant built for the **Gemini Live Agent Challenge**. It leverages the **Gemini 2.x Flash** model and the **Google Agent Development Kit (ADK)** to provide a professional, hands-free culinary experience.

## 🌟 Why CookLens?

CookLens isn't just a chatbot; it's a **Live Agent** that can "see" your kitchen and "hear" your questions simultaneously. Using **Bi-directional (BiDi) Streaming**, it maintains a continuous multimodal loop between your browser and Gemini, allowing for sub-second responses and natural interruptions.

## ✨ Features

- **👀 Multimodal Vision**: Show CookLens your ingredients; it identifies them and tracks them in real-time.
- **🎙️ Natural Live Guidance**: Step-by-step cooking instructions with low-latency voice interaction.
- **📦 Personalized Pantry**: Persistent storage powered by **Google Cloud Firestore**, synced with **Firebase Auth**.
- **📍 AR HUD Interface**: A premium "Vision Log" panel that shows you exactly what the AI is seeing at any moment.
- **☁️ Google Cloud Native**: Designed for deployment on **Cloud Run** and persistence on **Firestore**.

## 🏗️ Architecture

CookLens follows the **ADK BiDi Streaming** pattern:
- **Upstream Loop**: Streams PCM 16kHz audio and JPEG frames directly to the `LiveRequestQueue`.
- **Downstream Loop**: Streams native audio and tool metadata back to the user interface.
- **Shared Memory**: Uses Firebase UIDs to provide a personalized pantry for every user.

Detailed technical breakdown: [ARCHITECTURE.md](./ARCHITECTURE.md)

## 🚀 Quick Start

### 1. Configure Environment
Create a `.env` file (see `.env.sample`) with your keys:
- `GOOGLE_API_KEY`: Your Gemini/Vertex AI key.
- `VITE_FIREBASE_...`: Your Firebase web project credentials.

### 2. Start the Backend (FastAPI)
```bash
# Install dependencies
pip install -r requirements.txt
# Launch the ADK Gateway
python api_server.py
```

### 3. Start the Frontend (Vite)
```bash
cd web
npm install
npm run dev
```
Open `http://localhost:3000` and start cooking!

---
Built with ❤️ for the [Gemini Live Agent Challenge](https://gemini-live-agent.devpost.com/).
