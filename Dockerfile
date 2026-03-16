# --- Stage 1: Build Frontend (React/Vite) ---
FROM node:20-slim AS build-frontend
WORKDIR /web
COPY web/package*.json ./
RUN npm install
COPY web/ ./
RUN npm run build

# --- Stage 2: Final Image (Python/FastAPI) ---
FROM python:3.10-slim
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy all backend files
COPY . .

# Copy the built frontend from Stage 1
COPY --from=build-frontend /web/dist ./web/dist

# Expose port (Cloud Run defaults to 8080)
EXPOSE 8080

# Environment variables
ENV PORT=8080

# Run the API server
CMD ["python", "api_server.py"]
