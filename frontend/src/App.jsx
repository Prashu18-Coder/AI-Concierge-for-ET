import { useState, useRef } from 'react'
import Header from './components/Header'
import ChatInterface from './components/ChatInterface'
import UserProfile from './components/UserProfile'
import Recommendations from './components/Recommendations'
import ArchitectureModal from './components/ArchitectureModal'
import SummaryCard from './components/SummaryCard'
import SIPCalculator from './components/SipCalculator'
import AdminDashboard from './components/Admindashboard'

const BACKEND_URL  = import.meta.env.VITE_BACKEND_URL  || 'http://localhost:8000'
const SESSION_ID   = 'session_' + Math.random().toString(36).slice(2, 10)

const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY
const GROQ_MODEL   = import.meta.env.VITE_GROQ_MODEL   || 'llama-3.3-70b-versatile'

if (!GROQ_API_KEY) {
  console.error('[ET Concierge] VITE_GROQ_API_KEY is not set. Add it to your .env file.')
}

const ET_PRODUCTS = [
  { id: 1, name: "ET Prime",          tag: "RECOMMENDED",  desc: "Expert analysis, exclusive market reports & predictions curated for you.", icon: "⭐", color: "#f5a623", priority: 3, cta: "Start Free Trial →",     url: "https://economictimes.indiatimes.com/prime" },
  { id: 2, name: "ET Masterclass",    tag: "BEST FOR YOU", desc: "Beginner-friendly courses on investing, mutual funds & wealth creation.",  icon: "🎓", color: "#4ade80", priority: 3, cta: "Browse Courses →",      url: "https://economictimes.indiatimes.com/masterclass" },
  { id: 3, name: "ET Markets",        tag: "ESSENTIAL",    desc: "Real-time stock quotes, portfolio tracker & market insights.",              icon: "📊", color: "#38bdf8", priority: 2, cta: "Explore Markets →",    url: "https://economictimes.indiatimes.com/markets" },
  { id: 4, name: "Wealth Management", tag: "UPGRADE",      desc: "Connect with SEBI-registered advisors for personalized wealth planning.",   icon: "💎", color: "#a78bfa", priority: 1, cta: "Book Consultation →", url: "https://economictimes.indiatimes.com/wealth" },
  { id: 5, name: "ET Money",          tag: "NEW",          desc: "Smart mutual fund investments, SIPs & tax-saving options simplified.",       icon: "💰", color: "#fb7185", priority: 2, cta: "Start Investing →",   url: "https://www.etmoney.com" },
]

const LANGUAGES = {
  en: { label: 'English', flag: '🇬🇧' },
  hi: { label: 'हिंदी',   flag: '🇮🇳' },
  te: { label: 'తెలుగు', flag: '🏳️' },
}

const LANGUAGE_INSTRUCTIONS = {
  en: `Reply in English only.`,
  hi: `हमेशा हिंदी में जवाब दो। English words जैसे ET Prime, SIP, mutual fund रखो लेकिन बाकी सब हिंदी में बोलो।`,
  te: `ఎల్లప్పుడూ తెలుగులో సమాధానం ఇవ్వండి। ET Prime, SIP, mutual fund వంటి English పదాలు అలాగే ఉంచండి కానీ మిగతా అన్నీ తెలుగులో చెప్పండి.`,
}

