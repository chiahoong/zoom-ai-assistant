import { useState, useRef, useEffect, useCallback } from 'react'
import Head from 'next/head'

const LANGUAGES = [
  { code: 'en', label: 'English', name: 'English' },
  { code: 'ms', label: 'Bahasa', name: 'Malay' },
  { code: 'zh', label: 'Chinese', name: 'Chinese' },
  { code: 'id', label: 'Indonesia', name: 'Indonesian' },
  { code: 'ja', label: 'Japanese', name: 'Japanese' },
  { code: 'ko', label: 'Korean', name: 'Korean' },
  { code: 'es', label: 'Espanol', name: 'Spanish' },
  { code: 'fr', label: 'Francais', name: 'French' },
  { code: 'ar', label: 'Arabic', name: 'Arabic' },
  { code: 'hi', label: 'Hindi', name: 'Hindi' },
  { code: 'pt', label: 'Portugues', name: 'Portuguese' },
]

const TONES = [
  { id: 'professional', label: 'Professional', icon: 'P' },
  { id: 'friendly', label: 'Friendly', icon: 'F' },
  { id: 'brief', label: 'Brief', icon: 'B' },
]

const QUICK_PROMPTS = [
  'Sales call with a new prospect about web design services',
  'Job interview for a software developer position',
  'Client update meeting about project progress',
  'Meeting with my boss about performance review',
  'Partnership discussion with another company',
]

function isQuestion(t) {
  if (!t) return false
  if (t.trim().endsWith('?')) return true
  return [
    /^(what|where|when|why|who|which|how)\b/i,
    /^(can|could|would|will|should|do|does|did|is|are|was|were|have|has)\s+(you|we|your|the|this|that|it)\b/i,
    /\b(tell me|explain|describe|walk me through|give me|share your)\b/i,
  ].some((p) => p.test(t.trim()))
}

// All strings passed to API must be pure ASCII
function toAscii(str) {
  if (!str) return ''
  return str
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x00-\x7F]/g, '')
}

async function callClaude({ system, messages, maxTokens = 1000 }) {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      system: system ? toAscii(system) : undefined,
      messages: (messages || []).map((m) => ({ role: m.role, content: toAscii(m.content) })),
      max_tokens: maxTokens,
    }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'HTTP ' + res.status)
  return data.text || ''
}

function Spinner() {
  return (
    <span style={{
      width: 14, height: 14, borderRadius: '50%',
      border: '2px solid rgba(52,211,153,0.3)', borderTopColor: '#34d399',
      display: 'inline-block', animation: 'spin 0.7s linear infinite', flexShrink: 0,
    }} />
  )
}

// ---- BRIEFING SCREEN -------------------------------------------------------

