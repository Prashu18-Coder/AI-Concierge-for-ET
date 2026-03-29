# ET AI Concierge — Backend

FastAPI backend powering the ET AI Concierge chat interface.

## Setup

1. **Install Python deps**
   ```bash
   pip install -r requirements.txt
   ```

2. **Configure Gemini API key**
   ```bash
   cp .env.example .env
   # Edit .env and paste your Gemini API key from https://aistudio.google.com/app/apikey
   ```

3. **Run the server**
   ```bash
   uvicorn main:app --reload --port 8000
   ```

The API will be available at `http://localhost:8000`.

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/chat` | Send a message, receive AI reply + profile + recommendations |
| `GET`  | `/health` | Check server + Gemini connection status |

### `POST /chat` — Request
```json
{
  "message": "I want to start investing",
  "session_id": "sess_abc123"
}
```

### `POST /chat` — Response
```json
{
  "reply": "Great! Let me understand your goals better...",
  "profile": {
    "goal": "Wealth Building",
    "persona": "BEGINNER"
  },
  "recommendations": [
    {
      "id": 2,
      "name": "ET Masterclass",
      "tag": "BEST FOR YOU",
      "desc": "Beginner-friendly courses...",
      "icon": "🎓",
      "color": "#4ade80",
      "priority": 3,
      "cta": "Browse Courses →"
    }
  ],
  "quick_replies": ["Tell me more", "Show me courses"]
}
```

## Notes

- Sessions are stored **in-memory** (reset on server restart)
- If `GEMINI_API_KEY` is missing or empty, the backend returns sensible fallback responses
- The Vite frontend proxies `/api/*` → `http://localhost:8000/*`
