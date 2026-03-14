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

### Installation

1. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

2. Set up environment variables:
   Create a `.env` file:
   ```env
   GOOGLE_API_KEY=your_gemini_api_key
   ```

### Running the Live Demo

To see the real-time interaction capabilities:
```bash
python live_demo.py
```

### Running the Web UI

To start the interactive Web UI:
```bash
adk web --port 8000
```
Then visit `http://127.0.0.1:8000`.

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
