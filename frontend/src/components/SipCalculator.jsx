import { useState, useMemo } from 'react'

/* ── SIP math ─────────────────────────────────────────────────────────────── */
function calcSIP(monthly, ratePercent, years) {
    const n = years * 12
    const r = ratePercent / 100 / 12
    if (r === 0) return { corpus: monthly * n, invested: monthly * n, gain: 0 }
    const corpus   = monthly * ((Math.pow(1 + r, n) - 1) / r) * (1 + r)
    const invested = monthly * n
    return {
        corpus:   Math.round(corpus),
        invested: Math.round(invested),
        gain:     Math.round(corpus - invested),
    }
}

function calcLumpsum(amount, ratePercent, years) {
    const corpus = amount * Math.pow(1 + ratePercent / 100, years)
    return { corpus: Math.round(corpus), invested: amount, gain: Math.round(corpus - amount) }
}

function calcGoal(goalAmount, ratePercent, years) {
    const n = years * 12
    const r = ratePercent / 100 / 12
    if (r === 0) return Math.round(goalAmount / n)
    const monthly = goalAmount / (((Math.pow(1 + r, n) - 1) / r) * (1 + r))
    return Math.round(monthly)
}

/* ── Format helpers ──────────────────────────────────────────────────────── */
function fmt(n) {
    if (n >= 10000000) return `₹${(n / 10000000).toFixed(2)} Cr`
    if (n >= 100000)   return `₹${(n / 100000).toFixed(2)} L`
    if (n >= 1000)     return `₹${(n / 1000).toFixed(1)}K`
    return `₹${n}`
}

/* ── Donut chart (pure SVG) ──────────────────────────────────────────────── */
function Donut({ invested, gain }) {
    const total = invested + gain
    if (total === 0) return null
    const r   = 54
    const cx  = 70
    const cy  = 70
    const circ = 2 * Math.PI * r
    const investedArc = (invested / total) * circ
    const gainArc     = (gain / total) * circ

    return (
        <svg width="140" height="140" viewBox="0 0 140 140">
            {/* gain arc */}
            <circle
                cx={cx} cy={cy} r={r}
                fill="none" stroke="#f5a623" strokeWidth="16"
                strokeDasharray={`${gainArc} ${circ}`}
                strokeDashoffset={0}
                strokeLinecap="round"
                transform={`rotate(-90 ${cx} ${cy})`}
                style={{ transition: 'stroke-dasharray 0.6s ease' }}
            />
            {/* invested arc */}
            <circle
                cx={cx} cy={cy} r={r}
                fill="none" stroke="#1a3a5c" strokeWidth="16"
                strokeDasharray={`${investedArc} ${circ}`}
                strokeDashoffset={-gainArc}
                strokeLinecap="round"
                transform={`rotate(-90 ${cx} ${cy})`}
                style={{ transition: 'stroke-dasharray 0.6s ease' }}
            />
            <text x={cx} y={cy - 6} textAnchor="middle" fill="#f5a623" fontSize="11" fontWeight="700" fontFamily="Inter,sans-serif">RETURNS</text>
            <text x={cx} y={cy + 10} textAnchor="middle" fill="#f5a623" fontSize="13" fontWeight="800" fontFamily="Inter,sans-serif">
                {total > 0 ? `${Math.round((gain / total) * 100)}%` : '0%'}
            </text>
        </svg>
    )
}

