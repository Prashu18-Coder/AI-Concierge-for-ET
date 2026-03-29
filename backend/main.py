"""
ET AI Concierge – FastAPI Backend
Architecture: Custom Agent Loop with Groq Native Function Calling

Agent Flow per message:
  user input
    → agent reasons → picks tool → tool executes → result fed back
    → agent reasons again → picks next tool or returns final reply
    → profile updated, recommendations built, quick_replies generated

Storage: MongoDB Atlas (motor async driver)
  Collections:
    - sessions        : full session state per session_id
    - product_clicks  : per-product CTA click counters
    - agent_traces    : per-turn agent reasoning traces
"""

import os
import json
import re
import asyncio
from datetime import datetime, timezone

import resend
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from groq import Groq
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ReturnDocument

load_dotenv()

# ── Groq setup ────────────────────────────────────────────────────────────────
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
if not GROQ_API_KEY:
    raise RuntimeError("GROQ_API_KEY missing from .env")

client = Groq(api_key=GROQ_API_KEY)
GROQ_MODEL = "llama-3.3-70b-versatile"

# ── Resend (email) setup ──────────────────────────────────────────────────────
RESEND_API_KEY    = os.getenv("RESEND_API_KEY", "")
RESEND_FROM_EMAIL = os.getenv("RESEND_FROM_EMAIL", "ET AI Concierge <onboarding@resend.dev>")
resend.api_key    = RESEND_API_KEY

# ── MongoDB Atlas setup ───────────────────────────────────────────────────────
MONGODB_URI     = os.getenv("MONGODB_URI", "")
MONGODB_DB_NAME = os.getenv("MONGODB_DB_NAME", "et_concierge")

if not MONGODB_URI:
    raise RuntimeError("MONGODB_URI missing from .env")

mongo_client: AsyncIOMotorClient = AsyncIOMotorClient(MONGODB_URI)
db = mongo_client[MONGODB_DB_NAME]

# Collections
col_sessions       = db["sessions"]        # full session documents
col_product_clicks = db["product_clicks"]  # { product_name, count }
col_agent_traces   = db["agent_traces"]    # per-turn traces (append-only)

