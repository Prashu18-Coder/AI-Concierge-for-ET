import { useState, useEffect, useRef } from 'react'

// ─── Mini SVG Bar Chart (vertical) ──────────────────────────────────────────
function BarChart({ data, valueKey, labelKey, colorMap, height = 190 }) {
  if (!data || data.length === 0) return <EmptyChart />
  const max = Math.max(...data.map(d => d[valueKey] || 0), 1)
  const W = 420, H = height, padL = 8, padR = 8, padT = 24, padB = 48
  const innerW = W - padL - padR
  const innerH = H - padT - padB
  const bw = Math.min(44, Math.floor(innerW / data.length) - 10)
  const gap = (innerW - bw * data.length) / (data.length + 1)

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height }} preserveAspectRatio="xMidYMid meet">
      {[0.25, 0.5, 0.75, 1].map(f => {
        const y = padT + innerH * (1 - f)
        return <line key={f} x1={padL} x2={W - padR} y1={y} y2={y} stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
      })}
      {data.map((d, i) => {
        const val = d[valueKey] || 0
        const bh = Math.max(3, (val / max) * innerH)
        const x = padL + gap + i * (bw + gap)
        const y = padT + innerH - bh
        const col = (colorMap && colorMap[d[labelKey]]) || COLORS[i % COLORS.length]
        const label = String(d[labelKey])
        return (
          <g key={i}>
            <rect x={x} y={y} width={bw} height={bh} rx={4} fill={col} opacity={0.88} />
            {val > 0 && <text x={x + bw / 2} y={y - 5} textAnchor="middle" fontSize={11} fill={col} fontWeight={700}>{val}</text>}
            {label.split(' ').map((word, wi) => (
              <text key={wi} x={x + bw / 2} y={padT + innerH + 14 + wi * 13} textAnchor="middle" fontSize={9} fill="#8fa7c5">{word}</text>
            ))}
          </g>
        )
      })}
    </svg>
  )
}

// ─── Horizontal Bar Chart ────────────────────────────────────────────────────
function HBarChart({ data, valueKey, labelKey, colorMap, height = 190 }) {
  if (!data || data.length === 0) return <EmptyChart />
  const max = Math.max(...data.map(d => d[valueKey] || 0), 1)
  const W = 420, H = height, padL = 128, padR = 44, padT = 6, padB = 6
  const innerW = W - padL - padR
  const innerH = H - padT - padB
  const rh = Math.min(22, innerH / data.length - 6)
  const rowH = innerH / data.length

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height }} preserveAspectRatio="xMidYMid meet">
      {data.map((d, i) => {
        const val = d[valueKey] || 0
        const bw = Math.max(3, (val / max) * innerW)
        const y = padT + i * rowH + (rowH - rh) / 2
        const col = (colorMap && colorMap[d[labelKey]]) || COLORS[i % COLORS.length]
        const label = String(d[labelKey])
        return (
          <g key={i}>
            <text x={padL - 8} y={y + rh / 2 + 4} textAnchor="end" fontSize={10} fill="#8fa7c5">
              {label.length > 16 ? label.slice(0, 15) + '…' : label}
            </text>
            <rect x={padL} y={y} width={bw} height={rh} rx={3} fill={col} opacity={0.88} />
            <text x={padL + bw + 6} y={y + rh / 2 + 4} fontSize={10} fill={col} fontWeight={700}>{val}</text>
          </g>
        )
      })}
    </svg>
  )
}