/* ── Year-by-year growth bar chart ──────────────────────────────────────── */
function GrowthBars({ monthly, rate, years, mode }) {
    const points = []
    for (let y = 1; y <= Math.min(years, 30); y++) {
        const r = mode === 'sip'
            ? calcSIP(monthly, rate, y)
            : calcLumpsum(monthly, rate, y)
        points.push({ y, corpus: r.corpus, invested: r.invested })
    }
    const maxVal = Math.max(...points.map(p => p.corpus), 1)
    const barW   = Math.max(4, Math.floor(280 / points.length) - 2)

    return (
        <div style={{ marginTop: 16 }}>
            <div style={{ fontSize: 10, color: 'var(--et-text-muted)', letterSpacing: '1px', textTransform: 'uppercase', marginBottom: 8 }}>
                Year-by-year growth
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 60, padding: '0 2px' }}>
                {points.map(p => {
                    const totalH  = Math.round((p.corpus   / maxVal) * 60)
                    const investH = Math.round((p.invested / maxVal) * 60)
                    return (
                        <div key={p.y} title={`Year ${p.y}: ${fmt(p.corpus)}`}
                            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0, flex: 1, cursor: 'default' }}>
                            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: 60 }}>
                                <div style={{ width: '100%', height: totalH - investH, background: '#f5a623', borderRadius: '2px 2px 0 0', transition: 'height 0.4s ease', minHeight: totalH > investH ? 2 : 0 }} />
                                <div style={{ width: '100%', height: investH, background: '#1a3a5c', transition: 'height 0.4s ease' }} />
                            </div>
                        </div>
                    )
                })}
            </div>
            <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, color: 'var(--et-text-muted)' }}>
                    <span style={{ width: 10, height: 10, background: '#1a3a5c', border: '1px solid #2a5a8c', borderRadius: 2, display: 'inline-block' }} />
                    Invested
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, color: 'var(--et-text-muted)' }}>
                    <span style={{ width: 10, height: 10, background: '#f5a623', borderRadius: 2, display: 'inline-block' }} />
                    Returns
                </div>
            </div>
        </div>
    )
}

/* ── Slider row ───────────────────────────────────────────────────────────── */
function SliderRow({ label, value, min, max, step, onChange, display, sublabel }) {
    return (
        <div style={{ marginBottom: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                <span style={{ fontSize: 12, color: 'var(--et-text-secondary)', fontWeight: 500 }}>{label}</span>
                <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--et-gold)' }}>{display}</span>
                    {sublabel && <span style={{ fontSize: 10, color: 'var(--et-text-muted)', display: 'block' }}>{sublabel}</span>}
                </div>
            </div>
            <input
                type="range" min={min} max={max} step={step} value={value}
                onChange={e => onChange(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--et-gold)', cursor: 'pointer' }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--et-text-muted)', marginTop: 2 }}>
                <span>{min}</span><span>{max}</span>
            </div>
        </div>
    )
}

