import { useState, useRef, useEffect, useCallback } from 'react'

function formatTime(date) {
    return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
}

function TypingBubble() {
    return (
        <div className="typing-row">
            <div className="msg-avatar ai">ET</div>
            <div className="typing-bubble">
                <span className="typing-dot" />
                <span className="typing-dot" />
                <span className="typing-dot" />
            </div>
        </div>
    )
}

// ── Tool status pill ────────────────────────────────────────────────────────
function ToolPill({ tool, status, icon }) {
    const colors = { done: '#4ade80', running: '#f5a623', error: '#ef4444' }
    const c = colors[status] || '#8fa7c5'
    return (
        <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 4,
            background: `${c}18`, border: `1px solid ${c}44`,
            borderRadius: 20, padding: '2px 8px',
            fontSize: 10, color: c, fontWeight: 600, whiteSpace: 'nowrap',
        }}>
            <span>{icon}</span>
            <span style={{ textTransform: 'uppercase', letterSpacing: '0.4px' }}>{tool.replace(/_/g, ' ')}</span>
            {status === 'running' && (
                <span style={{ display: 'inline-block', width: 5, height: 5, borderRadius: '50%', background: c, animation: 'tracePulse 0.9s ease-in-out infinite' }} />
            )}
            {status === 'done' && <span style={{ fontSize: 8 }}>✓</span>}
            {status === 'error' && <span style={{ fontSize: 8 }}>✗</span>}
        </span>
    )
}

