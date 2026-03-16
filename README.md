# 🍳 CookLens: Your Intelligent Multimodal Sous-Chef

CookLens is an immersive, real-time culinary assistant that transforms your kitchen experience. Built with a voice-first, hands-free philosophy, it allows you to focus on cooking while it handles the logistics, recipe timing, and ingredient tracking.

## 🌟 The Experience

CookLens isn't just a recipe database; it's a **Real-time AI Companion** that can "see" your kitchen and "hear" your questions simultaneously. Whether you're covered in flour or handling a hot pan, CookLens is there to guide you without you ever needing to touch a screen.

## ✨ Core Features

- **👀 Live Vision**: Identify ingredients on your counter instantly. CookLens recognizes what you have and suggests what you can make.
- **🎙️ Natural Voice Interaction**: Low-latency, bi-directional audio allows for fluid conversations. You can interrupt, ask for clarifications, or skip steps naturally.
- **📦 Smart Pantry Sync**: Integrated with **Google Cloud Firestore**, your ingredient list is always up-to-date and accessible across devices.
- **📍 Augmented Reality HUD**: A visual "Vision Log" that confirms what the AI sees, giving you confidence in its suggestions.
- **☁️ Production Ready**: Built with a scalable micro-architecture, containerized for high availability on **Google Cloud**.

## 🏗️ Technical Foundation

CookLens leverages the latest in AI streaming technology:
- **Bi-directional Multimodal Streaming**: A single persistence connection for simultaneous audio and vision.
- **Contextual Memory**: Personalized sessions using **Firebase Authentication**.
- **Scalable Hosting**: Fully containerized and optimized for **Cloud Run**.

Detailed technical breakdown: [ARCHITECTURE.md](./ARCHITECTURE.md)

## 🚀 Getting Started

### 1. Configuration
Create a `.env` file based on `.env.sample`. This secures your local and cloud credentials for Gemini and Firestore.

### 2. Deployment & Local Run
CookLens is built as a unified service. The FastAPI backend serves the optimized React frontend.

```bash
# Build and run with Docker
docker build -t cooklens .
docker run -p 8080:8080 --env-file .env cooklens
```

Visit `http://localhost:8080` to experience the future of cooking.

---
*CookLens: Focus on the flavors, we'll handle the rest.*
