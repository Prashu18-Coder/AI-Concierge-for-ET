const TAG_COLORS = {
    'RECOMMENDED': { bg: 'rgba(245, 166, 35, 0.15)', color: '#f5a623', border: 'rgba(245, 166, 35, 0.3)' },
    'BEST FOR YOU': { bg: 'rgba(74, 222, 128, 0.15)', color: '#4ade80', border: 'rgba(74, 222, 128, 0.3)' },
    'ESSENTIAL': { bg: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', border: 'rgba(56, 189, 248, 0.3)' },
    'UPGRADE': { bg: 'rgba(167, 139, 250, 0.15)', color: '#a78bfa', border: 'rgba(167, 139, 250, 0.3)' },
    'NEW': { bg: 'rgba(251, 113, 133, 0.15)', color: '#fb7185', border: 'rgba(251, 113, 133, 0.3)' },
}

function PriorityDots({ priority }) {
    return (
        <div className="rec-priority">
            {[1, 2, 3].map(i => (
                <div key={i} className={`priority-pip ${i <= priority ? 'active' : ''}`} />
            ))}
        </div>
    )
}

/**
 * ConfidenceBar - animated bar showing intent match score (0-10).
 * Color: muted (<40%), amber (40-70%), product color (>70%).
 */
function ConfidenceBar({ score, color }) {
    if (score == null) return null

    const pct = Math.round((score / 10) * 100)

    let barColor
    if (pct >= 70) {
        barColor = color || '#4ade80'
    } else if (pct >= 40) {
        barColor = '#f5a623'
    } else {
        barColor = '#556b8a'
    }

    return (
        <div style={{ marginTop: '10px' }}>
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '5px',
            }}>
                <span style={{
                    fontSize: '10px',
                    color: '#556b8a',
                    letterSpacing: '0.8px',
                    textTransform: 'uppercase',
                    fontWeight: 600,
                }}>
                    Match Confidence
                </span>
                <span style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: barColor,
                    letterSpacing: '0.3px',
                }}>
                    {score.toFixed(1)}/10
                </span>
            </div>
            <div style={{
                width: '100%',
                height: '4px',
                background: 'rgba(255,255,255,0.06)',
                borderRadius: '4px',
                overflow: 'hidden',
            }}>
                <div style={{
                    height: '100%',
                    width: `${pct}%`,
                    background: `linear-gradient(90deg, ${barColor}99, ${barColor})`,
                    borderRadius: '4px',
                    transition: 'width 0.7s cubic-bezier(0.4, 0, 0.2, 1)',
                    boxShadow: pct >= 60 ? `0 0 6px ${barColor}66` : 'none',
                }} />
            </div>
        </div>
    )
}

export default function Recommendations({ recommendations, onProductClick }) {
    return (
        <>
            <div className="section-label">ET Products For You</div>

            {recommendations.length === 0 ? (
                <div className="rec-empty">
                    <div className="rec-empty-icon">🎯</div>
                    <span>Personalized recommendations will appear as I learn about you</span>
                </div>
            ) : (
                <div className="rec-list">
                    {recommendations.map((rec, i) => {
                        const tagStyle = TAG_COLORS[rec.tag] || TAG_COLORS['NEW']
                        return (
                            <div
                                className="rec-card"
                                key={rec.id || i}
                                style={{ animationDelay: `${i * 80}ms` }}
                                onClick={() => {
                                    if (onProductClick) onProductClick(rec.name)
                                    window.open(rec.url, '_blank', 'noopener,noreferrer')
                                }}
                            >
                                <div className="rec-card-header">
                                    <div
                                        className="rec-icon"
                                        style={{ background: `${rec.color}22`, border: `1px solid ${rec.color}44` }}
                                    >
                                        {rec.icon}
                                    </div>
                                    <div className="rec-card-meta">
                                        <div className="rec-name">{rec.name}</div>
                                        <span
                                            className="rec-tag"
                                            style={{
                                                background: tagStyle.bg,
                                                color: tagStyle.color,
                                                border: `1px solid ${tagStyle.border}`
                                            }}
                                        >
                                            {rec.tag}
                                        </span>
                                    </div>
                                </div>

                                <div className="rec-desc">{rec.desc}</div>

                                {/* Intent score confidence bar */}
                                <ConfidenceBar score={rec.score} color={rec.color} />

                                <div className="rec-cta">
                                    <span>{rec.cta}</span>
                                    <PriorityDots priority={rec.priority} />
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
        </>
    )
}