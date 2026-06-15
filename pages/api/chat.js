export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    return res.status(500).json({ error: 'ANTHROPIC_API_KEY not set in Vercel environment variables.' })
  }

  const { system, messages, max_tokens } = req.body
  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: 'Invalid request: messages array required' })
  }

  // Strip every non-ASCII character to prevent ByteString fetch errors
  function toAscii(str) {
    if (typeof str !== 'string') return str
    // Replace common Unicode punctuation with ASCII equivalents
    return str
      .replace(/[\u2018\u2019\u0060]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\u2013/g, '-')
      .replace(/\u2014/g, '-')
      .replace(/\u2026/g, '...')
      .replace(/\u00A0/g, ' ')
      // Remove anything still above 127
      .replace(/[^\x00-\x7F]/g, '')
  }

  const cleanSystem = system ? toAscii(system) : undefined
  const cleanMessages = messages.map((m) => ({
    role: m.role,
    content: toAscii(String(m.content || '')),
  }))

  const payload = {
    model: 'claude-haiku-4-5-20251001',
    max_tokens: max_tokens || 1000,
    messages: cleanMessages,
    ...(cleanSystem ? { system: cleanSystem } : {}),
  }

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'anthropic-version': '2023-06-01',
        'x-api-key': apiKey,
      },
      body: JSON.stringify(payload),
    })

    const data = await response.json()
    if (!response.ok) {
      return res.status(response.status).json({ error: data?.error?.message || 'Anthropic API error' })
    }

    const text = (data.content || []).map((b) => b.text || '').join('')
    return res.status(200).json({ text })
  } catch (err) {
    return res.status(500).json({ error: 'Server error: ' + (err.message || 'unknown') })
  }
}
