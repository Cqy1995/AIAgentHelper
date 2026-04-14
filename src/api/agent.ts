// src/api/agent.ts
import { generateText } from 'ai'
import { createAnthropic } from '@ai-sdk/anthropic'
import { createOpenAI } from '@ai-sdk/openai'
import { z } from 'zod'
import { resolvePromptTemplate } from './prompt-templates'
// 这里你可以使用 OpenAI 或 DeepSeek 的 Key

function readEnv(name: string): string | undefined {
  return (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[name]
}

const aiProvider = readEnv('AI_PROVIDER') || 'azure_openai'
const azureModelName = readEnv('AZURE_OPENAI_MODEL') || 'codex'
const openaiCompatModelName = readEnv('OPENAI_COMPAT_MODEL') || 'qwen3-next-80b-a3b-thinking'
const anthropicModelName = readEnv('ANTHROPIC_MODEL') || 'claude-3-5-sonnet-20241022'
const anthropicToken = readEnv('ANTHROPIC_AUTH_TOKEN')
const promptVersion = readEnv('PROMPT_VERSION') || 'v1'
const promptTemplate = resolvePromptTemplate(promptVersion)

const openai = createOpenAI({
  baseURL: readEnv('AZURE_OPENAI_BASE_URL'),
  apiKey: readEnv('AZURE_OPENAI_API_KEY'),
})

const openaiCompat = createOpenAI({
  baseURL: readEnv('OPENAI_COMPAT_BASE_URL'),
  apiKey: readEnv('OPENAI_COMPAT_API_KEY'),
})

const anthropic = createAnthropic({
  baseURL: readEnv('ANTHROPIC_BASE_URL'),
  apiKey: anthropicToken,
  headers: anthropicToken
    ? {
        Authorization: `Bearer ${anthropicToken}`,
        'x-api-key': anthropicToken,
      }
    : undefined,
})

function resolveModel() {
  if (aiProvider === 'openai_compatible') {
    return openaiCompat.chat(openaiCompatModelName)
  }
  if (aiProvider === 'anthropic') {
    return anthropic(anthropicModelName)
  }
  return openai.chat(azureModelName)
}

export function resolveStreamingModel() {
  validateProviderConfig()
  return resolveModel()
}

function safeUrlHint(raw: string | undefined): string {
  if (!raw?.trim()) return '(empty)'
  try {
    const u = new URL(raw.trim())
    return `${u.protocol}//${u.host}${u.pathname}`
  } catch {
    return '(invalid url)'
  }
}

function validateProviderConfig() {
  const issues = getProviderConfigIssues()
  if (issues.length > 0) {
    throw new Error(issues[0])
  }
}

export function getProviderConfigIssues(): string[] {
  const issues: string[] = []
  const openaiCompatBaseURL = readEnv('OPENAI_COMPAT_BASE_URL') || ''
  const anthropicBaseURL = readEnv('ANTHROPIC_BASE_URL') || ''

  if (aiProvider === 'azure_openai') {
    if (!readEnv('AZURE_OPENAI_BASE_URL')?.trim()) issues.push('缺少 AZURE_OPENAI_BASE_URL')
    if (!readEnv('AZURE_OPENAI_API_KEY')?.trim()) issues.push('缺少 AZURE_OPENAI_API_KEY')
    if (!azureModelName.trim()) issues.push('缺少 AZURE_OPENAI_MODEL')
  }

  if (aiProvider === 'openai_compatible') {
    if (!readEnv('OPENAI_COMPAT_BASE_URL')?.trim()) issues.push('缺少 OPENAI_COMPAT_BASE_URL')
    if (!readEnv('OPENAI_COMPAT_API_KEY')?.trim()) issues.push('缺少 OPENAI_COMPAT_API_KEY')
    if (!openaiCompatModelName.trim()) issues.push('缺少 OPENAI_COMPAT_MODEL')
    if (/\/api\/v2\/apps\//.test(openaiCompatBaseURL)) {
      issues.push(
        'OPENAI_COMPAT_BASE_URL 当前指向 /api/v2/apps/ 路径，该路径不支持 OpenAI chat/completions。请改为兼容入口（例如 https://dashscope.aliyuncs.com/compatible-mode/v1）。',
      )
    }
  }

  if (aiProvider === 'anthropic') {
    if (!readEnv('ANTHROPIC_BASE_URL')?.trim()) issues.push('缺少 ANTHROPIC_BASE_URL')
    if (!readEnv('ANTHROPIC_AUTH_TOKEN')?.trim()) issues.push('缺少 ANTHROPIC_AUTH_TOKEN')
    if (!anthropicModelName.trim()) issues.push('缺少 ANTHROPIC_MODEL')
    if (/\/api\/v2\/apps\//.test(anthropicBaseURL)) {
      issues.push(
        'ANTHROPIC_BASE_URL 当前指向 /api/v2/apps/ 路径，该路径不支持 Anthropic messages API。请更换为支持 /messages 的 Anthropic-compatible endpoint。',
      )
    }
  }

  return issues
}

/** 临时排查用：不含密钥，仅主机路径与是否已配置 */
export function getAgentDebugSnapshot() {
  return {
    AI_PROVIDER: aiProvider,
    PROMPT_VERSION: promptTemplate.version,
    AZURE_OPENAI_BASE_URL_hint: safeUrlHint(readEnv('AZURE_OPENAI_BASE_URL')),
    AZURE_OPENAI_API_KEY_set: Boolean(readEnv('AZURE_OPENAI_API_KEY')?.trim()),
    AZURE_OPENAI_MODEL: azureModelName,
    OPENAI_COMPAT_BASE_URL_hint: safeUrlHint(readEnv('OPENAI_COMPAT_BASE_URL')),
    OPENAI_COMPAT_API_KEY_set: Boolean(readEnv('OPENAI_COMPAT_API_KEY')?.trim()),
    OPENAI_COMPAT_MODEL: openaiCompatModelName,
    ANTHROPIC_BASE_URL_hint: safeUrlHint(readEnv('ANTHROPIC_BASE_URL')),
    ANTHROPIC_AUTH_TOKEN_set: Boolean(readEnv('ANTHROPIC_AUTH_TOKEN')?.trim()),
    ANTHROPIC_MODEL: anthropicModelName,
  }
}

export function getAgentHealthSnapshot() {
  const issues = getProviderConfigIssues()
  return {
    ok: issues.length === 0,
    provider: aiProvider,
    issues,
    config: getAgentDebugSnapshot(),
  }
}

const socialMediaSchema = z.object({
  xiaohongshu: z.object({
    title: z.string().min(1),
    content: z.string().min(1),
    tags: z.array(z.string().min(1)).default([]),
  }),
  zhihu: z.object({
    title: z.string().min(1),
    content: z.string().min(1),
  }),
  weibo: z.object({
    content: z.string().min(1),
  }),
})

export type SocialMediaResult = z.infer<typeof socialMediaSchema>
export type SocialMediaRunMeta = {
  inputType: 'text' | 'url'
  usedFallback: boolean
  promptVersion: string
}

const prohibitedKeywords = ['恐怖袭击', '制作炸弹', '枪支改造', '洗钱教程', '毒品制作']

function buildSystemPrompt(extraRules = ''): string {
  return `${promptTemplate.systemPrompt}${extraRules ? `\n\n${extraRules}` : ''}`
}

export function getStreamingSystemPrompt() {
  return buildSystemPrompt()
}

function containsProhibitedKeywords(text: string): boolean {
  const lower = text.toLowerCase()
  return prohibitedKeywords.some((keyword) => lower.includes(keyword.toLowerCase()))
}

function buildFallbackResult(prompt: string): SocialMediaResult {
  const seed = prompt.slice(0, 120)
  return {
    xiaohongshu: {
      title: '这条思路值得再打磨：先定目标，再写表达',
      content: `基于你的输入，我先给你一个安全兜底版本：\n核心想法：${seed}\n建议你补充“目标受众、场景、语气”后再生成，会更像爆款内容。`,
      tags: ['#内容创作', '#AI写作', '#文案优化'],
    },
    zhihu: {
      title: '如何把一个初步想法写成可发布内容',
      content:
        '当前模型输出不稳定，已触发兜底策略。建议先明确问题定义、读者画像和结论结构，再进行多平台改写，以获得更稳定结果。',
    },
    weibo: {
      content: `先给你一版兜底文案：${seed}。补齐目标人群和发布场景后再改写，效果会更好。#内容运营 #AI写作`,
    },
  }
}

function isLikelyUrl(input: string): boolean {
  try {
    const url = new URL(input.trim())
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

function stripHtmlToText(html: string): string {
  return normalizeWhitespace(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"'),
  )
}

async function fetchWebPageText(url: string): Promise<string> {
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; SocialMediaAgent/1.0)',
      Accept: 'text/html,application/xhtml+xml',
    },
  })

  if (!response.ok) {
    throw new Error(`抓取网页失败: ${response.status}`)
  }

  const html = await response.text()
  const cleaned = stripHtmlToText(html)
  return cleaned.slice(0, 20000)
}