// ── Thought Trace Panel ──────────────────────────────────────────────────────
function ThoughtTrace({ trace }) {
    const [open, setOpen] = useState(false)
    if (!trace || trace.length === 0) return null

    const allDone = trace.every(t => t.status !== 'running')
    const hasError = trace.some(t => t.status === 'error')
    const runningCount = trace.filter(t => t.status === 'running').length

    return (
        <div style={{ marginTop: 6, marginLeft: 42 }}>
            {/* Toggle bar */}
            <button
                onClick={() => setOpen(p => !p)}
                style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    background: 'transparent', border: 'none', cursor: 'pointer',
                    padding: '3px 0', width: '100%',
                }}
            >
                <div style={{
                    display: 'flex', alignItems: 'center', gap: 5,
                    background: hasError ? 'rgba(239,68,68,0.08)' : 'rgba(245,166,35,0.07)',
                    border: `1px solid ${hasError ? 'rgba(239,68,68,0.2)' : 'rgba(245,166,35,0.18)'}`,
                    borderRadius: 20, padding: '3px 10px 3px 8px',
                }}>
                    <span style={{ fontSize: 9 }}>
                        {runningCount > 0 ? '⚙️' : hasError ? '⚠️' : '🤖'}
                    </span>
                    <span style={{ fontSize: 10, color: hasError ? '#ef4444' : 'var(--et-gold)', fontWeight: 700, letterSpacing: '0.3px' }}>
                        {runningCount > 0
                            ? `Agent thinking… (${runningCount} tool${runningCount > 1 ? 's' : ''} running)`
                            : `Agent used ${trace.length} tool${trace.length > 1 ? 's' : ''}`}
                    </span>
                    <span style={{ fontSize: 8, color: 'var(--et-text-muted)', marginLeft: 2 }}>
                        {open ? '▲ hide' : '▼ show'}
                    </span>
                </div>
                {/* Mini pill row — always visible */}
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {trace.map((t, i) => <ToolPill key={i} {...t} />)}
                </div>
            </button>

            {/* Expanded detail */}
            {open && (
                <div style={{
                    marginTop: 6,
                    background: 'rgba(7,17,31,0.95)',
                    border: '1px solid rgba(245,166,35,0.15)',
                    borderRadius: 10, overflow: 'hidden',
                    fontSize: 11,
                }}>
                    {/* Header */}
                    <div style={{
                        background: 'rgba(245,166,35,0.06)',
                        borderBottom: '1px solid rgba(245,166,35,0.1)',
                        padding: '6px 12px',
                        display: 'flex', alignItems: 'center', gap: 8,
                    }}>
                        <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--et-gold)', textTransform: 'uppercase', letterSpacing: '0.6px' }}>
                            🤖 Agent Thought Trace
                        </span>
                        <span style={{ fontSize: 9, color: 'var(--et-text-muted)' }}>— how the agent reasoned this turn</span>
                    </div>

                    {trace.map((t, i) => (
                        <div key={i} style={{
                            borderBottom: i < trace.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                            padding: '8px 12px',
                            display: 'flex', gap: 10, alignItems: 'flex-start',
                        }}>
                            {/* Step number + icon */}
                            <div style={{
                                width: 22, height: 22, borderRadius: 6, flexShrink: 0,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                background: t.status === 'done' ? 'rgba(74,222,128,0.12)'
                                    : t.status === 'running' ? 'rgba(245,166,35,0.12)'
                                    : 'rgba(239,68,68,0.12)',
                                fontSize: 12,
                            }}>{t.icon || '🔧'}</div>

                            <div style={{ flex: 1, minWidth: 0 }}>
                                {/* Tool name + timing */}
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                                    <span style={{
                                        fontWeight: 700, color: '#e8edf5',
                                        textTransform: 'uppercase', fontSize: 10, letterSpacing: '0.5px',
                                    }}>{t.tool.replace(/_/g, '_')}</span>
                                    <ToolPill tool={t.status} status={t.status} icon={
                                        t.status === 'done' ? '✓' : t.status === 'running' ? '…' : '✗'
                                    } />
                                    {t.ms > 0 && (
                                        <span style={{ fontSize: 9, color: 'var(--et-text-muted)' }}>{t.ms}ms</span>
                                    )}
                                </div>
                                {/* Trigger */}
                                <div style={{ fontSize: 10, color: 'var(--et-text-muted)', marginBottom: t.result ? 4 : 0 }}>
                                    <span style={{ color: '#556b8a', fontWeight: 600 }}>Trigger: </span>
                                    <span>{t.trigger}</span>
                                </div>
                                {/* Result */}
                                {t.result && (
                                    <div style={{
                                        background: 'rgba(255,255,255,0.03)', borderLeft: '2px solid rgba(245,166,35,0.3)',
                                        borderRadius: '0 4px 4px 0', padding: '4px 8px', marginTop: 3,
                                        fontSize: 10, color: '#8fa7c5', wordBreak: 'break-word', lineHeight: 1.5,
                                    }}>
                                        <span style={{ color: '#556b8a', fontWeight: 600 }}>Output: </span>
                                        {t.result}
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}

function MessageBubble({ msg }) {
    const isAI = msg.role === 'ai'
    return (
        <div className={`message-row ${isAI ? 'ai' : 'user'}`} style={{ flexDirection: isAI ? 'column' : undefined }}>
            <div style={{ display: 'flex', gap: 10, flexDirection: isAI ? 'row' : 'row-reverse' }}>
                <div className={`msg-avatar ${isAI ? 'ai' : 'user'}`} style={{ flexShrink: 0, alignSelf: 'flex-start', marginTop: 2 }}>
                    {isAI ? 'ET' : '👤'}
                </div>
                <div className={`message-bubble ${isAI ? 'ai' : 'user'}`}>
                    {msg.isVoice && (
                        <span style={{
                            fontSize: 10, color: 'var(--et-gold)', display: 'block',
                            marginBottom: 4, fontWeight: 600, letterSpacing: '0.8px', textTransform: 'uppercase',
                        }}>
                            {isAI ? '🔊 Voice reply' : '🎙 Voice input'}
                        </span>
                    )}
                    <p style={{ margin: 0, fontSize: 14, lineHeight: 1.7 }}>{msg.content}</p>
                    <div className="msg-time">{formatTime(msg.ts)}</div>
                </div>
            </div>
            {isAI && <ThoughtTrace trace={msg.agentTrace} />}
        </div>
    )
}

function VoicePulse({ state }) {
    if (state === 'idle') return null
    const colors = {
        listening:  '#f5a623',
        processing: '#38bdf8',
        speaking:   '#4ade80',
    }
    const labels = {
        listening:  'Listening…',
        processing: 'Thinking…',
        speaking:   'Speaking…',
    }
    const c = colors[state] || colors.listening
    return (
        <div style={{
            position: 'absolute',
            bottom: '100%',
            left: '50%',
            transform: 'translateX(-50%)',
            marginBottom: 12,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 8,
            pointerEvents: 'none',
            zIndex: 10,
        }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 3, height: 28 }}>
                {[0.4,0.7,1,0.85,0.6,1,0.75,0.5,0.9,0.65,1,0.8].map((h, i) => (
                    <div key={i} style={{
                        width: 3,
                        height: `${h * 100}%`,
                        borderRadius: 2,
                        background: c,
                        opacity: state === 'processing' ? 0.5 : 1,
                        animation: state !== 'processing'
                            ? `voiceBar ${0.6 + (i % 3) * 0.15}s ease-in-out infinite alternate`
                            : 'none',
                        animationDelay: `${i * 0.05}s`,
                    }} />
                ))}
            </div>
            <div style={{
                fontSize: 11, fontWeight: 600, letterSpacing: '0.8px',
                textTransform: 'uppercase', color: c,
                background: 'rgba(10,22,40,0.95)',
                padding: '3px 10px', borderRadius: 20,
                border: `1px solid ${c}40`,
            }}>{labels[state]}</div>
        </div>
    )
}

function TranscriptPreview({ text }) {
    if (!text) return null
    return (
        <div style={{
            background: 'rgba(245,166,35,0.08)',
            border: '1px solid rgba(245,166,35,0.25)',
            borderRadius: 12, padding: '8px 14px',
            fontSize: 13, color: 'var(--et-text-primary)',
            marginBottom: 8, fontStyle: 'italic',
            display: 'flex', alignItems: 'center', gap: 8,
        }}>
            <span style={{ color: 'var(--et-gold)', fontSize: 10, fontStyle: 'normal', fontWeight: 700 }}>LIVE</span>
            {text}
            <span style={{
                display: 'inline-block', width: 6, height: 6,
                borderRadius: '50%', background: 'var(--et-gold)',
                animation: 'blink 1s ease-in-out infinite', flexShrink: 0,
            }} />
        </div>
    )
}

const PLACEHOLDERS = {
    en: 'Ask about investing, markets, wealth planning…',
    hi: 'निवेश, बाज़ार, या वित्तीय लक्ष्यों के बारे में पूछें…',
    te: 'పెట్టుబడులు, మార్కెట్లు లేదా ఆర్థిక లక్ష్యాల గురించి అడగండి…',
}

const WELCOME_TITLES = { en: 'ET AI Concierge', hi: 'ET AI कंसीयर्ज', te: 'ET AI కంసీర్జ్' }
const WELCOME_DESCS  = {
    en: "Your intelligent financial guide. I'll understand your goals in minutes and map you to the perfect ET products.",
    hi: "आपका स्मार्ट वित्तीय गाइड। मैं कुछ ही मिनटों में आपके लक्ष्य समझकर सही ET प्रोडक्ट्स सुझाऊंगा।",
    te: "మీ తెలివైన ఆర్థిక మార్గదర్శి. నేను కొన్ని నిమిషాల్లో మీ లక్ష్యాలను అర్థం చేసుకుని సరైన ET ఉత్పత్తులను సూచిస్తాను.",
}
const STARTER_LABELS = {
    en: 'Quick Start — Choose your profile',
    hi: 'त्वरित शुरुआत — अपनी प्रोफ़ाइल चुनें',
    te: 'త్వరిత ప్రారంభం — మీ ప్రొఫైల్ ఎంచుకోండి',
}
const SPEECH_LANG = { en: 'en-IN', hi: 'hi-IN', te: 'te-IN' }

function pickVoice(lang, voices) {
    const target = SPEECH_LANG[lang] || 'en-IN'
    return (
        voices.find(v => v.lang === target) ||
        voices.find(v => v.lang.startsWith(target.split('-')[0])) ||
        voices.find(v => v.lang.startsWith('en')) ||
        voices[0] || null
    )
}

export default function ChatInterface({ messages, isTyping, onSend, quickReplies, lang, starters }) {
    const [input, setInput]                     = useState('')
    const [voiceState, setVoiceState]           = useState('idle')
    const [liveTranscript, setLiveTranscript]   = useState('')
    const [voiceError, setVoiceError]           = useState('')
    const [isSpeakerOn, setIsSpeakerOn]         = useState(true)
    const [speechSupported, setSpeechSupported] = useState(false)

    const endRef             = useRef(null)
    const inputRef           = useRef(null)
    const recognitionRef     = useRef(null)
    const synthRef           = useRef(window.speechSynthesis)
    const voicesRef          = useRef([])
    const liveTranscriptRef  = useRef('')

    useEffect(() => {
        liveTranscriptRef.current = liveTranscript
    }, [liveTranscript])

    useEffect(() => {
        const has = 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window
        setSpeechSupported(has)
        const load = () => { voicesRef.current = synthRef.current?.getVoices() || [] }
        load()
        synthRef.current?.addEventListener('voiceschanged', load)
        return () => synthRef.current?.removeEventListener('voiceschanged', load)
    }, [])

    useEffect(() => {
        endRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages, isTyping])

    useEffect(() => {
        setInput('')
        stopListening()
        stopSpeaking()
    }, [lang])

    // Auto-TTS for voice messages
    useEffect(() => {
        if (!isSpeakerOn) return
        const lastMsg = messages[messages.length - 1]
        if (lastMsg?.role === 'ai' && lastMsg?.isVoice) speakText(lastMsg.content)
    }, [messages])

    const handleSend = () => {
        if (!input.trim() || isTyping) return
        onSend(input.trim(), false)
        setInput('')
    }

    const handleKey = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() }
    }

    const speakText = useCallback((text) => {
        if (!synthRef.current) return
        synthRef.current.cancel()
        const utt  = new SpeechSynthesisUtterance(text)
        utt.lang   = SPEECH_LANG[lang] || 'en-IN'
        utt.rate   = 1.05
        utt.pitch  = 1
        const voice = pickVoice(lang, voicesRef.current)
        if (voice) utt.voice = voice
        utt.onstart = () => setVoiceState('speaking')
        utt.onend   = () => setVoiceState('idle')
        utt.onerror = () => setVoiceState('idle')
        synthRef.current.speak(utt)
    }, [lang])

    const stopSpeaking = useCallback(() => {
        synthRef.current?.cancel()
        setVoiceState('idle')
    }, [])

    const stopListening = useCallback(() => {
        recognitionRef.current?.stop()
        recognitionRef.current = null
        setVoiceState('idle')
        setLiveTranscript('')
    }, [])

    const startListening = useCallback(() => {
        if (!speechSupported) {
            setVoiceError('Voice not supported. Try Chrome or Edge.')
            return
        }
        stopSpeaking()
        setVoiceError('')
        setLiveTranscript('')

        const SR  = window.SpeechRecognition || window.webkitSpeechRecognition
        const rec = new SR()
        recognitionRef.current = rec
        rec.lang            = SPEECH_LANG[lang] || 'en-IN'
        rec.interimResults  = true
        rec.maxAlternatives = 1
        rec.continuous      = false

        rec.onstart   = () => setVoiceState('listening')
        rec.onresult  = (e) => {
            let interim = '', final = ''
            for (let i = e.resultIndex; i < e.results.length; i++) {
                const t = e.results[i][0].transcript
                if (e.results[i].isFinal) final += t
                else interim += t
            }
            setLiveTranscript(final || interim)
        }
        rec.onspeechend = () => rec.stop()
        rec.onend = () => {
            const transcript = liveTranscriptRef.current.trim()
            setLiveTranscript('')
            recognitionRef.current = null
            if (transcript) {
                setVoiceState('processing')
                onSend(transcript, true)
                setTimeout(() => setVoiceState('idle'), 300)
            } else {
                setVoiceState('idle')
            }
        }
        rec.onerror = (e) => {
            setVoiceState('idle')
            setLiveTranscript('')
            if (e.error === 'not-allowed') setVoiceError('Mic denied — allow microphone access.')
            else if (e.error === 'no-speech') {
                setVoiceError('No speech detected. Try again.')
                setTimeout(() => setVoiceError(''), 3000)
            }
        }
        rec.start()
    }, [speechSupported, lang, onSend, stopSpeaking])

    const handleVoiceBtn = () => {
        if (voiceState === 'listening') stopListening()
        else if (voiceState === 'speaking') stopSpeaking()
        else if (!isTyping) startListening()
    }

    const micStyle = {
        idle:       { background: 'var(--et-glass)', border: '1px solid var(--et-glass-border)', color: 'var(--et-text-secondary)' },
        listening:  { background: 'rgba(245,166,35,0.15)', border: '1px solid var(--et-gold)', color: 'var(--et-gold)', animation: 'micPulse 1.2s ease-in-out infinite' },
        processing: { background: 'rgba(56,189,248,0.12)', border: '1px solid #38bdf8', color: '#38bdf8' },
        speaking:   { background: 'rgba(74,222,128,0.12)', border: '1px solid #4ade80', color: '#4ade80' },
    }[voiceState] || {}

    const isEmpty = messages.length === 0

    return (
        <>
            <style>{`
                @keyframes voiceBar { from{transform:scaleY(0.3)} to{transform:scaleY(1)} }
                @keyframes micPulse { 0%,100%{box-shadow:0 0 0 0 rgba(245,166,35,0.4)} 50%{box-shadow:0 0 0 8px rgba(245,166,35,0)} }
                @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0} }
                @keyframes tracePulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.3;transform:scale(0.7)} }
            `}</style>

            <div className="chat-container">
                <div className="chat-messages">
                    {isEmpty ? (
                        <div className="welcome-state">
                            <div className="welcome-icon">🤖</div>
                            <div>
                                <div className="welcome-title">{WELCOME_TITLES[lang]}</div>
                                <p className="welcome-desc">{WELCOME_DESCS[lang]}</p>
                            </div>
                            {speechSupported && (
                                <div style={{
                                    display:'flex',alignItems:'center',gap:8,
                                    background:'rgba(245,166,35,0.08)',
                                    border:'1px solid rgba(245,166,35,0.2)',
                                    borderRadius:10,padding:'8px 14px',
                                    fontSize:12,color:'var(--et-text-secondary)',
                                }}>
                                    <span style={{fontSize:16}}>🎙</span>
                                    <span>Tap the mic to speak in <strong style={{color:'var(--et-gold)'}}>English, Hindi or Telugu</strong></span>
                                </div>
                            )}
                            <div className="starter-chips">
                                <div className="starter-label">{STARTER_LABELS[lang]}</div>
                                {starters.map((s, i) => (
                                    <button key={i} className="starter-chip" onClick={() => onSend(s.text, false)}>
                                        <span className="chip-emoji">{s.emoji}</span>
                                        {s.text}
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <>
                            {messages.map((msg, i) => <MessageBubble key={i} msg={msg} />)}
                            {isTyping && <TypingBubble />}
                            {!isTyping && quickReplies.length > 0 && (
                                <div className="quick-replies">
                                    {quickReplies.map((qr, i) => (
                                        <button key={i} className="quick-chip" onClick={() => onSend(qr, false)}>{qr}</button>
                                    ))}
                                </div>
                            )}
                        </>
                    )}
                    <div ref={endRef} />
                </div>

                <div className="chat-input-area">
                    <TranscriptPreview text={liveTranscript} />
                    {voiceError && (
                        <div style={{
                            fontSize:12,color:'#fb7185',marginBottom:8,
                            padding:'6px 12px',background:'rgba(251,113,133,0.08)',
                            border:'1px solid rgba(251,113,133,0.2)',borderRadius:8,
                        }}>{voiceError}</div>
                    )}

                    <div className="input-wrapper" style={{ position: 'relative' }}>
                        <VoicePulse state={voiceState} />

                        <textarea
                            ref={inputRef}
                            className="chat-input"
                            placeholder={
                                voiceState === 'listening'  ? '🎙 Listening…' :
                                voiceState === 'processing' ? '⏳ Processing…' :
                                voiceState === 'speaking'   ? '🔊 Speaking…' :
                                PLACEHOLDERS[lang]
                            }
                            value={input}
                            onChange={e => setInput(e.target.value)}
                            onKeyDown={handleKey}
                            rows={1}
                            disabled={voiceState === 'listening' || voiceState === 'processing'}
                            style={{ opacity: (voiceState === 'listening' || voiceState === 'processing') ? 0.5 : 1 }}
                        />

                        {/* Speaker toggle */}
                        <button
                            onClick={() => { setIsSpeakerOn(p => !p); if (isSpeakerOn) stopSpeaking() }}
                            title={isSpeakerOn ? 'Mute voice replies' : 'Unmute voice replies'}
                            style={{
                                width:32,height:32,borderRadius:'50%',
                                border:'1px solid var(--et-glass-border)',
                                background: isSpeakerOn ? 'rgba(245,166,35,0.1)' : 'var(--et-glass)',
                                color: isSpeakerOn ? 'var(--et-gold)' : 'var(--et-text-muted)',
                                cursor:'pointer',display:'flex',alignItems:'center',
                                justifyContent:'center',fontSize:14,flexShrink:0,transition:'all 0.2s',
                            }}
                        >
                            {isSpeakerOn ? '🔊' : '🔇'}
                        </button>

                        {/* Mic button */}
                        {speechSupported && (
                            <button
                                className="voice-btn"
                                onClick={handleVoiceBtn}
                                disabled={isTyping && voiceState === 'idle'}
                                title={voiceState === 'listening' ? 'Stop' : voiceState === 'speaking' ? 'Stop speaking' : 'Speak'}
                                style={{
                                    ...micStyle,
                                    width:36,height:36,borderRadius:'50%',
                                    cursor:'pointer',display:'flex',alignItems:'center',
                                    justifyContent:'center',fontSize:16,flexShrink:0,transition:'all 0.2s',
                                }}
                            >
                                {voiceState === 'listening' ? '⏹' : voiceState === 'speaking' ? '⏸' : voiceState === 'processing' ? '⏳' : '🎙'}
                            </button>
                        )}

                        {/* Send */}
                        <button
                            className="send-btn"
                            onClick={handleSend}
                            disabled={!input.trim() || isTyping || voiceState === 'listening'}
                        >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="22" y1="2" x2="11" y2="13"/>
                                <polygon points="22 2 15 22 11 13 2 9 22 2"/>
                            </svg>
                        </button>
                    </div>

                    <div className="input-hint" style={{ display:'flex',justifyContent:'space-between',alignItems:'center' }}>
                        <span>Press Enter to send · Shift+Enter for new line</span>
                        {speechSupported && (
                            <span style={{ color: voiceState !== 'idle' ? 'var(--et-gold)' : 'var(--et-text-muted)', fontSize: 11 }}>
                                {voiceState === 'idle'       ? '🎙 Click mic to speak' :
                                 voiceState === 'listening'  ? '🔴 Recording — click ⏹ to stop' :
                                 voiceState === 'processing' ? '⏳ Processing…' :
                                 '🔊 AI speaking — click ⏸ to stop'}
                            </span>
                        )}
                    </div>
                </div>
            </div>
        </>
    )
}