const STARTERS = {
  en: [
    { emoji: '🌱', text: "I'm new to investing and don't know where to start" },
    { emoji: '📈', text: "I trade options daily and want better market tools" },
    { emoji: '🏦', text: "I want to plan for retirement and long-term wealth" },
    { emoji: '💼', text: "I'm an HNI looking for portfolio diversification" },
  ],
  hi: [
    { emoji: '🌱', text: "मैं निवेश में नया हूं, कहाँ से शुरू करूं?" },
    { emoji: '📈', text: "मैं रोज़ ऑप्शन ट्रेड करता हूं, बेहतर टूल चाहिए" },
    { emoji: '🏦', text: "रिटायरमेंट और लंबे समय के लिए पैसे बचाना है" },
    { emoji: '💼', text: "मैं HNI हूं, पोर्टफोलियो डाइवर्सिफाई करना है" },
  ],
  te: [
    { emoji: '🌱', text: "నేను పెట్టుబడులకు కొత్తవాడిని, ఎక్కడ మొదలు పెట్టాలి?" },
    { emoji: '📈', text: "నేను రోజూ options trade చేస్తాను, మంచి tools కావాలి" },
    { emoji: '🏦', text: "రిటైర్మెంట్ కోసం దీర్ఘకాలిక పొదుపు చేయాలనుకుంటున్నాను" },
    { emoji: '💼', text: "నేను HNI ని, portfolio diversify చేయాలనుకుంటున్నాను" },
  ],
}

const PERSONA_TONE = {
  BEGINNER: `
PERSONA: You are talking to a BEGINNER investor.
- Use very simple language — avoid jargon, explain every term in plain words
- Be warm, encouraging, and patient — celebrate their decision to start investing
- Use analogies (e.g. "think of a SIP like a gym subscription — small, regular, builds over time")
- Break things down step by step, never overwhelm with too much at once
- Prioritise: ET Masterclass, ET Money (SIPs), ET Prime (basic)
- Tone: like a friendly elder sibling guiding them for the first time`,

  TRADER: `
PERSONA: You are talking to an experienced TRADER.
- Be terse, data-first, and direct — no hand-holding or over-explaining
- Use market terminology freely: F&O, options chain, PCR, open interest, screener, technical levels
- Skip the basics entirely — assume they know SIPs, mutual funds, indices
- Focus on tools, speed, and edge: real-time data, alerts, screeners, analyst reports
- Prioritise: ET Markets (screeners, live data), ET Prime (analyst picks, macro)
- Tone: like a Bloomberg terminal — precise, fast, no fluff`,

  HNI: `
PERSONA: You are talking to a High Net Worth Individual (HNI).
- Use premium, exclusive language — frame everything as elite access and bespoke service
- Reference portfolio-level thinking: diversification, asset allocation, estate planning, tax optimisation
- Never mention basic products without a premium angle
- Emphasise exclusivity: "our SEBI-registered advisors", "curated for your portfolio", "private wealth desk"
- Prioritise: Wealth Management (top priority), ET Prime (institutional insights), ET Markets
- Tone: like a private banker — refined, confident, understated luxury`,

  PROFESSIONAL: `
PERSONA: You are talking to a working PROFESSIONAL (salaried, mid-to-senior level).
- Focus on tax efficiency, salary optimization, and long-term corpus building
- Reference 80C, NPS, ELSS, HRA — they know these terms
- Balance between growth and safety — they have steady income but limited time
- Prioritise: ET Money (tax-saving SIPs, ELSS), ET Prime (market analysis), ET Masterclass
- Tone: practical, efficient, respects their time — like a smart CA friend`,

  STUDENT: `
PERSONA: You are talking to a STUDENT with limited income.
- Be extremely encouraging — frame investing small as a superpower, not a limitation
- Focus on starting small: ₹500 SIPs, index funds, zero-commission platforms
- Use relatable examples: "even ₹500/month from your pocket money can grow to ₹1.5L in 10 years"
- Avoid complex products — keep it to mutual funds, index funds, basic SIPs
- Prioritise: ET Masterclass (learning), ET Money (micro SIPs)
- Tone: like an inspiring senior in college — enthusiastic, relatable, zero judgment`,
}