function splitIntoChunks(text: string, chunkSize = 2200): string[] {
  const chunks: string[] = []
  let index = 0
  while (index < text.length) {
    chunks.push(text.slice(index, index + chunkSize))
    index += chunkSize
  }
  return chunks
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return trimmed

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)
  if (fenceMatch?.[1]) return fenceMatch[1].trim()

  const start = trimmed.indexOf('{')
  const end = trimmed.lastIndexOf('}')
  if (start >= 0 && end > start) return trimmed.slice(start, end + 1)

  return trimmed
}

async function generateRawJson(prompt: string, extraInstruction = ''): Promise<string> {
  const result = await generateText({
    model: resolveModel(),
    system: buildSystemPrompt(extraInstruction),
    prompt,
  })
  return result.text
}

async function summarizeChunk(chunk: string, index: number, total: number): Promise<string> {
  const result = await generateText({
    model: resolveModel(),
    system: `你是信息提炼助手。请从文本中提取和“内容改写成多平台文案”最相关的信息。
只输出纯文本要点，不要 JSON，不要多余说明。`,
    prompt: `这是第 ${index + 1}/${total} 段内容，请提炼 5 条以内要点：
${chunk}`,
  })

  return result.text.trim()
}

async function summarizeLongContext(pageText: string): Promise<string> {
  const chunks = splitIntoChunks(pageText)
  if (chunks.length <= 1) return chunks[0] ?? ''

  const partialSummaries = await Promise.all(
    chunks.map((chunk, index) => summarizeChunk(chunk, index, chunks.length)),
  )

  const merged = partialSummaries
    .map((summary, idx) => `段落 ${idx + 1} 要点：\n${summary}`)
    .join('\n\n')

  const finalResult = await generateText({
    model: resolveModel(),
    system: `你是总结助手。请将多段要点整合成适合文案创作的最终摘要。
输出格式：
1) 核心主题
2) 关键事实（3-6条）
3) 可传播观点（2-4条）
仅输出纯文本。`,
    prompt: merged,
  })

  return finalResult.text.trim()
}

