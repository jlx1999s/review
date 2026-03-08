import type { AppState } from '@/types/models'

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL?.trim() || '/api').replace(/\/+$/, '')
const timeoutMs = 10000

const createUrl = (path: string) => {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return `${apiBaseUrl}${normalizedPath}`
}

const request = async (path: string, init?: RequestInit) => {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(createUrl(path), {
      ...init,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    })
    if (!response.ok) {
      throw new Error(`HTTP_${response.status}`)
    }
    return response
  } finally {
    window.clearTimeout(timer)
  }
}

const isStatePayload = (payload: unknown): payload is AppState => {
  if (!payload || typeof payload !== 'object') return false
  const candidate = payload as Partial<AppState>
  return (
    Array.isArray(candidate.questions) &&
    Array.isArray(candidate.flashcards) &&
    Array.isArray(candidate.attempts) &&
    typeof candidate.reviewMap === 'object' &&
    candidate.reviewMap !== null
  )
}

const parseStateResponse = async (response: Response) => {
  if (response.status === 204) return null
  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.includes('application/json')) return null
  const payload = (await response.json()) as unknown
  if (!isStatePayload(payload)) return null
  return payload
}

export const interviewApi = {
  getState: async () => {
    const response = await request('/state')
    return parseStateResponse(response)
  },
  saveState: async (state: AppState) => {
    const response = await request('/state', {
      method: 'PUT',
      body: JSON.stringify(state),
    })
    return (await parseStateResponse(response)) ?? state
  },
}
