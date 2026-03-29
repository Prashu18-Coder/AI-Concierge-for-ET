# ET AI Concierge 🤖💰

> An AI-powered financial concierge chatbot for Economic Times that profiles users in real-time, delivers persona-adaptive advice, and intelligently cross-sells ET products using a custom agentic loop.

---

## ✨ Features

- **Agentic Conversation Loop** — Powered by Groq (`llama-3.3-70b-versatile`) with native function calling; the agent reasons, picks tools, executes them, and iterates until a final response is ready.
- **Dynamic User Profiling** — Automatically infers financial persona (Beginner, Trader, HNI, Professional, Student), goal, risk appetite, investment horizon, and income level from natural conversation.
- **Intent Scoring Cross-Sell Engine** — Scores ET products (ET Prime, ET Masterclass, ET Markets, Wealth Management, ET Money) on a 0–10 scale per turn using persona, goal, keyword, and conversation-depth signals.
- **Persona-Adaptive Tone** — Each persona gets a completely different conversational style (e.g., warm elder sibling for Beginners, Bloomberg-terminal brevity for Traders, private banker framing for HNIs).
- **Multilingual Support** — Responds in English, Hindi, and Telugu based on user preference.
- **SIP Calculator** — Interactive compound-growth calculator with chart visualisation.
- **Admin Dashboard** — Live analytics showing product click counters, user profiles, and agent reasoning traces.
- **Session Persistence** — Full session state (messages, profile, recommendations) stored in MongoDB Atlas via async Motor driver.
- **Email Notifications** — Transactional emails via Resend when onboarding CTAs are triggered.
- **Architecture Modal** — In-app visualisation of the agent flow for transparency.

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, Vite, Framer Motion, Recharts, Lucide React |
| **Backend** | FastAPI, Python 3.13, WebSockets |
| **AI / LLM** | Groq API — `llama-3.3-70b-versatile` |
| **Database** | MongoDB Atlas (Motor async driver) |
| **Email** | Resend |
| **Styling** | Inline CSS + Tailwind-compatible utility classes |

---

## 📁 Project Structure

```
et-ai-concierge/
├── backend/
│   └── main.py               # FastAPI app — agent loop, tools, MongoDB, WebSocket
├── frontend/
│   ├── index.html
│   ├── vite.config.js
│   ├── package.json
│   └── src/
│       ├── App.jsx                        # Root — state, session, language, product config
│       └── components/
│           ├── ChatInterface.jsx          # WebSocket chat + quick replies
│           ├── Recommendations.jsx        # Intent-scored product cards
│           ├── AdminDashboard.jsx         # Analytics + traces
│           ├── SipCalculator.jsx          # Compound SIP growth chart
│           ├── SummaryCard.jsx            # User profile summary card
│           ├── UserProfile.jsx            # Profile display panel
│           ├── Header.jsx                 # Nav + language switcher
│           └── ArchitectureModal.jsx      # Agent flow diagram
```

---

## ⚙️ Agent Architecture

```
User Input
    │
    ▼
Agent reasons (Groq LLM)
    │
    ├─► tool_profile_user()         — Extract & update financial profile
    ├─► tool_recommend_products()   — Intent-score & rank ET products
    ├─► tool_get_market_context()   — Inject live Nifty/Sensex data
    ├─► tool_trigger_onboarding()   — Personalised CTA on purchase intent
    └─► tool_generate_summary()     — Session summary card when profile complete
    │
    ▼
Final reply + updated profile + recommendations + quick_replies
    │
    ▼
MongoDB Atlas (session state, agent traces, product click counters)
```

---

## 🚀 Getting Started

### Prerequisites

- Python 3.11+
- Node.js 18+
- MongoDB Atlas cluster (free tier works)
- Groq API key
- Resend API key (for email)

---

### Backend Setup

```bash
cd backend

# Create and activate virtual environment
python -m venv my_venv
# Windows:
my_venv\Scripts\activate
# macOS/Linux:
source my_venv/bin/activate

# Install dependencies
pip install fastapi uvicorn groq motor pymongo python-dotenv resend

# Create .env file
cp .env.example .env
```

Edit `.env`:

```env
GROQ_API_KEY=your_groq_api_key
MONGODB_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/
MONGODB_DB_NAME=et_concierge
RESEND_API_KEY=your_resend_api_key
RESEND_FROM_EMAIL=ET AI Concierge <onboarding@resend.dev>
```

```bash
# Run the backend
uvicorn main:app --reload --port 8000
```

---

### Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Create .env file
cp .env.example .env
```

Edit `.env`:

```env
VITE_BACKEND_URL=http://localhost:8000
VITE_GROQ_API_KEY=your_groq_api_key
VITE_GROQ_MODEL=llama-3.3-70b-versatile
```

```bash
# Start the dev server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173)

---

## 📡 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `WebSocket` | `/ws/{session_id}` | Main chat stream |
| `GET` | `/session/{session_id}` | Fetch session state |
| `POST` | `/product-click` | Record product CTA click |
| `GET` | `/admin/stats` | Aggregated analytics |
| `GET` | `/health` | Health check |

---

## 🧠 Intent Scoring Formula

Each product receives a score out of **10** per conversation turn:

| Signal | Max Points |
|---|---|
| Persona match | 3.5 |
| Goal match | 2.5 |
| Keyword signals | 2.5 |
| Turn depth (conversation length) | 1.5 |

Products scoring ≥ 2.0 are surfaced as recommendations. ET Prime always has a minimum floor score of 2.0 as a default upsell.

---

## 🌐 Multilingual Support

The concierge responds in three languages based on user selection:

- 🇬🇧 **English**
- 🇮🇳 **Hindi** (हिंदी)
- 🏳️ **Telugu** (తెలుగు)

Financial product names (ET Prime, SIP, ELSS) are preserved in English across all languages.

---

## 📊 MongoDB Collections

| Collection | Purpose |
|---|---|
| `sessions` | Full session state per `session_id` (messages, profile, recommendations, turn count) |
| `product_clicks` | Per-product CTA click counters (atomic upsert) |
| `agent_traces` | Per-turn tool call traces for observability |

---

## 🗺️ Roadmap

- [ ] Live market data integration (NSE/BSE API)
- [ ] Voice input support
- [ ] Push notifications for market alerts
- [ ] A/B testing on recommendation scoring weights
- [ ] User authentication & persistent cross-session profiles

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.
