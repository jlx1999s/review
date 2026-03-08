import { createServer } from 'node:http'
import { promises as fs } from 'node:fs'
import { extname, join, normalize } from 'node:path'

const port = Number.parseInt(process.env.PORT ?? '3000', 10)
const host = process.env.HOST ?? '0.0.0.0'
const rootDir = process.cwd()
const dataDir = join(rootDir, 'server', 'data')
const stateFile = join(dataDir, 'state.json')
const distDir = join(rootDir, 'dist')

const defaultState = {
  questions: [],
  flashcards: [],
  reviewMap: {},
  attempts: [],
}

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
}

const sendJson = (res, statusCode, payload) => {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  res.end(JSON.stringify(payload))
}

const isStatePayload = (payload) => {
  if (!payload || typeof payload !== 'object') return false
  return (
    Array.isArray(payload.questions) &&
    Array.isArray(payload.flashcards) &&
    typeof payload.reviewMap === 'object' &&
    payload.reviewMap !== null &&
    Array.isArray(payload.attempts)
  )
}

const ensureDataFile = async () => {
  await fs.mkdir(dataDir, { recursive: true })
  try {
    await fs.access(stateFile)
  } catch {
    await fs.writeFile(stateFile, JSON.stringify(defaultState, null, 2), 'utf-8')
  }
}

const readState = async () => {
  await ensureDataFile()
  try {
    const raw = await fs.readFile(stateFile, 'utf-8')
    const parsed = JSON.parse(raw)
    if (!isStatePayload(parsed)) return defaultState
    return parsed
  } catch {
    return defaultState
  }
}

const writeState = async (state) => {
  await fs.mkdir(dataDir, { recursive: true })
  const tempFile = `${stateFile}.tmp`
  await fs.writeFile(tempFile, JSON.stringify(state, null, 2), 'utf-8')
  await fs.rename(tempFile, stateFile)
}

const readBody = async (req) =>
  new Promise((resolve, reject) => {
    let body = ''
    req.on('data', (chunk) => {
      body += chunk.toString()
      if (body.length > 3 * 1024 * 1024) {
        reject(new Error('PAYLOAD_TOO_LARGE'))
        req.destroy()
      }
    })
    req.on('error', reject)
    req.on('end', () => resolve(body))
  })

const sendFile = async (res, filePath) => {
  try {
    const data = await fs.readFile(filePath)
    const type = contentTypes[extname(filePath)] ?? 'application/octet-stream'
    res.writeHead(200, { 'Content-Type': type })
    res.end(data)
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('Not Found')
  }
}

const handleApi = async (req, res, url) => {
  if (url.pathname === '/api/health' && req.method === 'GET') {
    sendJson(res, 200, { ok: true })
    return true
  }
  if (url.pathname === '/api/state' && req.method === 'GET') {
    const state = await readState()
    sendJson(res, 200, state)
    return true
  }
  if (url.pathname === '/api/state' && req.method === 'PUT') {
    try {
      const body = await readBody(req)
      const parsed = JSON.parse(body)
      if (!isStatePayload(parsed)) {
        sendJson(res, 400, { message: 'INVALID_STATE_PAYLOAD' })
        return true
      }
      await writeState(parsed)
      sendJson(res, 200, parsed)
      return true
    } catch (error) {
      if (error instanceof Error && error.message === 'PAYLOAD_TOO_LARGE') {
        sendJson(res, 413, { message: 'PAYLOAD_TOO_LARGE' })
        return true
      }
      sendJson(res, 400, { message: 'INVALID_JSON_BODY' })
      return true
    }
  }
  return false
}

const handleStatic = async (req, res, url) => {
  const pathName = url.pathname === '/' ? '/index.html' : url.pathname
  const normalized = normalize(pathName).replace(/^(\.\.[/\\])+/, '')
  const target = join(distDir, normalized)
  try {
    const stat = await fs.stat(target)
    if (stat.isDirectory()) {
      await sendFile(res, join(target, 'index.html'))
      return
    }
    await sendFile(res, target)
  } catch {
    await sendFile(res, join(distDir, 'index.html'))
  }
}

const server = createServer(async (req, res) => {
  const requestUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`)
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    })
    res.end()
    return
  }
  res.setHeader('Access-Control-Allow-Origin', '*')
  if (await handleApi(req, res, requestUrl)) return
  await handleStatic(req, res, requestUrl)
})

server.listen(port, host, () => {
  process.stdout.write(`server ready at http://${host}:${port}\n`)
})
