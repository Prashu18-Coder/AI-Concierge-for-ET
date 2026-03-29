const FLOW_NODES = [
    {
        step: 'Step 1',
        name: '🎙️ Input Layer',
        desc: 'User sends text/voice. Session ID assigned. Message normalized and tokenized.',
        techs: ['React', 'FastAPI', 'WebSocket'],
        cls: 'input',
    },
    {
        step: 'Step 2',
        name: '🧠 User Profiler',
        desc: 'LLM extracts structured profile: age, income, risk, goals, experience. Persona inferred (BEGINNER / TRADER / HNI).',
        techs: ['LLaMA 3.3-70B', 'Groq API', 'Pydantic'],
        cls: 'profile',
    },
    {
        step: 'Step 3',
        name: '💭 Reasoning Engine',
        desc: 'Chain-of-thought reasoning chains identify portfolio gaps, cross-sell opportunities, and financial needs.',
        techs: ['LLaMA 3.3-70B', 'Groq API', 'LangChain'],
        cls: 'reason',
    },
    {
        step: 'Step 4',
        name: '🎯 Recommendation Engine',
        desc: 'Rule-based + LLM augmented mapping to ET products. Ranked by persona fit and priority score.',
        techs: ['Pinecone', 'Vector Search', 'Python'],
        cls: 'recommend',
    },
    {
        step: 'Step 5',
        name: '🚀 Action / Onboarding',
        desc: 'Triggers CTA, sends personalized email, schedules notifications. Upsells ET Prime, financial services.',
        techs: ['FastAPI', 'SMTP', 'Push Notifications'],
        cls: 'action',
    },
]

const COMPONENTS = [
    { name: 'Conversational Engine', desc: 'LLaMA 3.3-70B via Groq API. System prompt encodes ET expert persona, adaptive questioning, multi-intent detection.' },
    { name: 'User Profiler Module', desc: 'Extracts 8 profile fields per message. Infers persona from cumulative context. Updates Pinecone store each turn.' },
    { name: 'Session Memory Store', desc: 'In-session dict for context (demo). Pinecone vector DB for cross-session user memory and similarity retrieval.' },
    { name: 'Recommendation Engine', desc: 'Persona × Goal matrix → ranked ET product list. Priority scores from LLM + rule-based cross-sell triggers.' },
    { name: 'Multi-Channel Engine', desc: 'Chat → email → push notifications. Voice agent extension via Whisper + TTS for phone / IVR channel.' },
    { name: 'Analytics Layer', desc: 'Tracks conversion funnel, session depth, CTR by persona. Feeds back to improve persona rules over time.' },
]

const METRICS = [
    { value: '<3min', label: 'Profiling Time' },
    { value: '5', label: 'ET Products Mapped' },
    { value: '~70ms', label: 'Groq Response P50' },
]

export default function ArchitectureModal({ onClose }) {
    return (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="modal-box">
                <div className="modal-header">
                    <div>
                        <div className="modal-title">⚡ System Architecture</div>
                        <div className="modal-subtitle">ET AI Concierge — Agent Flow & Component Map</div>
                    </div>
                    <button className="modal-close" onClick={onClose}>✕</button>
                </div>

                <div className="modal-body">
                    {/* Agent Flow */}
                    <div className="arch-section-title">Agent Flow Pipeline</div>
                    <div className="arch-flow">
                        {FLOW_NODES.map((node, i) => (
                            <>
                                <div key={node.step} className={`arch-node ${node.cls}`}>
                                    <div className="arch-node-header">
                                        <span className="arch-step">{node.step}</span>
                                        <span className="arch-name">{node.name}</span>
                                    </div>
                                    <div className="arch-desc">{node.desc}</div>
                                    <div className="arch-techs">
                                        {node.techs.map(t => <span key={t} className="tech-pill">{t}</span>)}
                                    </div>
                                </div>
                                {i < FLOW_NODES.length - 1 && (
                                    <div key={`arrow-${i}`} className="arch-arrow">↓</div>
                                )}
                            </>
                        ))}
                    </div>

                    {/* Key Metrics */}
                    <div className="arch-section-title" style={{ marginTop: 28 }}>Key Performance Targets</div>
                    <div className="arch-metrics" style={{ marginBottom: 28 }}>
                        {METRICS.map(m => (
                            <div key={m.label} className="metric-card">
                                <div className="metric-value">{m.value}</div>
                                <div className="metric-label">{m.label}</div>
                            </div>
                        ))}
                    </div>

                    {/* Components */}
                    <div className="arch-section-title">System Components</div>
                    <div className="arch-components">
                        {COMPONENTS.map(c => (
                            <div key={c.name} className="comp-card">
                                <div className="comp-name">{c.name}</div>
                                <div className="comp-desc">{c.desc}</div>
                            </div>
                        ))}
                    </div>

                    {/* Voice & Multi-channel Bonus */}
                    <div className="arch-section-title" style={{ marginTop: 8 }}>🎙️ Voice & Multi-Channel Extension</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <div className="comp-card">
                            <div className="comp-name">Voice Agent</div>
                            <div className="comp-desc">Whisper STT → LLaMA → ElevenLabs TTS. Deploy on phone, IVR, WhatsApp voice. Regional language support possible.</div>
                        </div>
                        <div className="comp-card">
                            <div className="comp-name">Multi-Channel Flow</div>
                            <div className="comp-desc">Chat → Email → Push Notification. Session context carried across channels. Re-engagement at 24h, 72h checkpoints.</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
