export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  // 1. Strip every non-ASCII character to prevent ByteString fetch errors
  function toAscii(str) {
    if (typeof str !== 'string') return str
    return str
      .replace(/[\u2018\u2019\u0060]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\u2013/g, '-')
      .replace(/\u2014/g, '-')
      .replace(/\u2026/g, '...')
      .replace(/\u00A0/g, ' ')
      .replace(/[^\x00-\x7F]/g, '')
  }

  // 2. Read and immediately CLEAN the API key
  const rawApiKey = process.env.ANTHROPIC_API_KEY
  if (!rawApiKey) {
    return res.status(500).json({ error: 'ANTHROPIC_API_KEY not set in environment variables.' })
  }
  const apiKey = toAscii(rawApiKey).trim()

  const { system, messages, max_tokens } = req.body
  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: 'Invalid request: messages array required' })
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

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      console.error('Anthropic API Error:', errorData)
      return res.status(response.status).json({
        error: errorData.error?.message || 'Error communicating with Anthropic API',
      })
    }

    const data = await response.json()
    
    // SAFE PARSING: Extract the plain text from Anthropic's content block arrangement
    // so that index.js can immediately read it as { text: "..." }
    const aiText = data.content && data.content[0]?.text ? data.content[0].text : '';

    return res.status(200).json({ text: aiText })
  } catch (error) {
    console.error('Server Handler Error:', error)
    return res.status(500).json({ error: error.message || 'Internal server error' })
  }
}