function BriefingScreen({ onReady }) {
  const [messages, setMessages] = useState([{
    role: 'assistant',
    text: "Hi! I am your Zoom AI Assistant. Before your call starts, tell me what it is about - who you are meeting, what you will discuss, or anything you want me to know. The more context you give, the smarter my live reply suggestions will be.\n\nType freely, or pick a quick-start prompt below.",
  }])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [summary, setSummary] = useState('')
  const [ready, setReady] = useState(false)
  const bottomRef = useRef(null)

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, loading])

  const send = useCallback(async (text) => {
    const userText = toAscii((text || input).trim())
    if (!userText || loading) return
    setInput('')

    const newMsgs = [...messages, { role: 'user', text: userText }]
    setMessages(newMsgs)
    setLoading(true)

    const apiMsgs = newMsgs
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .map((m) => ({ role: m.role, content: toAscii(m.text) }))
    while (apiMsgs.length && apiMsgs[0].role !== 'user') apiMsgs.shift()

    const system =
      'You are a friendly pre-call briefing assistant helping a non-native English speaker prepare for a Zoom meeting. ' +
      'Ask 1-2 short follow-up questions to understand: who they are meeting, what they want to achieve, their role. ' +
      'Keep each response to 2-3 sentences. Be warm and encouraging. ' +
      'When you have enough context, end your message with exactly this on its own line: ' +
      'READY_TO_START: [one paragraph summary of the call context] ' +
      'Do NOT include READY_TO_START until the user has given meaningful context.'

    try {
      const resp = await callClaude({ system, messages: apiMsgs, maxTokens: 500 })
      const match = resp.match(/READY_TO_START:\s*([\s\S]+)$/)
      if (match) {
        setSummary(toAscii(match[1].trim()))
        setReady(true)
        const display = resp.replace(/READY_TO_START:[\s\S]+$/, '').trim() || 'Great! I have everything I need.'
        setMessages((prev) => [...prev, { role: 'assistant', text: display }])
      } else {
        setMessages((prev) => [...prev, { role: 'assistant', text: resp }])
      }
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'assistant', text: 'Error: ' + (err.message || 'Please try again.') }])
    } finally {
      setLoading(false)
    }
  }, [input, messages, loading])

  const s = {
    screen: { minHeight: '100vh', background: '#07090f', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '24px 16px 48px' },
    badge: { display: 'inline-flex', alignItems: 'center', borderRadius: 100, padding: '5px 16px', fontSize: 13, fontWeight: 600, letterSpacing: '0.05em', marginBottom: 14, background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.25)', color: '#a5b4fc' },
    h1: { fontSize: 'clamp(24px,4vw,36px)', fontWeight: 800, letterSpacing: '-0.03em', marginBottom: 8 },
    gradText: { background: 'linear-gradient(90deg,#818cf8,#c084fc)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' },
    chatWin: { width: '100%', maxWidth: 640, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 20, overflow: 'hidden', display: 'flex', flexDirection: 'column', minHeight: 340, maxHeight: 420, marginBottom: 16 },
    chatMsgs: { flex: 1, overflowY: 'auto', padding: 20, display: 'flex', flexDirection: 'column', gap: 14 },
    chatInputRow: { borderTop: '1px solid rgba(255,255,255,0.06)', padding: '12px 16px', display: 'flex', gap: 10, alignItems: 'flex-end', background: 'rgba(0,0,0,0.2)' },
    botAvatar: { width: 28, height: 28, borderRadius: '50%', background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, flexShrink: 0 },
    bubbleUser: { maxWidth: '80%', padding: '10px 14px', fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap', background: 'linear-gradient(135deg,#4f46e5,#7c3aed)', borderRadius: '18px 18px 4px 18px', color: '#fff' },
    bubbleBot: { maxWidth: '80%', padding: '10px 14px', fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '18px 18px 18px 4px', color: '#cbd5e1' },
    textarea: { flex: 1, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: '10px 14px', color: '#e2e8f0', fontSize: 14, resize: 'none', lineHeight: 1.5 },
  }

  return (
    <div style={s.screen}>
      <div style={{ textAlign: 'center', marginBottom: 24, width: '100%', maxWidth: 640 }}>
        <div style={s.badge}>STEP 1 OF 2 - PRE-CALL BRIEFING</div>
        <h1 style={s.h1}>Tell me about <span style={s.gradText}>your call</span></h1>
        <p style={{ color: '#475569', fontSize: 14 }}>The more context you give, the smarter my suggestions will be</p>
      </div>

      <div style={s.chatWin}>
        <div style={s.chatMsgs}>
          {messages.map((msg, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start', alignItems: 'flex-start', gap: 10 }}>
              {msg.role === 'assistant' && <div style={s.botAvatar}>AI</div>}
              <div style={msg.role === 'user' ? s.bubbleUser : s.bubbleBot}>{msg.text}</div>
            </div>
          ))}
          {loading && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={s.botAvatar}>AI</div>
              <div style={{ ...s.bubbleBot, display: 'flex', gap: 5, padding: '12px 16px' }}>
                {[0,1,2].map((i) => (
                  <span key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: '#6366f1', display: 'inline-block', animation: `dotBounce 1.2s ease-in-out ${i*0.2}s infinite` }} />
                ))}
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
        <div style={s.chatInputRow}>
          <textarea
            value={input} rows={2} style={s.textarea}
            placeholder="Type about your call... (Enter to send)"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
          />
          <button onClick={() => send()} disabled={!input.trim() || loading} style={{
            width: 40, height: 40, borderRadius: 12, border: 'none', fontSize: 16, flexShrink: 0,
            background: input.trim() && !loading ? 'linear-gradient(135deg,#6366f1,#8b5cf6)' : 'rgba(255,255,255,0.06)',
            color: input.trim() && !loading ? '#fff' : '#334155',
            cursor: input.trim() && !loading ? 'pointer' : 'not-allowed',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>{'>'}</button>
        </div>
      </div>

      {!ready && (
        <div style={{ width: '100%', maxWidth: 640, marginBottom: 16 }}>
          <p style={{ color: '#334155', fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', marginBottom: 10 }}>QUICK START - TAP ONE</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {QUICK_PROMPTS.map((p, i) => (
              <button key={i} onClick={() => send(p)} disabled={loading} style={{
                background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)',
                borderRadius: 10, padding: '10px 14px', textAlign: 'left', color: '#64748b', fontSize: 13,
              }}
                onMouseEnter={(e) => { e.currentTarget.style.background='rgba(99,102,241,0.08)'; e.currentTarget.style.color='#a5b4fc' }}
                onMouseLeave={(e) => { e.currentTarget.style.background='rgba(255,255,255,0.03)'; e.currentTarget.style.color='#64748b' }}
              >{p}</button>
            ))}
          </div>
        </div>
      )}

      <div style={{ width: '100%', maxWidth: 640, display: 'flex', gap: 10 }}>
        {ready && (
          <button onClick={() => onReady(summary)} style={{
            flex: 1, padding: 14, background: 'linear-gradient(135deg,#10b981,#059669)',
            border: 'none', borderRadius: 14, color: '#fff', fontSize: 15, fontWeight: 700,
            boxShadow: '0 8px 25px rgba(16,185,129,0.3)',
          }}>Start Live Call Assistant</button>
        )}
        <button onClick={() => onReady('No specific context. Give helpful professional answers.')} style={{
          flex: ready ? '0 0 auto' : 1, padding: '14px 20px',
          background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 14, color: '#475569', fontSize: 14,
        }}>Skip</button>
      </div>
    </div>
  )
}

