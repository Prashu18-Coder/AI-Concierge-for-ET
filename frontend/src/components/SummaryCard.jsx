import { useState } from 'react'

const PERSONA_COLORS = {
    BEGINNER:     { color: '#4ade80', label: '🌱 Beginner Investor' },
    TRADER:       { color: '#f59e0b', label: '📈 Active Trader' },
    HNI:          { color: '#a78bfa', label: '💎 High Net Worth' },
    PROFESSIONAL: { color: '#38bdf8', label: '💼 Working Professional' },
    STUDENT:      { color: '#fb7185', label: '🎓 Student Investor' },
}

function ProfileRow({ label, value }) {
    if (!value || value === 'Not specified') return null
    return (
        <div className="summary-profile-row">
            <span className="summary-profile-label">{label}</span>
            <span className="summary-profile-value">{value}</span>
        </div>
    )
}

// emailState: 'idle' | 'input' | 'sending' | 'sent' | 'error'

export default function SummaryCard({ summary, sessionId, onClose }) {
    const [emailState, setEmailState] = useState('idle')
    const [email, setEmail]           = useState('')
    const [emailError, setEmailError] = useState('')

    if (!summary) return null

    const { narrative, persona, profile, top_products, next_steps } = summary
    const personaMeta = PERSONA_COLORS[persona] || { color: '#f5a623', label: persona }
    const accent      = personaMeta.color

    async function handleSendEmail() {
        const trimmed = email.trim()
        if (!trimmed || !trimmed.includes('@')) {
            setEmailError('Please enter a valid email address.')
            return
        }
        setEmailError('')
        setEmailState('sending')
        try {
            const res = await fetch('http://localhost:8000/notify/email', {
                method:  'POST',
                headers: { 'Content-Type': 'application/json' },
                body:    JSON.stringify({ email: trimmed, session_id: sessionId, summary }),
            })
            if (!res.ok) {
                const err = await res.json().catch(() => ({}))
                throw new Error(err.detail || 'Server error')
            }
            setEmailState('sent')
        } catch (err) {
            setEmailError(err.message || 'Failed to send. Please try again.')
            setEmailState('error')
        }
    }

    function handleKeyDown(e) {
        if (e.key === 'Enter') handleSendEmail()
        if (e.key === 'Escape') { setEmailState('idle'); setEmailError('') }
    }

    const EmailBlock = () => {
        if (emailState === 'sent') return (
            <div className="email-success-block">
                <div className="email-success-icon">✉️</div>
                <div>
                    <div className="email-success-title">Plan sent!</div>
                    <div className="email-success-sub">Check your inbox for your personalised action plan.</div>
                </div>
            </div>
        )

        if (emailState === 'input' || emailState === 'sending' || emailState === 'error') return (
            <div className="email-input-block">
                <div className="email-input-label">Enter your email address</div>
                <div className="email-input-row">
                    <input
                        type="email"
                        className="email-input-field"
                        placeholder="you@example.com"
                        value={email}
                        onChange={e => { setEmail(e.target.value); setEmailError('') }}
                        onKeyDown={handleKeyDown}
                        disabled={emailState === 'sending'}
                        autoFocus
                    />
                    <button
                        className="email-send-btn"
                        style={{ background: accent, color: '#0a1628' }}
                        onClick={handleSendEmail}
                        disabled={emailState === 'sending'}
                    >
                        {emailState === 'sending'
                            ? <span className="email-spinner" />
                            : '→'}
                    </button>
                </div>
                {emailError && <div className="email-error-msg">{emailError}</div>}
                <button
                    className="email-cancel-link"
                    onClick={() => { setEmailState('idle'); setEmailError(''); setEmail('') }}
                >Cancel</button>
            </div>
        )

        return (
            <button
                className="send-plan-btn"
                style={{ '--accent': accent }}
                onClick={() => setEmailState('input')}
            >
                <span className="send-plan-icon">✉️</span>
                Send me this plan
            </button>
        )
    }

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="summary-modal" onClick={e => e.stopPropagation()}>

                <div className="summary-header">
                    <div className="summary-header-left">
                        <div className="summary-persona-badge" style={{
                            background: accent + '22',
                            border: `1px solid ${accent}55`,
                            color: accent,
                        }}>
                            {personaMeta.label}
                        </div>
                        <div className="summary-title">Your Investor Profile</div>
                        <div className="summary-subtitle">Personalised by ET AI Concierge</div>
                    </div>
                    <button className="modal-close" onClick={onClose}>✕</button>
                </div>

                <div className="summary-body">

                    <div className="summary-narrative">
                        <div className="summary-quote-mark">"</div>
                        <p>{narrative}</p>
                    </div>

                    <div className="summary-section">
                        <div className="summary-section-title">Profile Snapshot</div>
                        <div className="summary-profile-grid">
                            <ProfileRow label="Goal"       value={profile?.goal} />
                            <ProfileRow label="Risk"       value={profile?.risk} />
                            <ProfileRow label="Experience" value={profile?.experience} />
                            <ProfileRow label="Horizon"    value={profile?.horizon} />
                            <ProfileRow label="Age Group"  value={profile?.age_group} />
                            <ProfileRow label="Income"     value={profile?.income} />
                        </div>
                    </div>

                    {top_products?.length > 0 && (
                        <div className="summary-section">
                            <div className="summary-section-title">Top Picks For You</div>
                            <div className="summary-products">
                                {top_products.map((p, i) => (
                                    <div key={i} className="summary-product-chip"
                                        onClick={() => p.url && window.open(p.url, '_blank', 'noopener,noreferrer')}
                                        style={{ cursor: 'pointer' }}>
                                        <span className="summary-product-icon">{p.icon}</span>
                                        <div>
                                            <div className="summary-product-name">{p.name}</div>
                                            <div className="summary-product-cta">{p.cta}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {next_steps?.length > 0 && (
                        <div className="summary-section">
                            <div className="summary-section-title">Your Next Steps</div>
                            <div className="summary-steps">
                                {next_steps.map((step, i) => (
                                    <div key={i} className="summary-step">
                                        <div className="summary-step-num">{i + 1}</div>
                                        <span>{step}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="summary-section summary-email-section">
                        <EmailBlock />
                    </div>

                </div>

                <div className="summary-footer">
                    <span className="summary-footer-text">Generated by ET AI Concierge · Economic Times</span>
                    <button className="summary-close-btn" onClick={onClose}>Close</button>
                </div>

            </div>
        </div>
    )
}