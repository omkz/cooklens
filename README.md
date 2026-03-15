# 🍳 CookLens: Your AI Sous-Chef

CookLens is an immersive, multimodal cooking assistant built for the **Gemini Live Agent Challenge**. It leverages the power of **Gemini 2.5 Flash** and the **Google Agent Development Kit (ADK)** to provide a hands-free, real-time culinary experience.

## ✨ Features

- **👀 Multimodal Vision**: Show CookLens your ingredients, and it will instantly identify them.
- **📦 Smart Pantry**: Keep track of what you have in stock with persistent pantry management.
- **🥘 Intelligent Recipe Suggestions**: Personalized meal ideas based on your available ingredients.
- **🎙️ Live Voice Guidance**: Step-by-step cooking instructions with real-time interaction (Powered by Gemini Live API).
- **☁️ Cloud Native**: Fully containerized and ready for Google Cloud deployment.

## 🚀 Quick Start

### Prerequisites

- Python 3.10+
- [Google AI Studio API Key](https://aistudio.google.com/)

### Running the Web App

CookLens comes with a premium, real-time web interface.

1. Start the backend:
   ```bash
   python api_server.py
   ```

2. Start the frontend:
   ```bash
   cd web
   npm run dev
   ```
   Visit `http://localhost:3000`.

### Running the Live Demo

## 🏗️ Architecture

- **Agent**: Powered by `gemini-2.5-flash-native-audio-latest`.
- **Tools**: 
    - `detect_ingredients`: Multimodal vision analysis.
    - `pantry_tool`: Persistent storage for available items.
    - `timer_tool`: Real-time task management.
    - `recipe_tool`: Detailed instruction retrieval.

## 📂 Project Structure

- `agent.py`: Agent definition and system instructions.
- `main.py`: ADK App entry point.
- `tools/`: Specialized tools (Vision, Pantry, Recipes).
- `Dockerfile`: Production deployment configuration.

---
Built with ❤️ for the Gemini Live Agent Challenge.
