import { createError, defineEventHandler, readBody } from 'h3'
import { socialMediaAgent } from '../../src/api/agent'

type GenerateRequest = {
  prompt?: string
}

export default defineEventHandler(async (event) => {
  const body = await readBody<GenerateRequest>(event)
  const prompt = body?.prompt?.trim()

  if (!prompt) {
    throw createError({
      statusCode: 400,
      statusMessage: 'prompt 不能为空',
    })
  }

  try {
    const data = await socialMediaAgent(prompt)
    return { data }
  } catch (error) {
    throw createError({
      statusCode: 500,
      statusMessage: error instanceof Error ? error.message : '生成失败',
    })
  }
})
