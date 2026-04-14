import { createError, defineEventHandler, readBody } from 'h3'
import { getAgentDebugSnapshot, socialMediaAgent } from '../../src/api/agent'

type GenerateRequest = {
  prompt?: string
}

function serializeErrorForLog(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    const e = error as Error & {
      statusCode?: number
      url?: string
      responseBody?: string
      data?: unknown
      cause?: unknown
    }
    const out: Record<string, unknown> = {
      name: e.name,
      message: e.message,
    }
    if (e.cause != null) out.cause = typeof e.cause === 'object' ? JSON.stringify(e.cause).slice(0, 800) : String(e.cause)
    if (e.statusCode != null) out.statusCode = e.statusCode
    if (e.url != null) out.url = e.url
    if (typeof e.responseBody === 'string') out.responseBody = e.responseBody.slice(0, 600)
    if (e.data != null) out.data = typeof e.data === 'string' ? e.data.slice(0, 600) : e.data
    return out
  }
  return { value: String(error) }
}

export default defineEventHandler(async (event) => {
  const startedAt = Date.now()
  const body = await readBody<GenerateRequest>(event)
  const prompt = body?.prompt?.trim()

  if (!prompt) {
    throw createError({
      statusCode: 400,
      statusMessage: 'prompt 不能为空',
    })
  }

  if (process.env.AGENT_DEBUG === '1') {
    console.info('[agent.debug.request]', { inputLength: prompt.length, config: getAgentDebugSnapshot() })
  }

  try {
    const result = await socialMediaAgent(prompt)
    const elapsedMs = Date.now() - startedAt
    console.info('[agent.generate]', {
      elapsedMs,
      inputLength: prompt.length,
      inputType: result.meta.inputType,
      usedFallback: result.meta.usedFallback,
      promptVersion: result.meta.promptVersion,
    })
    return result
  } catch (error) {
    const elapsedMs = Date.now() - startedAt
    console.error('[agent.generate.error]', {
      elapsedMs,
      inputLength: prompt.length,
      error: error instanceof Error ? error.message : 'unknown',
      detail: serializeErrorForLog(error),
      config: getAgentDebugSnapshot(),
    })
    throw createError({
      statusCode: 500,
      statusMessage: error instanceof Error ? error.message : '生成失败',
    })
  }
})