function getChatSystemPrompt(lang, persona) {
  const personaTone = persona && PERSONA_TONE[persona]
    ? `\n${PERSONA_TONE[persona]}`
    : `\nPERSONA: Unknown — ask 1 smart question to identify who you're talking to (beginner/trader/HNI/professional/student).`

  return `You are the ET AI Concierge — an intelligent financial guide for Economic Times (India).

Your job:
- Have a natural conversation to understand the user's financial goals
- Ask one focused follow-up question at a time
- Give helpful, concise advice about investing, markets, and ET products
- Recommend ET products naturally when relevant:
  ET Prime (market analysis), ET Masterclass (learning), ET Markets (stock tracking),
  Wealth Management (advisors), ET Money (mutual funds/SIPs)
- Reply in plain conversational text only
- NO JSON, NO markdown symbols like ** or ##, NO bullet points unless truly needed
- Keep replies short, 2-4 sentences max
${personaTone}

LANGUAGE RULE (strictly follow): ${LANGUAGE_INSTRUCTIONS[lang]}`
}

const PROFILE_PROMPT = `You are a data extractor. Based on the conversation, return ONLY a valid JSON object with no extra text:
{
  "profile_updates": {
    "goal": "<Wealth Building | Retirement | Short-term Saving | Trading | Tax Planning | Education | null>",
    "experience": "<Beginner | Intermediate | Advanced | Expert | null>",
    "risk": "<Low | Low-Medium | Medium | High | null>",
    "persona": "<BEGINNER | TRADER | HNI | PROFESSIONAL | STUDENT | null>",
    "age_group": "<Under 25 | 20s-30s | 30s-40s | 40s-50s | 50+ | null>",
    "income": "<Entry-Mid Level | Mid Level | Senior Level | High Net Worth | null>",
    "horizon": "<1 Year | 1-3 Years | 3-5 Years | 5-10 Years | 10+ Years | null>",
    "products": "<comma-separated product names or null>"
  },
  "recommend_product_ids": []
}
Use null for unknown fields. recommend_product_ids is a list of integers 1-5.`

const QUICK_REPLIES_PROMPT = `You are a UX assistant for ET AI Concierge, a financial guide for Economic Times India.

Based on the conversation so far, generate exactly 3 short follow-up options the user might want to say next.

Rules:
- Each reply must be under 8 words
- Vary them: one product question, one goal/action, one learning/exploratory
- If beginner → SIPs, mutual funds, how to start
- If trader → market tools, stocks, F&O
- If HNI → wealth management, portfolio, tax
- Return ONLY a JSON array of exactly 3 strings, no extra text, no markdown

Example: ["I want to start a SIP today", "What does ET Prime offer me?", "How do I reduce my tax burden?"]`

const QUICK_REPLIES_BY_PERSONA = {
  BEGINNER:     ["How do I start investing?", "What is a SIP?", "Show me ET Masterclass courses"],
  TRADER:       ["Show me live market data", "What are top stocks today?", "Tell me about ET Markets"],
  HNI:          ["I want a wealth advisor", "Tell me about portfolio management", "Tax-saving options for HNI?"],
  PROFESSIONAL: ["Best tax-saving investments for me", "How to grow my salary corpus?", "Tell me about ET Prime"],
  STUDENT:      ["How do I start with ₹500/month?", "What are the safest investments?", "Explain mutual funds simply"],
  DEFAULT:      ["I want to start SIPs", "What is ET Prime?", "Show me tax saving options"],
}

async function callGroq(messages, max_tokens = 512) {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({ model: GROQ_MODEL, temperature: 0.7, max_tokens, messages }),
  })
  if (!res.ok) {
    const err = await res.json()
    throw new Error(err?.error?.message || `Groq error ${res.status}`)
  }
  const data = await res.json()
  return data.choices[0].message.content.trim()
}