// ─── Donut Chart ─────────────────────────────────────────────────────────────
function DonutChart({ data, valueKey, labelKey, colorMap, size = 160 }) {
  if (!data || data.length === 0) return <EmptyChart />
  const total = data.reduce((s, d) => s + (d[valueKey] || 0), 0)
  if (total === 0) return <EmptyChart />
  const cx = size / 2, cy = size / 2, R = size * 0.4, r = size * 0.24
  let angle = -Math.PI / 2
  const slices = data.map(d => {
    const val = d[valueKey] || 0
    const sweep = (val / total) * 2 * Math.PI
    const a0 = angle, a1 = angle + sweep
    angle = a1
    return { label: d[labelKey], val, a0, a1 }
  })
  const arc = (a0, a1) => {
    const x0 = cx + R * Math.cos(a0), y0 = cy + R * Math.sin(a0)
    const x1 = cx + R * Math.cos(a1), y1 = cy + R * Math.sin(a1)
    const x2 = cx + r * Math.cos(a1), y2 = cy + r * Math.sin(a1)
    const x3 = cx + r * Math.cos(a0), y3 = cy + r * Math.sin(a0)
    const large = a1 - a0 > Math.PI ? 1 : 0
    return `M${x0},${y0} A${R},${R},0,${large},1,${x1},${y1} L${x2},${y2} A${r},${r},0,${large},0,${x3},${y3} Z`
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
      <svg viewBox={`0 0 ${size} ${size}`} style={{ width: size, height: size, flexShrink: 0 }}>
        {slices.map((s, i) => {
          const col = (colorMap && colorMap[s.label]) || COLORS[i % COLORS.length]
          return <path key={i} d={arc(s.a0, s.a1)} fill={col} opacity={0.9} />
        })}
        <text x={cx} y={cy - 4} textAnchor="middle" fontSize={20} fontWeight={800} fill="#e8edf5">{total}</text>
        <text x={cx} y={cy + 14} textAnchor="middle" fontSize={9} fill="#8fa7c5">total</text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7, minWidth: 0 }}>
        {slices.map((s, i) => {
          const col = (colorMap && colorMap[s.label]) || COLORS[i % COLORS.length]
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <div style={{ width: 9, height: 9, borderRadius: 2, background: col, flexShrink: 0 }} />
              <span style={{ fontSize: 11, color: '#8fa7c5', flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.label}</span>
              <span style={{ fontSize: 11, color: col, fontWeight: 700, paddingLeft: 6 }}>{s.val} ({((s.val / total) * 100).toFixed(0)}%)</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── Sparkline ───────────────────────────────────────────────────────────────
function Sparkline({ data, keys, colors, height = 100 }) {
  if (!data || data.length < 2) return (
    <div style={{ height, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: '#556b8a' }}>
      Collecting data… refreshes as you chat
    </div>
  )
  const W = 600, H = height, padL = 28, padR = 12, padT = 16, padB = 20
  const iW = W - padL - padR, iH = H - padT - padB
  const maxV = Math.max(...keys.flatMap(k => data.map(d => d[k] || 0)), 1)
  const pts = k => data.map((d, i) =>
    `${padL + (i / (data.length - 1)) * iW},${padT + iH - ((d[k] || 0) / maxV) * iH}`
  ).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height }} preserveAspectRatio="none">
      <line x1={padL} x2={W - padR} y1={padT + iH} y2={padT + iH} stroke="rgba(255,255,255,0.08)" />
      {keys.map((k, ki) => (
        <polyline key={k} points={pts(k)} fill="none" stroke={colors[ki]} strokeWidth={2} strokeLinejoin="round" />
      ))}
      {keys.map((k, ki) => (
        <g key={k}>
          <rect x={padL + ki * 110} y={2} width={8} height={8} rx={2} fill={colors[ki]} />
          <text x={padL + ki * 110 + 12} y={10} fontSize={9} fill="#8fa7c5">{k}</text>
        </g>
      ))}
      {data.length > 1 && [0, data.length - 1].map(i => (
        <text key={i} x={padL + (i / (data.length - 1)) * iW} y={H - 3}
          textAnchor={i === 0 ? 'start' : 'end'} fontSize={8} fill="#556b8a">
          {data[i].t}
        </text>
      ))}
    </svg>
  )
}

function EmptyChart() {
  return (
    <div style={{ height: 140, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
      <div style={{ fontSize: 26 }}>📊</div>
      <div style={{ fontSize: 11, color: '#556b8a' }}>No data yet — start chatting!</div>
    </div>
  )
}

function KPI({ icon, label, value, sub, accent }) {
  return (
    <div style={{ background: 'rgba(17,34,64,0.9)', border: `1px solid ${accent}40`, borderRadius: 12, padding: '14px 16px' }}>
      <div style={{ fontSize: 18, marginBottom: 4 }}>{icon}</div>
      <div style={{ fontSize: 24, fontWeight: 800, color: accent, letterSpacing: '-0.5px', lineHeight: 1.1 }}>{value}</div>
      <div style={{ fontSize: 10, fontWeight: 700, color: '#e8edf5', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: 3 }}>{label}</div>
      {sub && <div style={{ fontSize: 9, color: '#8fa7c5', marginTop: 2 }}>{sub}</div>}
    </div>
  )
}

function Card({ title, children }) {
  return (
    <div style={{ background: 'rgba(17,34,64,0.7)', border: '1px solid rgba(245,166,35,0.12)', borderRadius: 14, padding: '14px 18px' }}>
      <div style={{ fontSize: 10, fontWeight: 700, color: '#556b8a', textTransform: 'uppercase', letterSpacing: '0.7px', marginBottom: 12 }}>{title}</div>
      {children}
    </div>
  )
}

const COLORS = ['#f5a623', '#4ade80', '#38bdf8', '#a78bfa', '#fb7185', '#f59e0b']
const PERSONA_COLORS = { BEGINNER: '#4ade80', TRADER: '#f59e0b', HNI: '#a78bfa', PROFESSIONAL: '#38bdf8', STUDENT: '#fb7185', UNKNOWN: '#556b8a' }
const PRODUCT_COLORS = { 'ET Prime': '#f5a623', 'ET Masterclass': '#4ade80', 'ET Markets': '#38bdf8', 'Wealth Management': '#a78bfa', 'ET Money': '#fb7185' }
const DROP_COLORS = { 'Bounce (1)': '#ef4444', 'Early (2-3)': '#f59e0b', 'Engaged (4-6)': '#38bdf8', 'Deep (7+)': '#4ade80' }

const PROFILE_FIELDS = ['goal', 'experience', 'risk', 'persona', 'age_group', 'income', 'horizon']

// ── Main Dashboard ────────────────────────────────────────────────────────────
export default function AdminDashboard({ onClose, messages, profile, recommendations, productClicks, sessionStartTime }) {
  const [tick, setTick] = useState(10)
  const [sparkData, setSparkData] = useState([])
  const [snapshots, setSnapshots] = useState([])
  const prevMsgCount = useRef(0)

  // Record sparkline snapshot every 10s
  useEffect(() => {
    const now = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    setSparkData(prev => [...prev.slice(-19), {
      t: now,
      messages: messages.length,
      profileFields: PROFILE_FIELDS.filter(f => profile?.[f]).length,
    }])
    const iv = setInterval(() => {
      const t = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      setSparkData(prev => [...prev.slice(-19), {
        t,
        messages: messages.length,
        profileFields: PROFILE_FIELDS.filter(f => profile?.[f]).length,
      }])
      setTick(10)
    }, 10000)
    const countdown = setInterval(() => setTick(p => p > 0 ? p - 1 : 10), 1000)
    return () => { clearInterval(iv); clearInterval(countdown) }
  }, []) // intentionally run once on open

  // Re-snapshot whenever msg count changes
  useEffect(() => {
    if (messages.length !== prevMsgCount.current) {
      prevMsgCount.current = messages.length
      const t = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      setSparkData(prev => [...prev.slice(-19), {
        t,
        messages: messages.length,
        profileFields: PROFILE_FIELDS.filter(f => profile?.[f]).length,
      }])
    }
  }, [messages.length, profile])

  // ── Computed analytics from live props ─────────────────────────────────────
  const turns = Math.floor(messages.length / 2)
  const filledFields = PROFILE_FIELDS.filter(f => profile?.[f]).length
  const completionPct = Math.round((filledFields / PROFILE_FIELDS.length) * 100)
  const sessionAge = sessionStartTime ? Math.round((Date.now() - sessionStartTime) / 1000) : 0
  const mins = Math.floor(sessionAge / 60), secs = sessionAge % 60
  const sessionDuration = `${mins}m ${secs}s`

  // Persona data (single session)
  const persona = profile?.persona || null
  const personaData = persona ? [{ name: persona, value: 1 }] : []

  // Profile fields completion breakdown
  const profileBreakdown = PROFILE_FIELDS.map(f => ({
    name: f.charAt(0).toUpperCase() + f.slice(1).replace('_', ' '),
    value: profile?.[f] ? 1 : 0,
    filled: !!profile?.[f],
  }))

  // Drop-off bucket for current session
  const dropLabel = turns === 0 ? null : turns === 1 ? 'Bounce (1)' : turns <= 3 ? 'Early (2-3)' : turns <= 6 ? 'Engaged (4-6)' : 'Deep (7+)'
  const dropData = dropLabel ? [{ name: dropLabel, value: turns }] : []

  // Product recommendations
  const recData = recommendations.map(r => ({ name: r.name, count: r.priority || 1 }))

  // Product clicks from parent
  const clickData = Object.entries(productClicks || {}).map(([name, clicks]) => ({ name, clicks }))

  // Message ratio
  const userMsgs = messages.filter(m => m.role === 'user').length
  const aiMsgs = messages.filter(m => m.role === 'ai').length

  // Conversation funnel
  const funnelData = [
    { name: 'Session Started', value: 1 },
    { name: 'First Message', value: userMsgs > 0 ? 1 : 0 },
    { name: 'Profile Detected', value: filledFields >= 1 ? 1 : 0 },
    { name: 'Persona Assigned', value: persona ? 1 : 0 },
    { name: 'Recs Shown', value: recommendations.length > 0 ? 1 : 0 },
    { name: 'Profile Complete', value: filledFields >= 5 ? 1 : 0 },
  ]

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: '#07111f',
      display: 'flex', flexDirection: 'column',
      fontFamily: 'Inter, -apple-system, sans-serif',
      color: '#e8edf5', overflow: 'hidden',
    }}>
      {/* Header */}
      <div style={{
        background: 'rgba(10,22,40,0.99)', borderBottom: '1px solid rgba(245,166,35,0.2)',
        padding: '0 24px', height: 58,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ background: 'linear-gradient(135deg,#f5a623,#d4881a)', borderRadius: 7, padding: '4px 9px', fontSize: 12, fontWeight: 900, color: '#0a1628' }}>ET</div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 800 }}>Admin Analytics Dashboard</div>
            <div style={{ fontSize: 10, color: '#8fa7c5' }}>Live session data · auto-refreshes every 10s</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginLeft: 8 }}>
            <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#4ade80', animation: 'etPulse 1.5s infinite' }} />
            <span style={{ fontSize: 10, color: '#4ade80' }}>Live · next in {tick}s</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <span style={{ fontSize: 10, color: '#556b8a' }}>Session: {sessionDuration}</span>
          <button onClick={onClose} style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 7, padding: '5px 14px', color: '#ef4444', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>✕ Close</button>
        </div>
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '18px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>

        {/* KPI row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 10 }}>
          <KPI icon="💬" label="Messages" value={messages.length} sub={`${userMsgs} user · ${aiMsgs} AI`} accent="#38bdf8" />
          <KPI icon="🔄" label="Turns" value={turns} sub="Conversation depth" accent="#a78bfa" />
          <KPI icon="🧩" label="Profile Fields" value={`${filledFields}/7`} sub={`${completionPct}% complete`} accent="#f5a623" />
          <KPI icon="🎭" label="Persona" value={persona || '—'} sub={persona ? 'Identified' : 'Not yet'} accent={PERSONA_COLORS[persona] || '#556b8a'} />
          <KPI icon="🎯" label="Recommendations" value={recommendations.length} sub="Products shown" accent="#4ade80" />
          <KPI icon="🖱️" label="CTA Clicks" value={Object.values(productClicks || {}).reduce((a, b) => a + b, 0)} sub="Product card clicks" accent="#fb7185" />
        </div>

        {/* Row 2: Profile completion + Conversation funnel */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <Card title="Profile Field Completion">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {profileBreakdown.map(f => (
                <div key={f.name} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ fontSize: 11, color: '#8fa7c5', width: 100, flexShrink: 0 }}>{f.name}</div>
                  <div style={{ flex: 1, height: 8, background: 'rgba(255,255,255,0.06)', borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: f.filled ? '100%' : '0%', background: f.filled ? '#4ade80' : 'transparent', borderRadius: 4, transition: 'width 0.5s ease' }} />
                  </div>
                  <div style={{ fontSize: 10, color: f.filled ? '#4ade80' : '#ef4444', fontWeight: 700, width: 60, textAlign: 'right' }}>
                    {f.filled ? (profile?.[f.name.toLowerCase().replace(' ', '_')] || profile?.[PROFILE_FIELDS.find(pf => pf.includes(f.name.toLowerCase().split(' ')[0])) || ''] || '✓') : '—'}
                  </div>
                </div>
              ))}
              {/* actual values */}
              <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', marginTop: 4, paddingTop: 8 }}>
                {PROFILE_FIELDS.map(f => profile?.[f] ? (
                  <div key={f} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, marginBottom: 3 }}>
                    <span style={{ color: '#556b8a', textTransform: 'capitalize' }}>{f.replace('_', ' ')}</span>
                    <span style={{ color: '#f5a623', fontWeight: 600 }}>{profile[f]}</span>
                  </div>
                ) : null)}
              </div>
            </div>
          </Card>

          <Card title="Conversion Funnel">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {funnelData.map((step, i) => {
                const pct = step.value === 1 ? 100 : 0
                const width = 100 - i * 10
                return (
                  <div key={step.name} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ fontSize: 10, color: step.value ? '#e8edf5' : '#556b8a', width: 120, flexShrink: 0 }}>{step.name}</div>
                    <div style={{ flex: 1, height: 18, background: 'rgba(255,255,255,0.04)', borderRadius: 4, overflow: 'hidden', position: 'relative' }}>
                      <div style={{
                        height: '100%', width: step.value ? `${width}%` : '0%',
                        background: step.value ? `linear-gradient(90deg, ${COLORS[i % COLORS.length]}cc, ${COLORS[i % COLORS.length]}44)` : 'transparent',
                        borderRadius: 4, transition: 'width 0.6s ease',
                        display: 'flex', alignItems: 'center', paddingLeft: 8,
                      }} />
                    </div>
                    <div style={{ fontSize: 11, fontWeight: 700, width: 28, textAlign: 'right', color: step.value ? '#4ade80' : '#556b8a' }}>
                      {step.value ? '✓' : '○'}
                    </div>
                  </div>
                )
              })}
            </div>
            <div style={{ marginTop: 12, padding: '10px', background: 'rgba(245,166,35,0.06)', borderRadius: 8, fontSize: 11, color: '#8fa7c5', textAlign: 'center' }}>
              {filledFields >= 5 ? '🎉 Profile complete — conversion achieved!' :
               filledFields >= 3 ? `⚡ ${7 - filledFields} more fields needed for full profile` :
               turns === 0 ? '👋 Waiting for first message…' :
               `🔄 ${turns} turn${turns > 1 ? 's' : ''} in — keep chatting to build profile`}
            </div>
          </Card>
        </div>

        {/* Row 3: Recs + Clicks */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <Card title="Recommended Products (by Priority)">
            {recData.length === 0
              ? <EmptyChart />
              : <HBarChart data={recData} valueKey="count" labelKey="name" colorMap={PRODUCT_COLORS} height={160} />
            }
          </Card>
          <Card title="Product CTA Clicks">
            {clickData.length === 0
              ? <div style={{ height: 140, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                  <div style={{ fontSize: 26 }}>🖱️</div>
                  <div style={{ fontSize: 11, color: '#556b8a', textAlign: 'center' }}>No clicks yet<br />Click a product card to track it</div>
                </div>
              : <HBarChart data={clickData} valueKey="clicks" labelKey="name" colorMap={PRODUCT_COLORS} height={160} />
            }
          </Card>
        </div>

        {/* Row 4: Sparkline */}
        <Card title="Live Activity — Messages & Profile Fields (rolling samples)">
          <Sparkline data={sparkData} keys={['messages', 'profileFields']} colors={['#38bdf8', '#4ade80']} height={100} />
        </Card>

        {/* Row 5: Recent messages */}
        <Card title={`Recent Conversation (${messages.length} messages)`}>
          {messages.length === 0
            ? <div style={{ fontSize: 11, color: '#556b8a', textAlign: 'center', padding: '16px 0' }}>No messages yet</div>
            : <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 180, overflowY: 'auto' }}>
                {messages.slice(-8).map((m, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <div style={{
                      fontSize: 9, fontWeight: 700, padding: '2px 6px', borderRadius: 4, flexShrink: 0, marginTop: 1,
                      background: m.role === 'user' ? 'rgba(245,166,35,0.15)' : 'rgba(56,189,248,0.15)',
                      color: m.role === 'user' ? '#f5a623' : '#38bdf8',
                    }}>{m.role === 'user' ? 'YOU' : 'AI'}</div>
                    <div style={{ fontSize: 11, color: '#8fa7c5', lineHeight: 1.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                      {m.content}
                    </div>
                  </div>
                ))}
              </div>
          }
        </Card>
      </div>

      <style>{`@keyframes etPulse { 0%,100%{opacity:1} 50%{opacity:0.3} }`}</style>
    </div>
  )
}