# ── App ───────────────────────────────────────────────────────────────────────
app = FastAPI(title="ET AI Concierge - Agent API", version="3.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Startup / shutdown ────────────────────────────────────────────────────────
@app.on_event("startup")
async def startup_db():
    """Create indexes on startup for fast lookups."""
    await col_sessions.create_index("session_id", unique=True)
    await col_agent_traces.create_index("session_id")
    await col_product_clicks.create_index("product_name", unique=True)
    print(f"[MongoDB] Connected → db={MONGODB_DB_NAME}")

@app.on_event("shutdown")
async def shutdown_db():
    mongo_client.close()
    print("[MongoDB] Connection closed")


# ── MongoDB helpers ───────────────────────────────────────────────────────────

async def db_get_session(session_id: str) -> dict:
    """Fetch session from MongoDB; create blank if it doesn't exist."""
    doc = await col_sessions.find_one({"session_id": session_id}, {"_id": 0})
    if doc is None:
        doc = {
            "session_id":      session_id,
            "messages":        [],
            "profile":         {},
            "recommendations": [],
            "turn":            0,
            "created_at":      datetime.now(timezone.utc).isoformat(),
            "updated_at":      datetime.now(timezone.utc).isoformat(),
        }
        await col_sessions.insert_one(doc)
        doc.pop("_id", None)
    return doc


async def db_update_session(session_id: str, updates: dict) -> None:
    """Persist session state back to MongoDB."""
    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    await col_sessions.update_one(
        {"session_id": session_id},
        {"$set": updates},
        upsert=True,
    )


async def db_append_message(session_id: str, message: dict) -> None:
    """Append a single message to the session's messages array."""
    await col_sessions.update_one(
        {"session_id": session_id},
        {
            "$push": {"messages": message},
            "$set":  {"updated_at": datetime.now(timezone.utc).isoformat()},
        },
        upsert=True,
    )


async def db_save_trace(session_id: str, turn: int, trace: list) -> None:
    """Store agent trace for a turn in the agent_traces collection."""
    await col_agent_traces.insert_one({
        "session_id":  session_id,
        "turn":        turn,
        "tools":       trace,
        "recorded_at": datetime.now(timezone.utc).isoformat(),
    })


async def db_increment_product_click(product_name: str) -> int:
    """Atomically increment click count for a product; return new total."""
    doc = await col_product_clicks.find_one_and_update(
        {"product_name": product_name},
        {"$inc": {"count": 1}, "$set": {"updated_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True,
        return_document=ReturnDocument.AFTER,
        projection={"_id": 0},
    )
    return doc["count"]


async def db_get_all_product_clicks() -> dict:
    """Return {product_name: count} dict for all products."""
    cursor = col_product_clicks.find({}, {"_id": 0, "product_name": 1, "count": 1})
    return {doc["product_name"]: doc["count"] async for doc in cursor}

# ── ET Products knowledge base ────────────────────────────────────────────────
ET_PRODUCTS = [
    {"id": 1, "name": "ET Prime",          "tag": "RECOMMENDED",  "desc": "Expert analysis, exclusive market reports & predictions curated for you.", "icon": "⭐", "color": "#f5a623", "priority": 3, "cta": "Start Free Trial →",     "best_for": ["PROFESSIONAL", "HNI", "TRADER"]},
    {"id": 2, "name": "ET Masterclass",    "tag": "BEST FOR YOU", "desc": "Beginner-friendly courses on investing, mutual funds & wealth creation.",  "icon": "🎓", "color": "#4ade80", "priority": 3, "cta": "Browse Courses →",      "best_for": ["BEGINNER", "STUDENT"]},
    {"id": 3, "name": "ET Markets",        "tag": "ESSENTIAL",    "desc": "Real-time stock quotes, portfolio tracker & market insights.",              "icon": "📊", "color": "#38bdf8", "priority": 2, "cta": "Explore Markets →",    "best_for": ["TRADER", "PROFESSIONAL"]},
    {"id": 4, "name": "Wealth Management", "tag": "UPGRADE",      "desc": "Connect with SEBI-registered advisors for personalized wealth planning.",   "icon": "💎", "color": "#a78bfa", "priority": 1, "cta": "Book Consultation →", "best_for": ["HNI"]},
    {"id": 5, "name": "ET Money",          "tag": "NEW",          "desc": "Smart mutual fund investments, SIPs & tax-saving options simplified.",       "icon": "💰", "color": "#fb7185", "priority": 2, "cta": "Start Investing →",   "best_for": ["BEGINNER", "STUDENT", "PROFESSIONAL"]},
]

# ── Persona tone instructions ─────────────────────────────────────────────────
PERSONA_TONE = {
    "BEGINNER":     "Use simple language, warm encouragement, analogies. Like a friendly elder sibling. Avoid jargon.",
    "TRADER":       "Be terse, data-first. Use F&O, PCR, screener terminology. No hand-holding. Like a Bloomberg terminal.",
    "HNI":          "Premium, exclusive framing. Estate planning, asset allocation, bespoke service. Like a private banker.",
    "PROFESSIONAL": "Tax efficiency, 80C/ELSS/NPS, long-term corpus. Practical and time-respectful. Like a smart CA friend.",
    "STUDENT":      "Extremely encouraging. 500 rupee SIPs, index funds. Relatable, zero judgment. Like a college senior.",
}

# ── Quick reply fallbacks by persona ─────────────────────────────────────────
QUICK_REPLIES_BY_PERSONA = {
    "BEGINNER":     ["How do I start investing?", "What is a SIP?", "Show me ET Masterclass courses"],
    "TRADER":       ["Show me live market data", "What are top stocks today?", "Tell me about ET Markets"],
    "HNI":          ["I want a wealth advisor", "Tell me about portfolio management", "Tax-saving options for HNI?"],
    "PROFESSIONAL": ["Best tax-saving investments for me", "How to grow my salary corpus?", "Tell me about ET Prime"],
    "STUDENT":      ["How do I start with 500 per month?", "What are the safest investments?", "Explain mutual funds simply"],
    "DEFAULT":      ["I want to start SIPs", "What is ET Prime?", "Show me tax saving options"],
}

# ── Market context (mock — swap with real API in production) ──────────────────
def get_live_market_context() -> dict:
    return {
        "nifty50":     {"value": 24850.5, "change": "+0.42%"},
        "sensex":      {"value": 81920.3, "change": "+0.38%"},
        "nifty_bank":  {"value": 53200.1, "change": "-0.15%"},
        "top_gainer":  "Reliance Industries (+2.1%)",
        "top_loser":   "HDFC Bank (-1.3%)",
        "market_mood": "Cautiously Bullish",
        "vix":         "13.4 (Low volatility)",
        "sip_insight": "SIP inflows hit 26000 Cr this month — record high",
    }


# =============================================================================
# AGENT TOOLS — pure functions the agent can call
# =============================================================================

def tool_profile_user(conversation_summary: str, current_profile: dict) -> dict:
    """Extract and update user financial profile from conversation."""
    prompt = f"""Extract user profile from this conversation. Return ONLY valid JSON:
{{
  "goal": "<Wealth Building|Retirement|Short-term Saving|Trading|Tax Planning|Education|null>",
  "experience": "<Beginner|Intermediate|Advanced|Expert|null>",
  "risk": "<Low|Low-Medium|Medium|High|null>",
  "persona": "<BEGINNER|TRADER|HNI|PROFESSIONAL|STUDENT|null>",
  "age_group": "<Under 25|20s-30s|30s-40s|40s-50s|50+|null>",
  "income": "<Entry-Mid Level|Mid Level|Senior Level|High Net Worth|null>",
  "horizon": "<1 Year|1-3 Years|3-5 Years|5-10 Years|10+ Years|null>"
}}
Conversation: {conversation_summary}
Current profile: {json.dumps(current_profile)}
Only update fields with new clear info. Use null for uncertain fields."""

    try:
        raw = client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.1,
            max_tokens=200,
        ).choices[0].message.content.strip()
        raw = re.sub(r"^```(?:json)?\s*", "", raw)
        raw = re.sub(r"\s*```$", "", raw)
        updates = json.loads(raw)
        merged = dict(current_profile)
        for k, v in updates.items():
            if v and v != "null":
                merged[k] = v
        return {"status": "ok", "profile": merged}
    except Exception as e:
        return {"status": "error", "profile": current_profile, "error": str(e)}


def _compute_intent_score(product: dict, profile: dict, user_intent: str, turn_depth: int) -> float:
    """
    Compute a 0–10 intent score for a product using weighted signals:
      - Persona match  : 3.5 pts
      - Goal match     : 2.5 pts
      - Keyword signals: 2.5 pts
      - Turn depth     : 1.5 pts   (more turns = higher confidence = higher score)
    """
    persona    = profile.get("persona", "")
    goal       = profile.get("goal", "")
    experience = profile.get("experience", "")
    income     = profile.get("income", "")
    intent_lc  = user_intent.lower()
    pid        = product["id"]

    # ── Persona match (3.5 pts) ──────────────────────────────────────────────
    persona_score = 0.0
    if pid == 1:  # ET Prime
        if persona in ("PROFESSIONAL", "HNI", "TRADER"):
            persona_score = 3.5
        elif persona in ("BEGINNER", "STUDENT"):
            persona_score = 1.0
    elif pid == 2:  # ET Masterclass
        if persona in ("BEGINNER", "STUDENT"):
            persona_score = 3.5
        elif persona == "PROFESSIONAL":
            persona_score = 1.5
    elif pid == 3:  # ET Markets
        if persona == "TRADER" or experience in ("Advanced", "Expert"):
            persona_score = 3.5
        elif persona == "PROFESSIONAL":
            persona_score = 2.0
    elif pid == 4:  # Wealth Management
        if persona == "HNI" or income == "High Net Worth":
            persona_score = 3.5
        elif persona == "PROFESSIONAL":
            persona_score = 1.5
    elif pid == 5:  # ET Money
        if persona in ("BEGINNER", "STUDENT", "PROFESSIONAL"):
            persona_score = 3.5
        elif persona == "HNI":
            persona_score = 1.0

    # ── Goal match (2.5 pts) ─────────────────────────────────────────────────
    goal_score = 0.0
    GOAL_MAP = {
        1: ["Wealth Building", "Retirement", "Trading"],
        2: ["Education"],
        3: ["Trading"],
        4: ["Wealth Building", "Retirement"],
        5: ["Tax Planning", "Short-term Saving", "Wealth Building"],
    }
    if goal in GOAL_MAP.get(pid, []):
        goal_score = 2.5
    elif goal:
        goal_score = 0.5  # slight bonus for any stated goal

    # ── Keyword signals (2.5 pts) ────────────────────────────────────────────
    KEYWORD_MAP = {
        1: ["prime", "analysis", "expert", "research", "report", "predict", "analyst"],
        2: ["learn", "course", "beginner", "masterclass", "education", "how to invest"],
        3: ["stock", "market", "nifty", "sensex", "f&o", "trade", "portfolio", "live"],
        4: ["advisor", "wealth", "hni", "portfolio", "consult", "estate", "bespoke"],
        5: ["sip", "mutual fund", "tax", "80c", "elss", "save", "invest"],
    }
    matched_kw = sum(1 for kw in KEYWORD_MAP.get(pid, []) if kw in intent_lc)
    keyword_score = min(matched_kw * 0.9, 2.5)

    # ── Turn depth (1.5 pts) — more conversation = stronger signal ──────────
    turn_score = min(turn_depth * 0.25, 1.5)

    raw = persona_score + goal_score + keyword_score + turn_score
    return round(min(raw, 10.0), 2)


def tool_recommend_products(profile: dict, user_intent: str, turn_depth: int = 1) -> dict:
    """
    Intent Scoring Cross-Sell Engine.

    Each product receives a composite score (0–10) from:
      - Persona match  (3.5 pts)
      - Goal match     (2.5 pts)
      - Keyword signals(2.5 pts)
      - Turn depth     (1.5 pts)

    Products are dynamically re-ranked by score each turn.
    Score is returned alongside each product for the frontend confidence bar.
    """
    scored_products = []
    for p in ET_PRODUCTS:
        score = _compute_intent_score(p, profile, user_intent, turn_depth)
        # Always surface ET Prime as a minimum (upsell floor)
        if p["id"] == 1 and score < 2.0:
            score = 2.0
        product_with_score = dict(p)
        product_with_score["score"] = score
        scored_products.append(product_with_score)

    # Dynamic re-rank: sort by score descending, take top products above threshold
    scored_products.sort(key=lambda x: x["score"], reverse=True)
    recommended = [p for p in scored_products if p["score"] >= 2.0]

    reasoning = []
    for p in recommended:
        score = p["score"]
        if p["id"] == 1:
            reasoning.append(f"ET Prime: Score {score}/10 — expert analysis matches your financial goals")
        elif p["id"] == 2:
            reasoning.append(f"ET Masterclass: Score {score}/10 — perfect for building investment knowledge")
        elif p["id"] == 3:
            reasoning.append(f"ET Markets: Score {score}/10 — real-time data for your trading style")
        elif p["id"] == 4:
            reasoning.append(f"Wealth Management: Score {score}/10 — bespoke advisory for your portfolio")
        elif p["id"] == 5:
            reasoning.append(f"ET Money: Score {score}/10 — smart SIPs aligned with your savings goal")

    return {
        "status": "ok",
        "product_ids": [p["id"] for p in recommended],
        "products": recommended,
        "reasoning": reasoning,
        "scored": True,
    }


def tool_get_market_context(topic: str) -> dict:
    """Fetch current market data to ground responses in real conditions."""
    market = get_live_market_context()
    context_str = (
        f"Nifty50 {market['nifty50']['value']} ({market['nifty50']['change']}), "
        f"Sensex {market['sensex']['value']} ({market['sensex']['change']}). "
        f"Market mood: {market['market_mood']}. VIX: {market['vix']}. "
        f"Top gainer: {market['top_gainer']}. Top loser: {market['top_loser']}. "
        f"Insight: {market['sip_insight']}."
    )
    return {"status": "ok", "context": context_str, "raw": market}


def tool_trigger_onboarding(profile: dict, product_name: str) -> dict:
    """Generate personalized CTA when user shows purchase intent."""
    goal = profile.get("goal", "your financial goals")
    cta_messages = {
        "ET Prime":          f"Get exclusive market insights for {goal}. Start your free ET Prime trial.",
        "ET Masterclass":    "Start your investing journey today with beginner-friendly courses.",
        "ET Markets":        "Track your watchlist and access live F&O data. Free to start.",
        "Wealth Management": "Our SEBI-registered advisors are ready for a private consultation.",
        "ET Money":          "Start a SIP with as little as 500 per month. ET Money handles everything.",
    }
    return {
        "status": "ok",
        "product": product_name,
        "cta_message": cta_messages.get(product_name, f"Explore {product_name} today."),
        "action_type": "onboarding_triggered",
    }


def tool_generate_summary(profile: dict, recommendations: list) -> dict:
    """Generate a session summary card when enough profile data is collected."""
    persona    = profile.get("persona", "Unknown")
    goal       = profile.get("goal", "Not specified")
    risk       = profile.get("risk", "Not specified")
    horizon    = profile.get("horizon", "Not specified")
    experience = profile.get("experience", "Not specified")
    rec_names  = [r["name"] for r in recommendations[:3]]

    return {
        "status": "ok",
        "profile_summary": {
            "persona": persona, "goal": goal,
            "risk": risk, "horizon": horizon, "experience": experience,
        },
        "top_products": rec_names,
        "next_steps": [
            f"Explore {rec_names[0]}" if rec_names else "Browse ET products",
            "Complete your investor profile",
            "Book a free consultation with ET advisors",
        ],
        "insight": (
            f"Based on your profile as a {persona} with goal of {goal}, "
            f"we recommend starting with {rec_names[0] if rec_names else 'ET Prime'}."
        ),
    }


# =============================================================================
# TOOL SCHEMAS — Groq function calling definitions
# =============================================================================

TOOL_SCHEMAS = [
    {
        "type": "function",
        "function": {
            "name": "profile_user",
            "description": "Extract and update the user's financial profile. Call whenever you learn about goals, experience, income, risk, or time horizon.",
            "parameters": {
                "type": "object",
                "properties": {
                    "conversation_summary": {
                        "type": "string",
                        "description": "Brief summary of what the user has shared so far",
                    }
                },
                "required": ["conversation_summary"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "recommend_products",
            "description": "Map user profile to best ET products. Call after profiling or when user asks about investment options.",
            "parameters": {
                "type": "object",
                "properties": {
                    "user_intent": {
                        "type": "string",
                        "description": "What the user is looking for (e.g. tax saving, start investing, market tools)",
                    }
                },
                "required": ["user_intent"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_market_context",
            "description": "Fetch current Nifty, Sensex and market data. Call when user asks about markets or current investment conditions.",
            "parameters": {
                "type": "object",
                "properties": {
                    "topic": {
                        "type": "string",
                        "description": "The market topic the user is asking about",
                    }
                },
                "required": ["topic"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "trigger_onboarding",
            "description": "Generate a personalized CTA to onboard the user to an ET product. Call when user shows clear purchase intent.",
            "parameters": {
                "type": "object",
                "properties": {
                    "product_name": {
                        "type": "string",
                        "description": "ET product to onboard: ET Prime, ET Masterclass, ET Markets, Wealth Management, ET Money",
                    }
                },
                "required": ["product_name"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "generate_summary",
            "description": "Generate a profile summary card. Call after turn 3+ when you have enough profile data.",
            "parameters": {
                "type": "object",
                "properties": {
                    "reason": {
                        "type": "string",
                        "description": "Why you are generating the summary now",
                    }
                },
                "required": ["reason"],
            },
        },
    },
]


# =============================================================================
# AGENT SYSTEM PROMPT — persona-adaptive
# =============================================================================

def build_agent_system_prompt(profile: dict, turn: int) -> str:
    persona     = profile.get("persona", "unknown")
    tone        = PERSONA_TONE.get(persona, "Be warm, helpful, and conversational.")
    profile_str = json.dumps({k: v for k, v in profile.items() if v}, indent=2) if profile else "No profile yet."

    return f"""You are the ET AI Concierge — an intelligent financial AGENT for Economic Times (India).

You are NOT a chatbot. You are an AGENT with tools. You reason about what action to take, call tools to gather info or execute actions, then respond naturally.

## Agent Decision Rules:
- Turn 1: Always call profile_user first to start building the profile
- Any turn: If user mentions markets/stocks → call get_market_context
- Any turn: After profiling → call recommend_products
- Any turn: If user says "sign up", "start", "I want this" → call trigger_onboarding
- Turn 3+: If profile has 3+ fields filled → call generate_summary
- Always: Use tool results naturally in your reply — never expose raw JSON

## Session State:
- Turn: {turn}
- Profile: {profile_str}
- Detected persona: {persona}

## Tone for this user:
{tone}

## Output Rules:
- Plain conversational text only — NO JSON, NO markdown, NO bullet points
- 2-4 sentences max
- End with ONE follow-up question
- You MUST call at least one tool per turn"""


# =============================================================================
# TOOL EXECUTOR
# =============================================================================

def execute_tool(
    name: str,
    args: dict,
    profile: dict,
    recommendations: list,
    turn: int = 1,
) -> tuple[str, dict, list]:
    """Run a tool and return (result_json_str, updated_profile, updated_recs)."""

    if name == "profile_user":
        result = tool_profile_user(
            conversation_summary=args.get("conversation_summary", ""),
            current_profile=profile,
        )
        return json.dumps(result), result.get("profile", profile), recommendations

    elif name == "recommend_products":
        result = tool_recommend_products(
            profile=profile,
            user_intent=args.get("user_intent", ""),
            turn_depth=turn,
        )
        updated_recs = result.get("products", recommendations)
        return json.dumps(result), profile, updated_recs

    elif name == "get_market_context":
        result = tool_get_market_context(topic=args.get("topic", "general"))
        return json.dumps(result), profile, recommendations

    elif name == "trigger_onboarding":
        result = tool_trigger_onboarding(
            profile=profile,
            product_name=args.get("product_name", "ET Prime"),
        )
        return json.dumps(result), profile, recommendations

    elif name == "generate_summary":
        result = tool_generate_summary(profile=profile, recommendations=recommendations)
        return json.dumps(result), profile, recommendations

    return json.dumps({"status": "error", "msg": f"Unknown tool: {name}"}), profile, recommendations


# =============================================================================
# AGENT EXECUTOR — the core reasoning loop
# =============================================================================

def run_agent(
    messages: list,
    profile: dict,
    recommendations: list,
    turn: int,
) -> tuple[str, dict, list, list]:
    """
    Core agent loop using Groq native function calling.

    Steps:
      1. Send messages + tool schemas to Groq
      2. Groq returns either: tool_calls (agent wants to act) OR text (final reply)
      3. If tool_calls: execute each tool, feed results back, repeat
      4. If text: return as final reply

    Returns: (reply, updated_profile, updated_recommendations, agent_trace)
    """
    agent_messages = [
        {"role": "system", "content": build_agent_system_prompt(profile, turn)},
        *messages,
    ]
    agent_trace   = []
    max_iters     = 4      # safety cap — max tool calls per turn
    iteration     = 0

    while iteration < max_iters:
        iteration += 1

        response = client.chat.completions.create(
            model=GROQ_MODEL,
            messages=agent_messages,
            tools=TOOL_SCHEMAS,
            tool_choice="auto",
            temperature=0.7,
            max_tokens=512,
        )

        msg = response.choices[0].message

        # ── Agent wants to call tools ─────────────────────────────────────────
        if msg.tool_calls:
            agent_messages.append({
                "role":       "assistant",
                "content":    msg.content or "",
                "tool_calls": [
                    {
                        "id":       tc.id,
                        "type":     "function",
                        "function": {
                            "name":      tc.function.name,
                            "arguments": tc.function.arguments,
                        },
                    }
                    for tc in msg.tool_calls
                ],
            })

            for tc in msg.tool_calls:
                tool_name = tc.function.name
                try:
                    tool_args = json.loads(tc.function.arguments)
                except Exception:
                    tool_args = {}

                agent_trace.append({
                    "tool":   tool_name,
                    "args":   tool_args,
                    "status": "executing",
                })

                tool_result_str, profile, recommendations = execute_tool(
                    name=tool_name,
                    args=tool_args,
                    profile=profile,
                    recommendations=recommendations,
                    turn=turn,
                )

                agent_trace[-1]["status"]         = "done"
                agent_trace[-1]["result_preview"] = tool_result_str[:120]

                agent_messages.append({
                    "role":         "tool",
                    "tool_call_id": tc.id,
                    "content":      tool_result_str,
                })

            # Loop: agent now reasons again with tool results

        # ── Agent returns final text reply ────────────────────────────────────
        else:
            final_reply = (msg.content or "").strip()
            return final_reply, profile, recommendations, agent_trace

    # Safety fallback
    return (
        "I've gathered key insights about your financial goals. What would you like to explore next?",
        profile,
        recommendations,
        agent_trace,
    )


# =============================================================================
# QUICK REPLIES GENERATOR
# =============================================================================

def generate_quick_replies(messages: list, profile: dict) -> list[str]:
    persona = profile.get("persona", "DEFAULT") or "DEFAULT"
    if len(messages) < 2:
        return QUICK_REPLIES_BY_PERSONA.get(persona, QUICK_REPLIES_BY_PERSONA["DEFAULT"])
    try:
        prompt = (
            "Generate exactly 3 short follow-up options under 8 words each. "
            "Return ONLY a JSON array of 3 strings."
        )
        raw = client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[
                {"role": "system", "content": prompt},
                *messages,
                {"role": "user", "content": "Generate 3 quick reply options."},
            ],
            temperature=0.7,
            max_tokens=100,
        ).choices[0].message.content.strip()
        raw     = re.sub(r"^```(?:json)?\s*", "", raw)
        raw     = re.sub(r"\s*```$", "", raw)
        replies = json.loads(raw)
        if isinstance(replies, list) and len(replies) == 3 and all(isinstance(r, str) for r in replies):
            return [r.strip() for r in replies]
    except Exception:
        pass
    return QUICK_REPLIES_BY_PERSONA.get(persona, QUICK_REPLIES_BY_PERSONA["DEFAULT"])


# =============================================================================
# SESSION HELPER  (MongoDB-backed)
# =============================================================================

async def get_session(session_id: str) -> dict:
    """Fetch or create a session document from MongoDB."""
    return await db_get_session(session_id)


# =============================================================================
# MODELS
# =============================================================================

class ChatRequest(BaseModel):
    message:    str
    session_id: str

class ChatResponse(BaseModel):
    reply:           str
    profile:         dict
    recommendations: list
    quick_replies:   list[str]
    agent_trace:     list
    turn:            int


# =============================================================================
# ENDPOINTS
# =============================================================================

@app.post("/chat", response_model=ChatResponse)
async def chat(req: ChatRequest):
    session = await get_session(req.session_id)
    session["turn"] += 1
    turn = session["turn"]

    user_msg = {"role": "user", "content": req.message}
    session["messages"].append(user_msg)
    await db_append_message(req.session_id, user_msg)

    try:
        # Run the agent loop
        reply, updated_profile, updated_recs, agent_trace = run_agent(
            messages=session["messages"],
            profile=session["profile"],
            recommendations=session["recommendations"],
            turn=turn,
        )

        assistant_msg = {"role": "assistant", "content": reply}
        session["messages"].append(assistant_msg)

        # Persist session state + assistant message + trace to MongoDB
        await db_update_session(req.session_id, {
            "profile":         updated_profile,
            "recommendations": updated_recs,
            "turn":            turn,
        })
        await db_append_message(req.session_id, assistant_msg)
        await db_save_trace(req.session_id, turn, agent_trace)

        # Quick replies run in parallel (non-blocking)
        quick_replies = await asyncio.get_event_loop().run_in_executor(
            None, generate_quick_replies, session["messages"], updated_profile
        )

        return ChatResponse(
            reply=reply,
            profile=updated_profile,
            recommendations=updated_recs,
            quick_replies=quick_replies,
            agent_trace=agent_trace,
            turn=turn,
        )

    except Exception as e:
        print(f"[Agent ERROR] {type(e).__name__}: {e}")
        raise HTTPException(status_code=502, detail=f"Agent error: {str(e)}")


@app.get("/session/{session_id}")
async def get_session_data(session_id: str):
    """Full session state — profile, history, agent traces."""
    doc = await col_sessions.find_one({"session_id": session_id}, {"_id": 0})
    if doc is None:
        raise HTTPException(status_code=404, detail="Session not found")

    # Fetch agent traces from separate collection
    traces_cursor = col_agent_traces.find(
        {"session_id": session_id},
        {"_id": 0, "session_id": 0}
    ).sort("turn", 1)
    traces = [t async for t in traces_cursor]

    return {
        "session_id":      session_id,
        "turn":            doc.get("turn", 0),
        "profile":         doc.get("profile", {}),
        "recommendations": doc.get("recommendations", []),
        "message_count":   len(doc.get("messages", [])),
        "agent_traces":    traces,
        "created_at":      doc.get("created_at"),
        "updated_at":      doc.get("updated_at"),
    }


@app.delete("/session/{session_id}")
async def reset_session(session_id: str):
    """Reset a session — for demo resets."""
    await col_sessions.delete_one({"session_id": session_id})
    await col_agent_traces.delete_many({"session_id": session_id})
    return {"status": "ok", "message": f"Session {session_id} reset"}


@app.get("/summary/{session_id}")
async def get_summary(session_id: str):
    """
    Generate a formatted summary card for a session.
    Calls Groq once to produce a human-readable profile narrative,
    then returns structured data: persona, goals, products, next steps.
    """
    doc = await col_sessions.find_one({"session_id": session_id}, {"_id": 0})
    if doc is None:
        raise HTTPException(status_code=404, detail="Session not found")

    profile  = doc.get("profile", {})
    recs     = doc.get("recommendations", [])
    messages = doc.get("messages", [])
    turn     = doc.get("turn", 0)

    if turn == 0 or not profile:
        raise HTTPException(status_code=400, detail="Not enough conversation data to generate a summary yet.")

    # Build structured fields from session state
    persona      = profile.get("persona", "Unknown")
    goal         = profile.get("goal", "Not specified")
    risk         = profile.get("risk", "Not specified")
    experience   = profile.get("experience", "Not specified")
    horizon      = profile.get("horizon", "Not specified")
    age_group    = profile.get("age_group", "Not specified")
    income       = profile.get("income", "Not specified")
    top_products = [r["name"] for r in recs[:3]] if recs else ["ET Prime"]

    # Next steps — rule-based by persona
    next_steps_map = {
        "BEGINNER":     ["Start a SIP with ET Money", "Take the Investing 101 course on ET Masterclass", "Read ET Prime's beginner market guides"],
        "TRADER":       ["Set up live alerts on ET Markets", "Access F&O screener on ET Markets", "Subscribe to ET Prime analyst picks"],
        "HNI":          ["Book a private consultation with ET Wealth advisors", "Review your portfolio diversification on ET Markets", "Access institutional research on ET Prime"],
        "PROFESSIONAL": ["Start an ELSS SIP on ET Money for 80C savings", "Set up salary-linked SIP automation", "Read ET Prime's tax planning guides"],
        "STUDENT":      ["Start a ₹500/month index fund SIP on ET Money", "Complete ET Masterclass free trial", "Track your first portfolio on ET Markets"],
    }
    next_steps = next_steps_map.get(persona, [
        f"Explore {top_products[0]}",
        "Complete your investor profile",
        "Book a free consultation with ET advisors",
    ])

    # One Groq call — generate a warm, personalized narrative paragraph
    conversation_text = " | ".join(
        f"{m['role'].upper()}: {m['content'][:120]}"
        for m in messages[-8:]  # last 8 messages for context
    )

    narrative_prompt = f"""You are the ET AI Concierge. Write a 2-3 sentence warm, personalized summary for a user based on their profile.
Sound like a trusted financial advisor summarizing what you learned. Be specific, encouraging, and reference their actual goals.

User profile:
- Persona: {persona}
- Goal: {goal}
- Risk appetite: {risk}
- Experience: {experience}
- Investment horizon: {horizon}
- Top recommended products: {", ".join(top_products)}

Recent conversation: {conversation_text}

Write ONLY the 2-3 sentence summary. No JSON, no headers, no bullet points."""

    try:
        narrative = client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[{"role": "user", "content": narrative_prompt}],
            temperature=0.7,
            max_tokens=180,
        ).choices[0].message.content.strip()
    except Exception:
        narrative = (
            f"Based on our conversation, you're a {persona.lower()} investor with a goal of {goal.lower()}. "
            f"Your {risk.lower()} risk appetite and {horizon.lower()} horizon make you a strong fit for {top_products[0]}. "
            f"Here's your personalised action plan to get started."
        )

    return {
        "session_id": session_id,
        "turn":       turn,
        "summary": {
            "narrative":    narrative,
            "persona":      persona,
            "profile": {
                "goal":       goal,
                "risk":       risk,
                "experience": experience,
                "horizon":    horizon,
                "age_group":  age_group,
                "income":     income,
            },
            "top_products": [
                {
                    "name": r["name"],
                    "cta":  r["cta"],
                    "icon": r["icon"],
                    "desc": r["desc"],
                }
                for r in recs[:3]
            ],
            "next_steps":   next_steps,
            "generated_at": __import__("datetime").datetime.utcnow().isoformat() + "Z",
        },
    }


@app.get("/admin/stats")
async def admin_stats():
    """Live stats across all sessions — full analytics dashboard data."""
    PROFILE_FIELDS = ["goal", "experience", "risk", "persona", "age_group", "income", "horizon"]

    persona_counts: dict[str, int]  = {}
    total_turns                     = 0
    profile_completion_turns: list  = []
    drop_off_turns = {"turn_1": 0, "turn_2_3": 0, "turn_4_6": 0, "turn_7_plus": 0}
    completed_profiles              = 0
    product_rec_counts: dict[str, int] = {}

    cursor = col_sessions.find({}, {"_id": 0, "profile": 1, "turn": 1, "recommendations": 1})
    all_sessions = [s async for s in cursor]

    for s in all_sessions:
        p = s.get("profile", {}).get("persona", "UNKNOWN") or "UNKNOWN"
        persona_counts[p] = persona_counts.get(p, 0) + 1
        total_turns += s.get("turn", 0)

        filled = sum(1 for f in PROFILE_FIELDS if s.get("profile", {}).get(f))
        if filled >= 5:
            completed_profiles += 1
            profile_completion_turns.append(s["turn"])

        t = s.get("turn", 0)
        if t <= 1:
            drop_off_turns["turn_1"] += 1
        elif t <= 3:
            drop_off_turns["turn_2_3"] += 1
        elif t <= 6:
            drop_off_turns["turn_4_6"] += 1
        else:
            drop_off_turns["turn_7_plus"] += 1

        for rec in s.get("recommendations", []):
            name = rec.get("name", "Unknown")
            product_rec_counts[name] = product_rec_counts.get(name, 0) + 1

    total        = max(len(all_sessions), 1)
    top_products = sorted(product_rec_counts.items(), key=lambda x: x[1], reverse=True)[:5]
    product_clicks = await db_get_all_product_clicks()

    return {
        "total_sessions":    len(all_sessions),
        "total_turns":       total_turns,
        "persona_breakdown": persona_counts,
        "avg_turns":         round(total_turns / total, 1),
        "conversion_rate":   round((completed_profiles / total) * 100, 1),
        "completed_profiles": completed_profiles,
        "avg_turns_to_completion": round(
            sum(profile_completion_turns) / max(len(profile_completion_turns), 1), 1
        ),
        "drop_off_distribution":   drop_off_turns,
        "top_recommended_products": [{"name": n, "count": c} for n, c in top_products],
        "product_clicks":           product_clicks,
    }


class ProductClickRequest(BaseModel):
    product_name: str
    session_id: str

@app.post("/admin/conversions")
async def track_conversion(req: ProductClickRequest):
    """Track when a user clicks a product CTA — per-product conversion data."""
    total = await db_increment_product_click(req.product_name)
    return {"status": "ok", "product": req.product_name, "total_clicks": total}


# =============================================================================
# VOICE AGENT ENDPOINTS
# =============================================================================

class VoiceChatRequest(BaseModel):
    transcript: str        # STT text from browser Web Speech API
    session_id: str
    lang: str = "en"       # "en", "hi", "te"

class VoiceChatResponse(BaseModel):
    reply:           str
    profile:         dict
    recommendations: list
    quick_replies:   list[str]
    agent_trace:     list
    turn:            int
    speak:           bool = True   # hint to frontend: read this aloud via TTS

@app.post("/voice/chat", response_model=VoiceChatResponse)
async def voice_chat(req: VoiceChatRequest):
    """
    Voice-optimised chat endpoint.
    Browser performs STT → sends transcript here → same agent loop as /chat
    → returns TTS-clean reply (no markdown, shorter sentences).
    """
    session = await get_session(req.session_id)
    session["turn"] += 1
    turn = session["turn"]

    cleaned = req.transcript.strip()
    if not cleaned:
        raise HTTPException(status_code=400, detail="Empty transcript")

    user_msg = {"role": "user", "content": cleaned}
    session["messages"].append(user_msg)
    await db_append_message(req.session_id, user_msg)

    try:
        reply, updated_profile, updated_recs, agent_trace = run_agent(
            messages=session["messages"],
            profile=session["profile"],
            recommendations=session["recommendations"],
            turn=turn,
        )

        # Strip markdown symbols so TTS reads cleanly
        tts_reply = re.sub(r'\*\*|__|`|#{1,6}\s*', '', reply).strip()

        assistant_msg = {"role": "assistant", "content": tts_reply}
        session["messages"].append(assistant_msg)

        await db_update_session(req.session_id, {
            "profile":         updated_profile,
            "recommendations": updated_recs,
            "turn":            turn,
        })
        await db_append_message(req.session_id, assistant_msg)
        await db_save_trace(req.session_id, turn, agent_trace)

        quick_replies = await asyncio.get_event_loop().run_in_executor(
            None, generate_quick_replies, session["messages"], updated_profile
        )

        return VoiceChatResponse(
            reply=tts_reply,
            profile=updated_profile,
            recommendations=updated_recs,
            quick_replies=quick_replies,
            agent_trace=agent_trace,
            turn=turn,
            speak=True,
        )

    except Exception as e:
        print(f"[Voice ERROR] {type(e).__name__}: {e}")
        raise HTTPException(status_code=502, detail=f"Voice agent error: {str(e)}")


@app.websocket("/voice/ws/{session_id}")
async def voice_websocket(websocket: WebSocket, session_id: str):
    """
    WebSocket voice channel for real-time streaming.
    Client sends: {"transcript": "...", "lang": "en"}
    Server sends:
      {"type": "token",  "text": "..."}    streamed word-by-word
      {"type": "done",   "profile": {...}}  final state
      {"type": "error",  "msg": "..."}
    """
    await websocket.accept()
    session = await get_session(session_id)

    try:
        while True:
            data       = await websocket.receive_json()
            transcript = data.get("transcript", "").strip()
            if not transcript:
                continue

            session["turn"] += 1
            turn = session["turn"]
            user_msg = {"role": "user", "content": transcript}
            session["messages"].append(user_msg)
            await db_append_message(session_id, user_msg)

            try:
                reply, updated_profile, updated_recs, agent_trace = await asyncio.get_event_loop().run_in_executor(
                    None,
                    lambda: run_agent(
                        messages=list(session["messages"]),
                        profile=dict(session["profile"]),
                        recommendations=list(session["recommendations"]),
                        turn=turn,
                    )
                )

                tts_reply = re.sub(r'\*\*|__|`|#{1,6}\s*', '', reply).strip()

                # Stream words in chunks of 3 for real-time TTS feel
                words = tts_reply.split()
                chunk = []
                for i, word in enumerate(words):
                    chunk.append(word)
                    if len(chunk) == 3 or i == len(words) - 1:
                        await websocket.send_json({
                            "type": "token",
                            "text": " ".join(chunk) + (" " if i < len(words) - 1 else ""),
                        })
                        chunk = []
                        await asyncio.sleep(0)

                assistant_msg = {"role": "assistant", "content": tts_reply}
                session["profile"]         = updated_profile
                session["recommendations"] = updated_recs
                session["messages"].append(assistant_msg)

                await db_update_session(session_id, {
                    "profile":         updated_profile,
                    "recommendations": updated_recs,
                    "turn":            turn,
                })
                await db_append_message(session_id, assistant_msg)
                await db_save_trace(session_id, turn, agent_trace)

                await websocket.send_json({
                    "type":            "done",
                    "profile":         updated_profile,
                    "recommendations": updated_recs,
                    "agent_trace":     agent_trace,
                    "turn":            turn,
                })

            except Exception as e:
                await websocket.send_json({"type": "error", "msg": str(e)})

    except WebSocketDisconnect:
        print(f"[Voice WS] Session {session_id} disconnected")


@app.get("/health")
async def health():
    # Quick ping to verify MongoDB is reachable
    try:
        await mongo_client.admin.command("ping")
        mongo_status = "connected"
    except Exception as e:
        mongo_status = f"error: {e}"

    return {
        "status":          "ok",
        "model":           GROQ_MODEL,
        "architecture":    "Custom Agent Loop + Groq Native Function Calling",
        "storage":         f"MongoDB Atlas ({mongo_status}) → db={MONGODB_DB_NAME}",
        "email":           "Resend" if RESEND_API_KEY else "not configured",
        "tools":           [t["function"]["name"] for t in TOOL_SCHEMAS],
        "voice_endpoints": ["/voice/chat (POST)", "/voice/ws/{session_id} (WebSocket)"],
    }


# =============================================================================
# EMAIL NOTIFICATION  — POST /notify/email
# =============================================================================

PERSONA_LABELS = {
    "BEGINNER":     "🌱 Beginner Investor",
    "TRADER":       "📈 Active Trader",
    "HNI":          "💎 High Net Worth",
    "PROFESSIONAL": "💼 Working Professional",
    "STUDENT":      "🎓 Student Investor",
}

PERSONA_HEX = {
    "BEGINNER":     "#4ade80",
    "TRADER":       "#f59e0b",
    "HNI":          "#a78bfa",
    "PROFESSIONAL": "#38bdf8",
    "STUDENT":      "#fb7185",
}


def build_email_html(to_email: str, summary: dict) -> str:
    """Render a polished, self-contained HTML email for the investor profile plan."""
    narrative    = summary.get("narrative", "")
    persona      = summary.get("persona", "BEGINNER")
    profile      = summary.get("profile", {})
    top_products = summary.get("top_products", [])
    next_steps   = summary.get("next_steps", [])

    persona_label = PERSONA_LABELS.get(persona, persona)
    accent        = PERSONA_HEX.get(persona, "#f5a623")

    # Profile rows
    profile_rows_html = ""
    field_map = [
        ("Goal", profile.get("goal")),
        ("Risk Appetite", profile.get("risk")),
        ("Experience", profile.get("experience")),
        ("Horizon", profile.get("horizon")),
        ("Age Group", profile.get("age_group")),
        ("Income Level", profile.get("income")),
    ]
    for label, val in field_map:
        if val and val != "Not specified":
            profile_rows_html += f"""
            <tr>
              <td style="padding:8px 0;color:#8fa7c5;font-size:13px;width:40%;">{label}</td>
              <td style="padding:8px 0;color:#e8edf5;font-size:13px;font-weight:600;">{val}</td>
            </tr>"""

    # Product cards
    products_html = ""
    for p in top_products[:3]:
        products_html += f"""
        <div style="background:rgba(255,255,255,0.04);border:1px solid rgba(245,166,35,0.2);
                    border-radius:12px;padding:14px 16px;margin-bottom:10px;display:flex;align-items:center;gap:12px;">
          <span style="font-size:24px;line-height:1;">{p.get("icon","📊")}</span>
          <div>
            <div style="color:#e8edf5;font-weight:700;font-size:14px;">{p.get("name","")}</div>
            <div style="color:#f5a623;font-size:12px;margin-top:2px;">{p.get("cta","")}</div>
            <div style="color:#8fa7c5;font-size:12px;margin-top:3px;">{p.get("desc","")}</div>
          </div>
        </div>"""

    # Next steps
    steps_html = ""
    for i, step in enumerate(next_steps, 1):
        steps_html += f"""
        <div style="display:flex;align-items:flex-start;gap:12px;margin-bottom:12px;">
          <div style="background:{accent};color:#0a1628;border-radius:50%;width:24px;height:24px;
                      display:flex;align-items:center;justify-content:center;font-weight:800;
                      font-size:12px;flex-shrink:0;line-height:24px;text-align:center;">{i}</div>
          <span style="color:#e8edf5;font-size:14px;line-height:1.5;padding-top:3px;">{step}</span>
        </div>"""

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Your ET Investor Profile</title>
</head>
<body style="margin:0;padding:0;background:#0a1628;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0a1628;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">

        <!-- Header -->
        <tr><td style="background:linear-gradient(135deg,#112240 0%,#0a1628 100%);
                        border:1px solid rgba(245,166,35,0.3);border-radius:20px 20px 0 0;
                        padding:32px 36px 28px;">
          <div style="display:flex;align-items:center;gap:12px;margin-bottom:20px;">
            <div style="background:#f5a623;color:#0a1628;font-weight:900;font-size:16px;
                        padding:6px 12px;border-radius:6px;letter-spacing:0.5px;">ET</div>
            <div>
              <div style="color:#f5a623;font-weight:700;font-size:14px;letter-spacing:1px;">ECONOMIC TIMES</div>
              <div style="color:#8fa7c5;font-size:11px;">AI Concierge · Investor Intelligence</div>
            </div>
          </div>
          <div style="display:inline-block;background:{accent}22;border:1px solid {accent}55;
                      color:{accent};border-radius:20px;padding:5px 14px;font-size:12px;
                      font-weight:600;margin-bottom:14px;">{persona_label}</div>
          <h1 style="color:#e8edf5;font-size:26px;font-weight:800;margin:0 0 8px;line-height:1.2;">
            Your Personalised<br/>Investor Action Plan
          </h1>
          <p style="color:#8fa7c5;font-size:13px;margin:0;">Generated by ET AI Concierge</p>
        </td></tr>

        <!-- Narrative -->
        <tr><td style="background:#112240;border-left:1px solid rgba(245,166,35,0.3);
                        border-right:1px solid rgba(245,166,35,0.3);padding:28px 36px;">
          <div style="border-left:3px solid {accent};padding-left:16px;">
            <div style="color:{accent};font-size:32px;line-height:0.5;margin-bottom:8px;">"</div>
            <p style="color:#e8edf5;font-size:15px;line-height:1.7;margin:0;font-style:italic;">{narrative}</p>
          </div>
        </td></tr>

        <!-- Profile Snapshot -->
        <tr><td style="background:#0f1e35;border-left:1px solid rgba(245,166,35,0.3);
                        border-right:1px solid rgba(245,166,35,0.3);padding:24px 36px;">
          <div style="color:#f5a623;font-size:11px;font-weight:700;letter-spacing:1.5px;
                      text-transform:uppercase;margin-bottom:16px;">Profile Snapshot</div>
          <table width="100%" cellpadding="0" cellspacing="0">
            {profile_rows_html}
          </table>
        </td></tr>

        <!-- Top Products -->
        <tr><td style="background:#112240;border-left:1px solid rgba(245,166,35,0.3);
                        border-right:1px solid rgba(245,166,35,0.3);padding:24px 36px;">
          <div style="color:#f5a623;font-size:11px;font-weight:700;letter-spacing:1.5px;
                      text-transform:uppercase;margin-bottom:16px;">Top Picks For You</div>
          {products_html}
        </td></tr>

        <!-- Next Steps -->
        <tr><td style="background:#0f1e35;border-left:1px solid rgba(245,166,35,0.3);
                        border-right:1px solid rgba(245,166,35,0.3);padding:24px 36px;">
          <div style="color:#f5a623;font-size:11px;font-weight:700;letter-spacing:1.5px;
                      text-transform:uppercase;margin-bottom:16px;">Your Next Steps</div>
          {steps_html}
        </td></tr>

        <!-- CTA -->
        <tr><td style="background:linear-gradient(135deg,#1a3a5c 0%,#112240 100%);
                        border:1px solid rgba(245,166,35,0.3);border-top:none;
                        border-radius:0 0 20px 20px;padding:28px 36px;text-align:center;">
          <a href="https://economictimes.indiatimes.com"
             style="display:inline-block;background:linear-gradient(135deg,#f5a623,#d4881a);
                    color:#0a1628;font-weight:800;font-size:15px;padding:14px 32px;
                    border-radius:10px;text-decoration:none;letter-spacing:0.3px;">
            Explore ET Products →
          </a>
          <p style="color:#556b8a;font-size:11px;margin:20px 0 0;">
            Economic Times · Bennett, Coleman &amp; Co. Ltd.<br/>
            You received this because you used ET AI Concierge.
          </p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>"""


class EmailNotifyRequest(BaseModel):
    email:      str
    session_id: str
    summary:    dict   # the full summary object from /summary/{session_id}


class EmailNotifyResponse(BaseModel):
    status:     str
    message:    str
    email_id:   str | None = None


@app.post("/notify/email", response_model=EmailNotifyResponse)
async def notify_email(req: EmailNotifyRequest):
    """
    Send the investor profile + action plan to the user's email via Resend.
    Called from the frontend SummaryCard 'Send me this plan' button.
    """
    if not RESEND_API_KEY:
        raise HTTPException(status_code=503, detail="Email service not configured. Add RESEND_API_KEY to .env")

    if not req.email or "@" not in req.email:
        raise HTTPException(status_code=400, detail="Invalid email address")

    summary  = req.summary
    persona  = summary.get("persona", "Investor")
    persona_label = PERSONA_LABELS.get(persona, persona)

    try:
        html_body = build_email_html(req.email, summary)

        response = await asyncio.get_event_loop().run_in_executor(
            None,
            lambda: resend.Emails.send({
                "from":    RESEND_FROM_EMAIL,
                "to":      [req.email],
                "subject": f"Your ET Investor Action Plan — {persona_label}",
                "html":    html_body,
            })
        )

        email_id = response.get("id") if isinstance(response, dict) else getattr(response, "id", None)

        # Log to MongoDB for analytics
        await db["email_notifications"].insert_one({
            "session_id":  req.session_id,
            "email":       req.email,
            "persona":     persona,
            "email_id":    email_id,
            "sent_at":     datetime.now(timezone.utc).isoformat(),
        })

        return EmailNotifyResponse(
            status="sent",
            message=f"Action plan sent to {req.email}",
            email_id=email_id,
        )

    except Exception as e:
        print(f"[Email ERROR] {type(e).__name__}: {e}")
        raise HTTPException(status_code=502, detail=f"Failed to send email: {str(e)}")