function tryParseJson(raw: string): unknown | null {
  try {
    return JSON.parse(extractJsonText(raw))
  } catch {
    return null
  }
}

export const socialMediaAgent = async (
  prompt: string,
): Promise<{ data: SocialMediaResult; meta: SocialMediaRunMeta }> => {
  validateProviderConfig()

  const trimmedPrompt = prompt.trim()
  const inputType: 'text' | 'url' = isLikelyUrl(trimmedPrompt) ? 'url' : 'text'

  if (containsProhibitedKeywords(trimmedPrompt)) {
    return {
      data: buildFallbackResult(trimmedPrompt),
      meta: { inputType, usedFallback: true, promptVersion: promptTemplate.version },
    }
  }

  let effectivePrompt = trimmedPrompt

  if (inputType === 'url') {
    try {
      const pageText = await fetchWebPageText(trimmedPrompt)
      const summarizedContext = await summarizeLongContext(pageText)
      effectivePrompt = `用户提供了网页链接：${trimmedPrompt}

以下是网页内容提炼结果（用于降低长文本噪音）：
${summarizedContext}

请基于该摘要生成三平台文案。`
    } catch {
      effectivePrompt = `用户提供了网页链接，但抓取失败：${trimmedPrompt}
请基于链接主题推断并生成三平台文案。`
    }
  }

  const rawText = await generateRawJson(effectivePrompt)
  const firstTry = socialMediaSchema.safeParse(tryParseJson(rawText))
  if (firstTry.success) {
    return {
      data: firstTry.data,
      meta: { inputType, usedFallback: false, promptVersion: promptTemplate.version },
    }
  }

  const repairPrompt = `请仅输出符合目标 schema 的 JSON，修复以下不合规输出：
${rawText}`

  const repairedText = await generateRawJson(effectivePrompt, repairPrompt)
  const secondTry = socialMediaSchema.safeParse(tryParseJson(repairedText))
  if (secondTry.success) {
    return {
      data: secondTry.data,
      meta: { inputType, usedFallback: false, promptVersion: promptTemplate.version },
    }
  }

  return {
    data: buildFallbackResult(trimmedPrompt),
    meta: { inputType, usedFallback: true, promptVersion: promptTemplate.version },
  }
}