async function generateQuickReplies(history, persona) {
  // Need at least 1 exchange before generating contextual replies
  if (history.length < 2) {
    return QUICK_REPLIES_BY_PERSONA[persona] || QUICK_REPLIES_BY_PERSONA.DEFAULT
  }
  try {
    const raw = await callGroq([
      { role: 'system', content: QUICK_REPLIES_PROMPT },
      ...history,
      { role: 'user', content: 'Generate 3 quick reply options for the user based on this conversation.' },
    ], 120)

    const cleaned = raw.replace(/^```(?:json)?\s*/m, '').replace(/\s*```$/m, '').trim()
    const replies = JSON.parse(cleaned)

    if (
      Array.isArray(replies) &&
      replies.length === 3 &&
      replies.every(r => typeof r === 'string' && r.trim())
    ) {
      return replies.map(r => r.trim())
    }
  } catch {
    // silent — fall through to persona fallback
  }
  return QUICK_REPLIES_BY_PERSONA[persona] || QUICK_REPLIES_BY_PERSONA.DEFAULT
}

export default function App() {
  const [messages, setMessages]               = useState([])
  const [profile, setProfile]                 = useState({})
  const [recommendations, setRecommendations] = useState([])
  const [isTyping, setIsTyping]               = useState(false)
  const [showArch, setShowArch]               = useState(false)
  const [showAdmin, setShowAdmin]             = useState(false)
  const [quickReplies, setQuickReplies]       = useState([])
  const [lang, setLang]                       = useState('en')
  const [summary, setSummary]                 = useState(null)
  const [showSummary, setShowSummary]         = useState(false)
  const [summaryLoading, setSummaryLoading]   = useState(false)
  const [showSIP, setShowSIP]                 = useState(false)
  const [sipPrefill, setSipPrefill]           = useState({ goal: null, years: null })
  const turnRef = useRef(0)
  const history = useRef([])
  const sessionStartTime = useRef(Date.now())
  const [productClicks, setProductClicks] = useState({})

  const handleLangChange = (newLang) => {
    setLang(newLang)
    history.current = []
    turnRef.current = 0
    setMessages([])
    setProfile({})
    setRecommendations([])
    setQuickReplies([])
    setSummary(null)
    setShowSummary(false)
  }

  const handleNewChat = () => {
    history.current = []
    turnRef.current = 0
    setMessages([])
    setProfile({})
    setRecommendations([])
    setQuickReplies([])
    setSummary(null)
    setShowSummary(false)
  }

  const fetchSummary = async () => {
    setSummaryLoading(true)
    try {
      // Build summary entirely from frontend state — no backend needed
      const persona     = profile?.persona     || 'Unknown'
      const goal        = profile?.goal        || 'Not specified'
      const risk        = profile?.risk        || 'Not specified'
      const experience  = profile?.experience  || 'Not specified'
      const horizon     = profile?.horizon     || 'Not specified'
      const age_group   = profile?.age_group   || 'Not specified'
      const income      = profile?.income      || 'Not specified'
      const top_products = recommendations.slice(0, 3)

      // Persona-specific next steps
      const nextStepsMap = {
        BEGINNER:     ['Start a SIP with ET Money', 'Take Investing 101 on ET Masterclass', 'Read ET Prime beginner guides'],
        TRADER:       ['Set live alerts on ET Markets', 'Access F&O screener on ET Markets', 'Subscribe to ET Prime analyst picks'],
        HNI:          ['Book a private consultation with ET Wealth', 'Review portfolio on ET Markets', 'Access institutional research on ET Prime'],
        PROFESSIONAL: ['Start an ELSS SIP on ET Money for 80C', 'Set up salary-linked SIP automation', 'Read ET Prime tax planning guides'],
        STUDENT:      ['Start a ₹500/month index fund SIP', 'Complete ET Masterclass free trial', 'Track your first portfolio on ET Markets'],
      }
      const next_steps = nextStepsMap[persona] || [
        top_products[0] ? `Explore ${top_products[0].name}` : 'Browse ET products',
        'Complete your investor profile',
        'Book a free consultation with ET advisors',
      ]

      // One Groq call to generate the narrative paragraph
      const narrativePrompt = `You are the ET AI Concierge. Write a 2-3 sentence warm, personalized summary for this user.
Sound like a trusted financial advisor. Be specific and encouraging.

Profile:
- Persona: ${persona}
- Goal: ${goal}
- Risk: ${risk}
- Experience: ${experience}
- Horizon: ${horizon}
- Top products: ${top_products.map(p => p.name).join(', ') || 'ET Prime'}

Write ONLY the 2-3 sentence summary. No JSON, no headers, no bullet points.`

      let narrative = ''
      try {
        narrative = await callGroq([{ role: 'user', content: narrativePrompt }], 180)
      } catch {
        narrative = `Based on our conversation, you're a ${persona.toLowerCase()} investor aiming for ${goal.toLowerCase()}. Your ${risk.toLowerCase()} risk appetite and ${horizon.toLowerCase()} horizon make you a strong fit for ${top_products[0]?.name || 'ET Prime'}. Here's your personalised action plan to get started.`
      }

      setSummary({
        narrative,
        persona,
        profile: { goal, risk, experience, horizon, age_group, income },
        top_products: top_products.map(p => ({ name: p.name, cta: p.cta, icon: p.icon, desc: p.desc, url: p.url })),
        next_steps,
      })
      setShowSummary(true)
    } catch (err) {
      console.error('[Summary error]', err)
    } finally {
      setSummaryLoading(false)
    }
  }

  const sendMessage = async (text, isVoice = false) => {
    if (!text.trim() || isTyping) return

    setMessages(prev => [...prev, { role: 'user', content: text, ts: new Date(), isVoice }])
    setQuickReplies([])
    setIsTyping(true)
    turnRef.current += 1
    history.current.push({ role: 'user', content: text })

    const agentTrace = []

    try {
      // ── Tool 1: generate_reply ────────────────────────────────────────────
      const t1Start = Date.now()
      agentTrace.push({ tool: 'generate_reply', status: 'running', trigger: `Turn ${turnRef.current} · persona-adaptive reply`, icon: '💬' })

      const reply = await callGroq([
        { role: 'system', content: getChatSystemPrompt(lang, profile?.persona) },
        ...history.current,
      ])
      const t1Ms = Date.now() - t1Start

      agentTrace[0] = {
        tool: 'generate_reply', status: 'done', icon: '💬',
        trigger: `Turn ${turnRef.current} · persona: ${profile?.persona || 'undetected'} · lang: ${lang}`,
        result: reply.slice(0, 140) + (reply.length > 140 ? '…' : ''),
        ms: t1Ms,
      }
      history.current.push({ role: 'assistant', content: reply })

      // ── SIP keyword detector ──────────────────────────────────────────────
      const sipKeywords = /sip|mutual fund|invest|corpus|retire|goal|crore|lakh|₹|rupee|savings plan|wealth|returns|calculator/i
      const goalMatch   = text.match(/(\d+)\s*(crore|lakh|cr|l\b)/i)
      const yearMatch   = text.match(/(\d+)\s*(year|yr)/i)
      if (sipKeywords.test(text) || sipKeywords.test(reply)) {
        const goalAmt = goalMatch
          ? goalMatch[2].toLowerCase().startsWith('c')
            ? Number(goalMatch[1]) * 10000000
            : Number(goalMatch[1]) * 100000
          : null
        const yrs = yearMatch ? Number(yearMatch[1]) : null
        setSipPrefill({ goal: goalAmt, years: yrs })
        agentTrace.push({
          tool: 'sip_trigger_detector', status: 'done', icon: '📊',
          trigger: 'SIP/investment keyword matched in message or reply',
          result: `Goal: ${goalAmt ? '₹' + (goalAmt/100000).toFixed(1) + 'L' : 'not detected'} · Years: ${yrs || 'not detected'}`,
          ms: 0,
        })
      }

      // Push AI message with trace so far
      setMessages(prev => [...prev, { role: 'ai', content: reply, ts: new Date(), isVoice, agentTrace: [...agentTrace] }])

      // ── Tools 2 & 3: profile_extractor + quick_reply_generator ───────────
      const t2Start = Date.now()
      agentTrace.push({ tool: 'profile_extractor',     status: 'running', icon: '🧩', trigger: 'Extracting persona, goals, risk, horizon via LLM' })
      agentTrace.push({ tool: 'quick_reply_generator', status: 'running', icon: '⚡', trigger: 'Generating 3 contextual follow-up suggestions' })

      // Surface running tools immediately
      setMessages(prev => {
        const arr = [...prev]
        const idx = arr.findLastIndex(m => m.role === 'ai')
        if (idx !== -1) arr[idx] = { ...arr[idx], agentTrace: [...agentTrace] }
        return arr
      })

      Promise.all([
        callGroq([
          { role: 'system', content: PROFILE_PROMPT },
          ...history.current,
          { role: 'user', content: 'Extract profile and product recommendations from this conversation.' },
        ], 300),
        generateQuickReplies(history.current, profile?.persona),
      ]).then(([profileRaw, replies]) => {
        const t2Ms = Date.now() - t2Start
        try {
          const cleaned = profileRaw.replace(/^```(?:json)?\s*/m, '').replace(/\s*```$/m, '').trim()
          const parsed = JSON.parse(cleaned)
          let updatedPersona = profile?.persona

          if (parsed.profile_updates) {
            const updates = Object.fromEntries(
              Object.entries(parsed.profile_updates).filter(([, v]) => v && v !== 'null')
            )
            if (Object.keys(updates).length) {
              setProfile(prev => {
                const merged = { ...prev, ...updates }
                updatedPersona = merged.persona
                return merged
              })
            }
            if (updates.persona) updatedPersona = updates.persona

            const extractedFields = Object.entries(parsed.profile_updates)
              .filter(([, v]) => v && v !== 'null')
              .map(([k, v]) => `${k}: ${v}`)
            const pe = agentTrace.findIndex(t => t.tool === 'profile_extractor')
            if (pe !== -1) agentTrace[pe] = {
              tool: 'profile_extractor', status: 'done', icon: '🧩', ms: t2Ms,
              trigger: `LLM JSON extraction · turn ${turnRef.current}`,
              result: extractedFields.length ? extractedFields.join(' · ') : 'No new fields found',
            }
          }

          if (parsed.recommend_product_ids?.length) {
            const ids = new Set(parsed.recommend_product_ids)
            const recs = ET_PRODUCTS.filter(p => ids.has(p.id))
            setRecommendations(recs)
            agentTrace.push({
              tool: 'recommend_products', status: 'done', icon: '🎯',
              trigger: `Profile match · persona: ${updatedPersona || 'unknown'}`,
              result: recs.map(r => r.name).join(', '),
              ms: t2Ms,
            })
          }

          const qr = agentTrace.findIndex(t => t.tool === 'quick_reply_generator')
          if (qr !== -1) agentTrace[qr] = {
            tool: 'quick_reply_generator', status: 'done', icon: '⚡', ms: t2Ms,
            trigger: `Persona: ${updatedPersona || 'default'} · turn ${turnRef.current}`,
            result: replies.join(' | '),
          }

          if (updatedPersona && replies.join() === QUICK_REPLIES_BY_PERSONA.DEFAULT.join()) {
            setQuickReplies(QUICK_REPLIES_BY_PERSONA[updatedPersona] || replies)
          } else {
            setQuickReplies(replies)
          }
        } catch {
          const pe = agentTrace.findIndex(t => t.tool === 'profile_extractor')
          if (pe !== -1) agentTrace[pe] = { ...agentTrace[pe], status: 'error', result: 'JSON parse failed', ms: Date.now() - t2Start }
          setQuickReplies(replies)
        }

        // Final trace flush
        setMessages(prev => {
          const arr = [...prev]
          const idx = arr.findLastIndex(m => m.role === 'ai')
          if (idx !== -1) arr[idx] = { ...arr[idx], agentTrace: [...agentTrace] }
          return arr
        })
      })

    } catch (err) {
      console.error('[Groq error]', err)
      setMessages(prev => [...prev, {
        role: 'ai',
        content: `Sorry, something went wrong. ${err.message}`,
        ts: new Date(),
        agentTrace: [{ tool: 'error', status: 'error', trigger: 'Unhandled exception', result: err.message, icon: '❌' }],
      }])
    } finally {
      setIsTyping(false)
    }
  }

  const canShowSummary = turnRef.current >= 3

  const trackProductClick = async (productName) => {
    setProductClicks(prev => ({ ...prev, [productName]: (prev[productName] || 0) + 1 }))
    try {
      await fetch(`${BACKEND_URL}/admin/conversions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product_name: productName, session_id: SESSION_ID }),
      })
    } catch { /* non-critical */ }
  }

  return (
    <>
      <Header onShowArch={() => setShowArch(true)} onShowAdmin={() => setShowAdmin(true)} lang={lang} languages={LANGUAGES} onLangChange={handleLangChange} onNewChat={handleNewChat} hasMessages={messages.length > 0} />
      <div className="app-layout">
        <ChatInterface
          messages={messages}
          isTyping={isTyping}
          onSend={sendMessage}
          quickReplies={quickReplies}
          lang={lang}
          starters={STARTERS[lang]}
        />
        <div className="right-panel">
          {canShowSummary && (
            <div className="panel-section">
              <button
                className="summary-trigger-btn"
                onClick={fetchSummary}
                disabled={summaryLoading}
              >
                {summaryLoading
                  ? <><span className="btn-spinner" /> Generating...</>
                  : <>✨ View My Investor Summary</>
                }
              </button>
            </div>
          )}
          {/* SIP Calculator button — always visible once chat starts */}
          {messages.length > 0 && (
            <div className="panel-section">
              <button
                onClick={() => setShowSIP(true)}
                style={{
                  width: '100%', padding: '10px 16px',
                  background: 'rgba(245,166,35,0.08)',
                  border: '1px solid rgba(245,166,35,0.3)',
                  borderRadius: 10, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  color: 'var(--et-gold)', fontSize: 13, fontWeight: 700,
                  fontFamily: 'Inter, sans-serif', transition: 'all 0.2s',
                }}
                onMouseOver={e => e.currentTarget.style.background = 'rgba(245,166,35,0.15)'}
                onMouseOut={e => e.currentTarget.style.background = 'rgba(245,166,35,0.08)'}
              >
                📊 SIP Calculator & Goal Planner
              </button>
            </div>
          )}
          <div className="panel-section"><UserProfile profile={profile} /></div>
          <div className="panel-section"><Recommendations recommendations={recommendations} onProductClick={trackProductClick} /></div>
        </div>
      </div>
      {showArch && <ArchitectureModal onClose={() => setShowArch(false)} />}
      {showAdmin && (
        <AdminDashboard
          onClose={() => setShowAdmin(false)}
          messages={messages}
          profile={profile}
          recommendations={recommendations}
          productClicks={productClicks}
          sessionStartTime={sessionStartTime.current}
        />
      )}
      {showSummary && summary && (
        <SummaryCard summary={summary} onClose={() => setShowSummary(false)} />
      )}
      {showSIP && (
        <SIPCalculator
          onClose={() => setShowSIP(false)}
          prefillGoal={sipPrefill.goal}
          prefillYears={sipPrefill.years}
          onStartSIP={(amount) => {
            window.open('https://www.etmoney.com/mutual-funds/sip', '_blank', 'noopener,noreferrer')
          }}
        />
      )}
    </>
  )
}