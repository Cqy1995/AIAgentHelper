// src/api/agent.ts
import { generateText } from 'ai'
import { ollama } from 'ai-sdk-ollama'
import { z } from 'zod'
// 这里你可以使用 OpenAI 或 DeepSeek 的 Key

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

const baseSystemPrompt = `你是一个全能自媒体专家。
请将用户输入转化为三种风格的文案。
你必须只返回严格 JSON，禁止输出 markdown 代码块和额外解释。
JSON 格式如下：
{
  "xiaohongshu": { "title": "string", "content": "string", "tags": ["string"] },
  "zhihu": { "title": "string", "content": "string" },
  "weibo": { "content": "string" }
}`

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
  return cleaned.slice(0, 8000)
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
    model: ollama('qwen2.5-coder:32b'),
    system: `${baseSystemPrompt}${extraInstruction ? `\n\n${extraInstruction}` : ''}`,
    prompt,
  })
  return result.text
}

function tryParseJson(raw: string): unknown | null {
  try {
    return JSON.parse(extractJsonText(raw))
  } catch {
    return null
  }
}

export const socialMediaAgent = async (prompt: string): Promise<SocialMediaResult> => {
  const trimmedPrompt = prompt.trim()
  let effectivePrompt = trimmedPrompt

  if (isLikelyUrl(trimmedPrompt)) {
    try {
      const pageText = await fetchWebPageText(trimmedPrompt)
      effectivePrompt = `用户提供了网页链接：${trimmedPrompt}

请先理解以下网页正文，再生成三平台文案：
${pageText}`
    } catch {
      effectivePrompt = `用户提供了网页链接，但抓取失败：${trimmedPrompt}
请基于链接主题推断并生成三平台文案。`
    }
  }

  const rawText = await generateRawJson(effectivePrompt)
  const firstTry = socialMediaSchema.safeParse(tryParseJson(rawText))
  if (firstTry.success) return firstTry.data

  const repairPrompt = `请仅输出符合目标 schema 的 JSON，修复以下不合规输出：
${rawText}`

  const repairedText = await generateRawJson(effectivePrompt, repairPrompt)
  const secondTry = socialMediaSchema.safeParse(tryParseJson(repairedText))
  if (secondTry.success) return secondTry.data

  throw new Error('模型输出无法通过结构化校验，请稍后重试')
}