/* ── Main component ───────────────────────────────────────────────────────── */
export default function SIPCalculator({ onClose, prefillGoal, prefillYears, onStartSIP }) {
    const [mode,    setMode]    = useState('sip')      // 'sip' | 'lumpsum' | 'goal'
    const [monthly, setMonthly] = useState(5000)
    const [lumpsum, setLumpsum] = useState(100000)
    const [rate,    setRate]    = useState(12)
    const [years,   setYears]   = useState(prefillYears || 10)
    const [goal,    setGoal]    = useState(prefillGoal  || 1000000)

    const result = useMemo(() => {
        if (mode === 'sip')     return calcSIP(monthly, rate, years)
        if (mode === 'lumpsum') return calcLumpsum(lumpsum, rate, years)
        if (mode === 'goal')    return { corpus: goal, invested: calcGoal(goal, rate, years) * years * 12, gain: 0, monthly: calcGoal(goal, rate, years) }
    }, [mode, monthly, lumpsum, rate, years, goal])

    const tabs = [
        { id: 'sip',     label: '📅 SIP' },
        { id: 'lumpsum', label: '💰 Lumpsum' },
        { id: 'goal',    label: '🎯 Goal Planner' },
    ]

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div
                onClick={e => e.stopPropagation()}
                style={{
                    background: 'var(--et-navy-mid)',
                    border: '1px solid var(--et-glass-border)',
                    borderRadius: 'var(--radius-xl)',
                    width: '100%',
                    maxWidth: 560,
                    maxHeight: '90vh',
                    overflowY: 'auto',
                    boxShadow: '0 24px 80px rgba(0,0,0,0.6)',
                    animation: 'modal-in 0.3s ease',
                }}
            >
                {/* Header */}
                <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '20px 24px', borderBottom: '1px solid var(--et-glass-border)',
                    position: 'sticky', top: 0, background: 'var(--et-navy-mid)', zIndex: 10,
                }}>
                    <div>
                        <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--et-white)' }}>SIP Calculator & Goal Planner</div>
                        <div style={{ fontSize: 11, color: 'var(--et-text-muted)', marginTop: 2 }}>Plan your investments · Powered by ET Money</div>
                    </div>
                    <button className="modal-close" onClick={onClose}>✕</button>
                </div>

                {/* Tabs */}
                <div style={{ display: 'flex', gap: 0, padding: '16px 24px 0', borderBottom: '1px solid var(--et-glass-border)' }}>
                    {tabs.map(t => (
                        <button key={t.id} onClick={() => setMode(t.id)} style={{
                            flex: 1, padding: '8px 0', fontSize: 12, fontWeight: 600,
                            background: 'none', border: 'none', cursor: 'pointer',
                            color: mode === t.id ? 'var(--et-gold)' : 'var(--et-text-muted)',
                            borderBottom: mode === t.id ? '2px solid var(--et-gold)' : '2px solid transparent',
                            transition: 'all 0.2s', fontFamily: 'Inter, sans-serif',
                        }}>{t.label}</button>
                    ))}
                </div>

                <div style={{ padding: '24px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
                        {/* Left: sliders */}
                        <div>
                            {mode === 'sip' && (
                                <SliderRow
                                    label="Monthly SIP Amount"
                                    value={monthly} min={500} max={100000} step={500}
                                    onChange={setMonthly}
                                    display={fmt(monthly)}
                                    sublabel="per month"
                                />
                            )}
                            {mode === 'lumpsum' && (
                                <SliderRow
                                    label="Investment Amount"
                                    value={lumpsum} min={10000} max={10000000} step={10000}
                                    onChange={setLumpsum}
                                    display={fmt(lumpsum)}
                                    sublabel="one-time"
                                />
                            )}
                            {mode === 'goal' && (
                                <SliderRow
                                    label="Target Amount (Goal)"
                                    value={goal} min={100000} max={100000000} step={100000}
                                    onChange={setGoal}
                                    display={fmt(goal)}
                                    sublabel="your target"
                                />
                            )}

                            <SliderRow
                                label="Expected Return Rate"
                                value={rate} min={4} max={30} step={0.5}
                                onChange={setRate}
                                display={`${rate}% p.a.`}
                                sublabel={rate <= 7 ? 'Conservative' : rate <= 12 ? 'Moderate' : rate <= 18 ? 'Aggressive' : 'Very High Risk'}
                            />

                            <SliderRow
                                label="Time Period"
                                value={years} min={1} max={40} step={1}
                                onChange={setYears}
                                display={`${years} yr${years > 1 ? 's' : ''}`}
                                sublabel={years <= 3 ? 'Short-term' : years <= 7 ? 'Medium-term' : 'Long-term'}
                            />

                            {/* Result cards */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
                                {mode === 'goal' ? (
                                    <>
                                        <div style={{ background: 'rgba(245,166,35,0.1)', border: '1px solid rgba(245,166,35,0.3)', borderRadius: 10, padding: '10px 14px' }}>
                                            <div style={{ fontSize: 10, color: 'var(--et-text-muted)', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Monthly SIP needed</div>
                                            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--et-gold)', marginTop: 2 }}>{fmt(result.monthly)}</div>
                                            <div style={{ fontSize: 11, color: 'var(--et-text-muted)', marginTop: 1 }}>per month for {years} years</div>
                                        </div>
                                        <div style={{ background: 'var(--et-glass)', border: '1px solid var(--et-glass-border)', borderRadius: 10, padding: '10px 14px' }}>
                                            <div style={{ fontSize: 10, color: 'var(--et-text-muted)', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Total invested</div>
                                            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--et-text-primary)' }}>{fmt(result.invested)}</div>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <div style={{ background: 'rgba(245,166,35,0.1)', border: '1px solid rgba(245,166,35,0.3)', borderRadius: 10, padding: '10px 14px' }}>
                                            <div style={{ fontSize: 10, color: 'var(--et-text-muted)', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Total corpus</div>
                                            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--et-gold)', marginTop: 2 }}>{fmt(result.corpus)}</div>
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                                            <div style={{ background: 'var(--et-glass)', border: '1px solid var(--et-glass-border)', borderRadius: 10, padding: '10px 14px' }}>
                                                <div style={{ fontSize: 10, color: 'var(--et-text-muted)', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Invested</div>
                                                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--et-text-primary)', marginTop: 2 }}>{fmt(result.invested)}</div>
                                            </div>
                                            <div style={{ background: 'rgba(74,222,128,0.08)', border: '1px solid rgba(74,222,128,0.2)', borderRadius: 10, padding: '10px 14px' }}>
                                                <div style={{ fontSize: 10, color: 'var(--et-text-muted)', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Gains</div>
                                                <div style={{ fontSize: 14, fontWeight: 700, color: '#4ade80', marginTop: 2 }}>{fmt(result.gain)}</div>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Right: donut + bar chart */}
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                            {mode !== 'goal' && (
                                <Donut invested={result.invested} gain={result.gain} />
                            )}
                            {mode === 'goal' && (
                                <div style={{
                                    width: 130, height: 130, borderRadius: '50%',
                                    background: 'rgba(245,166,35,0.08)',
                                    border: '3px solid rgba(245,166,35,0.4)',
                                    display: 'flex', flexDirection: 'column',
                                    alignItems: 'center', justifyContent: 'center', gap: 2,
                                }}>
                                    <span style={{ fontSize: 26 }}>🎯</span>
                                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--et-gold)' }}>{fmt(goal)}</span>
                                    <span style={{ fontSize: 10, color: 'var(--et-text-muted)' }}>in {years} yrs</span>
                                </div>
                            )}
                            <GrowthBars
                                monthly={mode === 'goal' ? result.monthly : mode === 'sip' ? monthly : lumpsum}
                                rate={rate} years={years}
                                mode={mode === 'lumpsum' ? 'lumpsum' : 'sip'}
                            />
                        </div>
                    </div>

                    {/* CTA */}
                    <div style={{ marginTop: 20, display: 'flex', gap: 10 }}>
                        <button
                            onClick={() => {
                                onStartSIP && onStartSIP(mode === 'goal' ? result.monthly : monthly)
                                onClose()
                            }}
                            style={{
                                flex: 1, padding: '12px 0',
                                background: 'linear-gradient(135deg, var(--et-gold), var(--et-gold-dark))',
                                border: 'none', borderRadius: 10,
                                color: 'var(--et-navy)', fontSize: 13, fontWeight: 800,
                                cursor: 'pointer', fontFamily: 'Inter, sans-serif',
                                transition: 'all 0.2s',
                            }}
                        >
                            💰 Start this SIP on ET Money →
                        </button>
                        <button
                            onClick={onClose}
                            style={{
                                padding: '12px 18px',
                                background: 'var(--et-glass)', border: '1px solid var(--et-glass-border)',
                                borderRadius: 10, color: 'var(--et-text-secondary)',
                                fontSize: 13, cursor: 'pointer', fontFamily: 'Inter, sans-serif',
                            }}
                        >
                            Close
                        </button>
                    </div>

                    {/* Disclaimer */}
                    <p style={{ fontSize: 10, color: 'var(--et-text-muted)', marginTop: 14, lineHeight: 1.6 }}>
                        * Returns shown are estimated based on assumed rate. Actual returns may vary. Mutual fund investments are subject to market risks. Read all scheme-related documents carefully.
                    </p>
                </div>
            </div>
        </div>
    )
}