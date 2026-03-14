FROM python:3.10-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Expose port (Cloud Run defaults to 8080)
EXPOSE 8080

# Environment variables will be injected by Cloud Run
# GOOGLE_API_KEY should be set in Cloud Run secrets

CMD ["python", "app.py"]
