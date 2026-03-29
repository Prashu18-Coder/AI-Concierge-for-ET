import { useRef, useEffect, useState } from 'react'

const PERSONA_ICONS = {
    BEGINNER: '🌱',
    TRADER: '⚡',
    HNI: '💎',
    PROFESSIONAL: '🏛️',
    STUDENT: '🎓',
}

const FIELD_LABELS = {
    goal: 'Goal',
    experience: 'Experience',
    risk: 'Risk Appetite',
    persona: 'Persona',
    age_group: 'Age Group',
    income: 'Income',
    horizon: 'Time Horizon',
    products: 'Interested In',
}

function calcCompletion(profile) {
    const keys = Object.keys(FIELD_LABELS)
    const filled = keys.filter(k => profile[k] && profile[k] !== '').length
    return Math.round((filled / keys.length) * 100)
}

export default function UserProfile({ profile }) {
    const prevProfile = useRef({})
    const [updatedKeys, setUpdatedKeys] = useState(new Set())

    useEffect(() => {
        const newKeys = new Set()
        for (const key of Object.keys(profile)) {
            if (profile[key] !== prevProfile.current[key]) newKeys.add(key)
        }
        if (newKeys.size > 0) {
            setUpdatedKeys(newKeys)
            prevProfile.current = { ...profile }
            setTimeout(() => setUpdatedKeys(new Set()), 1200)
        }
    }, [profile])

    const pct = calcCompletion(profile)
    const persona = profile.persona
    const hasData = Object.keys(profile).some(k => profile[k])

    return (
        <>
            <div className="section-label">User Profile</div>

            {!hasData ? (
                <div className="profile-empty">
                    <div className="profile-empty-icon">👤</div>
                    <span>Profile will populate as you chat</span>
                </div>
            ) : (
                <>
                    {persona && (
                        <div className={`persona-badge ${persona}`}>
                            {PERSONA_ICONS[persona] || '🧑'} {persona}
                        </div>
                    )}

                    <div className="profile-grid">
                        {Object.keys(FIELD_LABELS).map(key => (
                            <div
                                key={key}
                                className={`profile-field ${updatedKeys.has(key) ? 'updated' : ''}`}
                            >
                                <div className="field-label">{FIELD_LABELS[key]}</div>
                                <div className={`field-value ${!profile[key] ? 'empty' : ''}`}>
                                    {profile[key] || '—'}
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="profile-progress-wrap">
                        <div className="progress-header">
                            <span className="progress-label">Profiling Complete</span>
                            <span className="progress-pct">{pct}%</span>
                        </div>
                        <div className="progress-bar">
                            <div className="progress-fill" style={{ width: `${pct}%` }} />
                        </div>
                    </div>
                </>
            )}
        </>
    )
}
