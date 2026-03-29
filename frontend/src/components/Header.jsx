export default function Header({ onShowArch, onShowAdmin, lang, languages, onLangChange, onNewChat, hasMessages }) {
    return (
        <header className="header">
            <div className="header-left">
                <div
                    className="header-logo"
                    onClick={hasMessages ? onNewChat : undefined}
                    style={{ cursor: hasMessages ? 'pointer' : 'default' }}
                    title={hasMessages ? 'Back to home' : undefined}
                >
                    <div className="logo-badge">ET</div>
                    <div className="logo-text">
                        <span className="logo-et">Economic Times</span>
                        <span className="logo-sub">AI Concierge</span>
                    </div>
                </div>
                <div className="header-divider" />
                <div>
                    <div className="header-title">Your Personal Financial Guide</div>
                    <div className="header-subtitle">Powered by LLaMA 3.3 · Groq</div>
                </div>
            </div>

            <div className="header-right">
                {hasMessages && (
                    <button className="btn-new-chat" onClick={onNewChat} title="Start a new conversation">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="15 18 9 12 15 6" />
                        </svg>
                        New Chat
                    </button>
                )}

                <div className="lang-switcher">
                    {Object.entries(languages).map(([code, { label, flag }]) => (
                        <button
                            key={code}
                            className={`lang-btn ${lang === code ? 'active' : ''}`}
                            onClick={() => onLangChange(code)}
                            title={label}
                        >
                            <span>{flag}</span>
                            <span className="lang-label">{label}</span>
                        </button>
                    ))}
                </div>

                <div className="status-dot">
                    <span className="dot" />
                    AI Online
                </div>

                <button
                    onClick={onShowAdmin}
                    style={{
                        background: 'rgba(56,189,248,0.1)',
                        border: '1px solid rgba(56,189,248,0.3)',
                        color: '#38bdf8',
                        borderRadius: 8,
                        padding: '6px 14px',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                        fontFamily: 'Inter, sans-serif',
                    }}
                >
                    📊 Admin
                </button>

                <button className="btn-arch" onClick={onShowArch}>
                    ⚡ Architecture
                </button>
            </div>
        </header>
    )
}