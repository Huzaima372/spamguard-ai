import axios from 'axios'

// Set VITE_API_URL in Vercel → Project → Settings → Environment Variables,
// e.g. https://spamguard-api.onrender.com  (no trailing slash needed)
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').trim().replace(/\/+$/, '')

const client = axios.create({
  baseURL: API_URL,
  // Render's free plan sleeps after 15 min idle; the first request can take ~50 s.
  timeout: 75000,
  headers: { 'Content-Type': 'application/json' },
})

export async function predictEmail(email) {
  const response = await client.post('/api/predict', { email })
  return response.data
}

export async function getHealth() {
  const response = await client.get('/health', { timeout: 75000 })
  return response.data
}

export async function getModelInfo() {
  const response = await client.get('/api/model-info')
  return response.data
}

export function errorMessage(error) {
  const detail = error?.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) return detail.map((d) => d.msg).join(', ')
  if (error?.code === 'ECONNABORTED') return 'The server took too long to respond. It may be waking up — please try again.'
  if (!error?.response) return `Cannot reach the API at ${API_URL}. If it is hosted on Render's free plan it may be waking up (up to a minute) — please try again.`
  return `Request failed (${error.response.status}).`
}