// ---- LIVE CALL SCREEN -------------------------------------------------------

function LiveCallScreen({ context, onReset }) {
  const [lang, setLang] = useState(LANGUAGES[0])
  const [tone, setTone] = useState('professional')
  const [tab, setTab] = useState('mic')
  const [listening, setListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [interim, setInterim] = useState('')
  const [detectedQ, setDetectedQ] = useState('')
  const [manualInput, setManualInput] = useState('')
  const [suggestion, setSuggestion] = useState(null)
  const [loadingSugg, setLoadingSugg] = useState(false)
  const [copied, setCopied] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [history, setHistory] = useState([])
  const [error, setError] = useState('')
  const [pulse, setPulse] = useState(false)
  const [showCtx, setShowCtx] = useState(false)

  const recRef = useRef(null)
  const generating = useRef(false)
  const langRef = useRef(lang)
  const toneRef = useRef(tone)
  const qBuf = useRef('')
  const silTimer = useRef(null)

  useEffect(() => { langRef.current = lang }, [lang])
  useEffect(() => { toneRef.current = tone }, [tone])
  useEffect(() => () => { recRef.current?.stop(); window.speechSynthesis?.cancel() }, [])

  const generate = useCallback(async (question) => {
    if (generating.current || !question.trim()) return
    generating.current = true
    setLoadingSugg(true)
    setSuggestion(null)
    setError('')
    setPulse(false)

    const l = langRef.current
    const toneMap = {
      professional: 'formal and professional',
      friendly: 'warm and conversational',
      brief: 'concise and brief, 2 to 3 sentences max',
    }

    const prompt =
      'You are a real-time Zoom meeting assistant helping a non-native English speaker respond confidently.\n\n' +
      'CALL CONTEXT:\n' + toAscii(context) + '\n\n' +
      'QUESTION ASKED: "' + toAscii(question) + '"\n\n' +
      'Task:\n' +
      '1. Write a clear, fluent English reply (' + toneMap[toneRef.current] + ' tone). This is what they will say out loud.\n' +
      '2. Translate BOTH the question AND the reply into ' + l.name + '.\n\n' +
      'Reply in EXACTLY this format:\n' +
      'ENGLISH_ANSWER:\n[the spoken reply here]\n\n' +
      l.name.toUpperCase() + '_TRANSLATION:\n' +
      'Q: [question in ' + l.name + ']\n' +
      'A: [reply in ' + l.name + ']'

    try {
      const text = await callClaude({ messages: [{ role: 'user', content: prompt }], maxTokens: 1000 })
      const engM = text.match(/ENGLISH_ANSWER:\s*([\s\S]*?)(?=\n[A-Z_]+_TRANSLATION:|$)/)
      const traM = text.match(/[A-Z_]+_TRANSLATION:\s*([\s\S]*)$/)
      const eng = engM ? engM[1].trim() : text.trim()
      const tra = traM ? traM[1].trim() : ''
      setSuggestion({ english: eng, translation: tra })
      setHistory((prev) => [{ question, english: eng }, ...prev.slice(0, 7)])
      setPulse(true)
      setTimeout(() => setPulse(false), 3000)
    } catch (err) {
      setError(err.message || 'Could not generate reply. Please try again.')
    } finally {
      setLoadingSugg(false)
      generating.current = false
    }
  }, [context])

  const triggerQ = useCallback((q) => {
    setDetectedQ(q)
    if (!generating.current) generate(q)
  }, [generate])

  const startMic = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) { setError('Speech recognition requires Chrome. Use the Type tab instead.'); return }
    const rec = new SR()
    rec.continuous = true; rec.interimResults = true; rec.lang = 'en-US'
    recRef.current = rec

    rec.onresult = (e) => {
      let fin = '', int = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) fin += e.results[i][0].transcript + ' '
        else int += e.results[i][0].transcript
      }
      setInterim(int)
      if (!fin) return
      const clean = fin.replace(/\s+/g, ' ').trim()
      setTranscript((prev) => { const u = (prev + ' ' + clean).trim(); return u.length > 600 ? '...' + u.slice(-500) : u })
      qBuf.current += ' ' + clean
      if (silTimer.current) clearTimeout(silTimer.current)
      if (isQuestion(qBuf.current.trim())) {
        const q = qBuf.current.replace(/\s+/g, ' ').trim(); qBuf.current = ''; triggerQ(q)
      } else {
        silTimer.current = setTimeout(() => {
          const q = qBuf.current.replace(/\s+/g, ' ').trim()
          if (q.length > 15 && isQuestion(q)) triggerQ(q)
          qBuf.current = ''
        }, 1500)
      }
    }
    rec.onerror = (e) => { if (e.error === 'not-allowed') { setError('Microphone denied. Allow mic in Chrome and try again.'); setListening(false) } }
    rec.onend = () => { if (recRef.current) setTimeout(() => { try { rec.start() } catch (_) {} }, 150) }
    try { rec.start(); setListening(true); setError('') }
    catch (e) { setError('Could not start mic: ' + e.message) }
  }, [triggerQ])

  const stopMic = useCallback(() => {
    if (recRef.current) { recRef.current.onend = null; recRef.current.stop(); recRef.current = null }
    setListening(false); setInterim(''); qBuf.current = ''
  }, [])

  const submitManual = () => {
    const q = manualInput.trim()
    if (!q || generating.current) return
    setManualInput(''); setDetectedQ(q); generate(q)
  }

  const copy = () => {
    if (!suggestion?.english) return
    navigator.clipboard.writeText(suggestion.english)
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }

  const speak = () => {
    if (!suggestion?.english) return
    if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return }
    const u = new SpeechSynthesisUtterance(suggestion.english)
    u.lang = 'en-US'; u.rate = 0.85; u.onend = () => setSpeaking(false)
    setSpeaking(true); window.speechSynthesis.speak(u)
  }

  const cardStyle = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 16, padding: 14 }
  const lblStyle = { color: '#334155', fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', marginBottom: 10 }

  return (
    <div style={{ minHeight: '100vh', background: '#080c14', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '20px 16px 60px', position: 'relative' }}>
      <div style={{ position: 'fixed', top: '10%', left: '50%', transform: 'translateX(-50%)', width: 600, height: 300, pointerEvents: 'none', borderRadius: '50%', background: listening ? 'radial-gradient(ellipse,rgba(16,185,129,0.08) 0%,transparent 70%)' : 'radial-gradient(ellipse,rgba(30,41,59,0.4) 0%,transparent 70%)', transition: 'background 1s ease' }} />

      {/* Header */}
      <div style={{ width: '100%', maxWidth: 700, display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, zIndex: 1 }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', borderRadius: 100, padding: '5px 16px', fontSize: 13, fontWeight: 600, letterSpacing: '0.05em', marginBottom: 14, background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', color: '#34d399' }}>STEP 2 - LIVE CALL</div>
          <h1 style={{ fontSize: 'clamp(20px,4vw,28px)', fontWeight: 800, letterSpacing: '-0.02em' }}>
            Live <span style={{ background: 'linear-gradient(90deg,#34d399,#059669)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Call Assistant</span>
          </h1>
        </div>
        <button onClick={onReset} style={{ padding: '8px 14px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.03)', color: '#475569', fontSize: 12 }}>New Call</button>
      </div>

      {/* Context */}
      <div style={{ width: '100%', maxWidth: 700, marginBottom: 16, zIndex: 1 }}>
        <button onClick={() => setShowCtx(!showCtx)} style={{ width: '100%', textAlign: 'left', background: 'rgba(99,102,241,0.07)', border: '1px solid rgba(99,102,241,0.2)', borderRadius: 14, padding: '12px 16px', color: '#818cf8', fontSize: 13, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: showCtx ? 'normal' : 'nowrap' }}>
            Context: {showCtx ? context : context.slice(0, 80) + (context.length > 80 ? '...' : '')}
          </span>
          <span style={{ flexShrink: 0, fontSize: 11 }}>{showCtx ? 'Hide' : 'Show'}</span>
        </button>
      </div>

      {/* Settings */}
      <div style={{ width: '100%', maxWidth: 700, display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 20, zIndex: 1 }}>
        <div style={{ ...cardStyle, flex: 1, minWidth: 280 }}>
          <p style={lblStyle}>MY LANGUAGE</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {LANGUAGES.map((l) => (
              <button key={l.code} onClick={() => setLang(l)} style={{ padding: '5px 12px', borderRadius: 100, fontSize: 12, border: lang.code === l.code ? '1px solid #34d399' : '1px solid rgba(255,255,255,0.08)', background: lang.code === l.code ? 'rgba(16,185,129,0.15)' : 'transparent', color: lang.code === l.code ? '#34d399' : '#475569' }}>{l.label}</button>
            ))}
          </div>
        </div>
        <div style={{ ...cardStyle, minWidth: 160 }}>
          <p style={lblStyle}>REPLY STYLE</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {TONES.map((t) => (
              <button key={t.id} onClick={() => setTone(t.id)} style={{ padding: '7px 12px', borderRadius: 10, fontSize: 13, textAlign: 'left', display: 'flex', alignItems: 'center', gap: 8, width: '100%', border: tone === t.id ? '1px solid #34d399' : '1px solid rgba(255,255,255,0.07)', background: tone === t.id ? 'rgba(16,185,129,0.12)' : 'transparent', color: tone === t.id ? '#34d399' : '#475569' }}>{t.label}</button>
            ))}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ width: '100%', maxWidth: 700, zIndex: 1 }}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          {[{ id: 'mic', label: 'Live Mic' }, { id: 'type', label: 'Type Question' }].map((t) => (
            <button key={t.id} onClick={() => { setTab(t.id); if (t.id === 'type' && listening) stopMic() }} style={{ padding: '7px 16px', borderRadius: 100, fontSize: 13, fontWeight: 600, border: tab === t.id ? '1px solid #34d399' : '1px solid rgba(255,255,255,0.08)', background: tab === t.id ? 'rgba(16,185,129,0.15)' : 'transparent', color: tab === t.id ? '#34d399' : '#475569' }}>{t.label}</button>
          ))}
        </div>

        {tab === 'mic' && (
          <div>
            <div style={{ textAlign: 'center', marginBottom: 16 }}>
              <button onClick={listening ? stopMic : startMic} style={{ width: 130, height: 130, borderRadius: '50%', position: 'relative', border: listening ? '2px solid #10b981' : '2px solid rgba(255,255,255,0.1)', background: listening ? 'radial-gradient(circle,rgba(16,185,129,0.25),rgba(16,185,129,0.05))' : 'radial-gradient(circle,rgba(255,255,255,0.07),rgba(255,255,255,0.02))', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, boxShadow: listening ? '0 0 40px rgba(16,185,129,0.25)' : 'none', transition: 'all 0.3s' }}>
                {listening && <>
                  <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '2px solid rgba(16,185,129,0.4)', animation: 'ripple 1.5s ease-out infinite', pointerEvents: 'none' }} />
                  <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '2px solid rgba(16,185,129,0.2)', animation: 'ripple 1.5s ease-out 0.5s infinite', pointerEvents: 'none' }} />
                </>}
                <span style={{ fontSize: 34, lineHeight: 1 }}>{listening ? '(mic)' : '(mic)'}</span>
                <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: listening ? '#34d399' : '#475569' }}>{listening ? 'LIVE' : 'START'}</span>
              </button>
              <p style={{ color: '#334155', fontSize: 12, marginTop: 10 }}>{listening ? 'Listening - speak naturally' : 'Tap to start listening'}</p>
            </div>
            {listening && (
              <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, padding: '14px 16px', marginBottom: 16, maxHeight: 90, overflow: 'hidden' }}>
                <p style={{ color: '#334155', fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', marginBottom: 6 }}>LIVE TRANSCRIPT</p>
                <p style={{ color: '#475569', fontSize: 13, lineHeight: 1.6, margin: 0 }}>
                  {transcript.slice(-200)} <span style={{ color: '#94a3b8' }}>{interim}</span>
                  <span style={{ display: 'inline-block', width: 2, height: 13, background: '#34d399', marginLeft: 2, verticalAlign: 'middle', animation: 'blink 1s step-end infinite' }} />
                </p>
              </div>
            )}
          </div>
        )}

        {tab === 'type' && (
          <div style={{ marginBottom: 16 }}>
            <p style={{ color: '#334155', fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', marginBottom: 10 }}>TYPE THE QUESTION YOU JUST HEARD</p>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
              <textarea value={manualInput} rows={3} onChange={(e) => setManualInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitManual() } }}
                placeholder="e.g. Can you walk us through your process? then press Enter"
                style={{ flex: 1, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 14, padding: '14px 16px', color: '#e2e8f0', fontSize: 15, resize: 'none', lineHeight: 1.6 }}
              />
              <button onClick={submitManual} disabled={!manualInput.trim() || loadingSugg} style={{ width: 52, height: 52, borderRadius: 14, border: 'none', fontSize: 20, flexShrink: 0, background: manualInput.trim() && !loadingSugg ? 'linear-gradient(135deg,#10b981,#059669)' : 'rgba(255,255,255,0.06)', color: manualInput.trim() && !loadingSugg ? '#fff' : '#334155', cursor: manualInput.trim() && !loadingSugg ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{'>'}</button>
            </div>
          </div>
        )}
      </div>

      {error && <div style={{ width: '100%', maxWidth: 700, marginBottom: 16, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 12, padding: '12px 16px', color: '#fca5a5', fontSize: 13, zIndex: 1 }}>{error}</div>}

      {detectedQ && (
        <div style={{ width: '100%', maxWidth: 700, marginBottom: 16, background: 'rgba(251,191,36,0.06)', border: '1px solid rgba(251,191,36,0.2)', borderRadius: 16, padding: '14px 18px', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, zIndex: 1 }}>
          <div style={{ flex: 1 }}>
            <p style={{ color: '#fbbf24', fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', marginBottom: 5 }}>QUESTION DETECTED</p>
            <p style={{ color: '#fde68a', fontSize: 14, lineHeight: 1.5 }}>{detectedQ}</p>
          </div>
          {!loadingSugg && <button onClick={() => generate(detectedQ)} style={{ padding: '6px 14px', borderRadius: 8, border: '1px solid rgba(251,191,36,0.3)', background: 'rgba(251,191,36,0.1)', color: '#fbbf24', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' }}>Regenerate</button>}
        </div>
      )}

      {(loadingSugg || suggestion) && (
        <div style={{ width: '100%', maxWidth: 700, borderRadius: 20, padding: 22, zIndex: 1, background: pulse ? 'rgba(16,185,129,0.1)' : 'rgba(16,185,129,0.05)', border: pulse ? '1px solid rgba(16,185,129,0.5)' : '1px solid rgba(16,185,129,0.2)', boxShadow: pulse ? '0 0 30px rgba(16,185,129,0.15)' : 'none', transition: 'all 0.4s ease', animation: suggestion && !loadingSugg ? 'fadeUp 0.4s ease' : 'none' }}>
          {loadingSugg ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '16px 0', color: '#34d399', fontSize: 14 }}><Spinner /> Crafting your reply...</div>
          ) : suggestion && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
                <p style={{ color: '#34d399', fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', margin: 0 }}>SAY THIS IN ENGLISH</p>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={speak} style={{ padding: '6px 13px', borderRadius: 8, border: '1px solid rgba(52,211,153,0.25)', background: speaking ? 'rgba(52,211,153,0.2)' : 'rgba(52,211,153,0.08)', color: '#34d399', fontSize: 12 }}>{speaking ? 'Stop' : 'Listen'}</button>
                  <button onClick={copy} style={{ padding: '6px 13px', borderRadius: 8, border: '1px solid rgba(52,211,153,0.25)', background: copied ? 'rgba(34,197,94,0.15)' : 'rgba(52,211,153,0.08)', color: copied ? '#86efac' : '#34d399', fontSize: 12 }}>{copied ? 'Copied!' : 'Copy'}</button>
                </div>
              </div>
              <div style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 12, padding: 16, marginBottom: suggestion.translation ? 16 : 0, border: '1px solid rgba(255,255,255,0.04)' }}>
                <p style={{ color: '#ecfdf5', fontSize: 17, lineHeight: 1.7, margin: 0, fontWeight: 500 }}>{suggestion.english}</p>
              </div>
              {suggestion.translation && (
                <div>
                  <p style={{ color: '#1e3a2f', fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', marginBottom: 8 }}>{lang.label.toUpperCase()} - TRANSLATION</p>
                  <p style={{ color: '#6b7280', fontSize: 13, lineHeight: 1.7, margin: 0, whiteSpace: 'pre-wrap' }}>{suggestion.translation}</p>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {history.length > 0 && (
        <div style={{ width: '100%', maxWidth: 700, marginTop: 20, zIndex: 1 }}>
          <p style={{ color: '#334155', fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', marginBottom: 10 }}>THIS SESSION</p>
          <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 14, overflow: 'hidden' }}>
            {history.map((item, i) => (
              <div key={i} onClick={() => { setDetectedQ(item.question); setSuggestion({ english: item.english, translation: '' }) }}
                style={{ padding: '12px 16px', borderBottom: i < history.length-1 ? '1px solid rgba(255,255,255,0.04)' : 'none', cursor: 'pointer' }}
                onMouseEnter={(e) => e.currentTarget.style.background='rgba(255,255,255,0.03)'}
                onMouseLeave={(e) => e.currentTarget.style.background='transparent'}
              >
                <p style={{ color: '#475569', fontSize: 12, margin: '0 0 3px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Q: {item.question}</p>
                <p style={{ color: '#334155', fontSize: 12, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>A: {item.english}</p>
              </div>
            ))}
          </div>
        </div>
      )}
      <p style={{ color: '#1e293b', fontSize: 12, marginTop: 32, textAlign: 'center', zIndex: 1 }}>Use Chrome - Keep this beside Zoom - Speak at normal volume</p>
    </div>
  )
}

// ---- ROOT ------------------------------------------------------------------

export default function Home() {
  const [screen, setScreen] = useState('briefing')
  const [context, setContext] = useState('')
  return (
    <>
      <Head>
        <title>Zoom AI Assistant</title>
        <meta name="description" content="Real-time AI meeting assistant for non-native English speakers" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      {screen === 'briefing'
        ? <BriefingScreen onReady={(ctx) => { setContext(ctx); setScreen('live') }} />
        : <LiveCallScreen context={context} onReset={() => { setContext(''); setScreen('briefing') }} />
      }
    </>
  )
}
