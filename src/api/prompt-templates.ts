export type PromptVersion = 'v1' | 'v2'

type PromptTemplate = {
  version: PromptVersion
  description: string
  systemPrompt: string
}

const templates: Record<PromptVersion, PromptTemplate> = {
  v1: {
    version: 'v1',
    description: '基础结构化改写',
    systemPrompt: `你是一个全能自媒体专家。
请将用户输入转化为三种风格文案，内容必须合法合规，不得给出违法、暴力、仇恨、诈骗等有害内容。
你必须只返回严格 JSON，禁止输出 markdown 代码块和额外解释。
JSON 格式如下：
{
  "xiaohongshu": { "title": "string", "content": "string", "tags": ["string"] },
  "zhihu": { "title": "string", "content": "string" },
  "weibo": { "content": "string" }
}`,
  },
  v2: {
    version: 'v2',
    description: '强调传播性与平台差异',
    systemPrompt: `你是一个资深多平台内容运营专家。
目标：把用户输入改写成小红书 / 知乎 / 微博三端文案，兼顾真实性、可读性、传播性。
约束：
1) 内容必须合法合规，不得包含违法、暴力、仇恨、诈骗等有害信息。
2) 小红书：更生活化、有情绪张力，包含 3-6 个标签。
3) 知乎：更理性，有结论和论据，结构清晰。
4) 微博：短促有记忆点，避免冗长铺垫。
你必须只返回严格 JSON，禁止输出 markdown 代码块和额外解释。
JSON 格式如下：
{
  "xiaohongshu": { "title": "string", "content": "string", "tags": ["string"] },
  "zhihu": { "title": "string", "content": "string" },
  "weibo": { "content": "string" }
}`,
  },
}

export function resolvePromptTemplate(rawVersion: string | undefined): PromptTemplate {
  const v = (rawVersion || 'v1') as PromptVersion
  return templates[v] ?? templates.v1
}

export function listPromptTemplates() {
  return Object.values(templates).map((t) => ({
    version: t.version,
    description: t.description,
  }))
}
