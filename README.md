# AI Agent Helper

一个用于练手 Agent 开发的项目：输入想法或网页链接，输出小红书/知乎/微博三平台文案。

## Tech Stack

- Frontend: Vue 3 + TypeScript + Element Plus + Vite
- Backend: Nitro (H3)
- AI SDK: Vercel AI SDK + `@ai-sdk/openai` + `@ai-sdk/anthropic`
- Validation: Zod

## Features

- 结构化 JSON 输出（Zod 校验 + 修复重试）
- URL 输入自动抓取网页并做长上下文摘要（map-reduce）
- Agentic UI：过程步骤、可编辑草稿、渲染/JSON 双视图
- 质量兜底：敏感词拦截、失败降级输出、后端请求日志

## Prerequisites

- Node.js >= 20（推荐 22/25）
- 可用的大模型接口（二选一或都配置）：
  - Azure OpenAI
  - OpenAI-compatible（推荐用于阿里 Qwen 兼容接口）
  - Anthropic-compatible（例如阿里）

## Environment

复制环境变量模板：

```bash
cp .env.example .env
```

可配置项：

- `AI_PROVIDER`：`azure_openai` / `openai_compatible` / `anthropic`
- `PROMPT_VERSION`：`v1` / `v2`
- `AZURE_OPENAI_BASE_URL` / `AZURE_OPENAI_API_KEY` / `AZURE_OPENAI_MODEL`
- `OPENAI_COMPAT_BASE_URL` / `OPENAI_COMPAT_API_KEY` / `OPENAI_COMPAT_MODEL`
- `ANTHROPIC_BASE_URL` / `ANTHROPIC_AUTH_TOKEN` / `ANTHROPIC_MODEL`

排查接口失败时，可在 `.env` 设置 `AGENT_DEBUG=1` 后重启 `npm run dev`：每次请求会在服务端打印当前 provider、各 baseURL 提示（不含密钥）及错误详情。

推荐配置示例：

```bash
# 方案 A: Azure OpenAI
AI_PROVIDER=azure_openai
AZURE_OPENAI_BASE_URL=https://<your-resource>.openai.azure.com/openai/v1
AZURE_OPENAI_API_KEY=<your-api-key>
AZURE_OPENAI_MODEL=<your-deployment-name>
```

```bash
# 方案 B: OpenAI-compatible（例如 DashScope Qwen）
AI_PROVIDER=openai_compatible
OPENAI_COMPAT_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
OPENAI_COMPAT_API_KEY=<your-api-key>
OPENAI_COMPAT_MODEL=qwen3-next-80b-a3b-thinking
```

## Development

```bash
npm install
npm run dev
```

- 前端默认在 `http://localhost:5173`
- Nitro API 默认在 `http://localhost:3000`
- Vite 已配置 `/api` 代理到 Nitro

## Build

```bash
npm run build
```

该命令会同时构建：
- 前端静态资源（Vite）
- 后端服务产物（Nitro）

## Run Production Server

```bash
npm run start:server
```

或直接：

```bash
node .output/server/index.mjs
```

## API

- `GET /api/health`
  - 返回当前 provider 配置健康状态（`ok/issues`）与安全配置快照（不含密钥）
- `GET /api/prompts`
  - 返回当前可用的 Prompt 模板版本列表（用于 A/B 对比）
- `POST /api/chat`
  - Vercel AI SDK UI 流式聊天接口，供前端 `useChat`/`Chat` 使用
- `POST /api/generate`
  - body: `{ "prompt": "你的想法或URL" }`
  - response: `{ "data": { ... }, "meta": { "inputType": "text|url", "usedFallback": boolean, "promptVersion": "v1|v2" } }`

## 常见问题排查

- `502 Bad Gateway`：通常是前端代理和 Nitro 端口不一致。当前默认应为 `5173 -> 3000`。
- 配置不生效：请确认修改的是 `.env`，不是 `.env.example`。修改后必须重启 `npm run dev`。
- Azure 报 `deployment does not exist`：`AZURE_OPENAI_MODEL` 需要填写真实 deployment 名，而不是占位值。
- OpenAI-compatible 报 `Not Found`：请使用兼容入口（例如 `https://dashscope.aliyuncs.com/compatible-mode/v1`），不要使用 `.../api/v2/apps/...` 路径。
- Anthropic 报 `/messages Not support`：说明当前网关不支持 Anthropic messages API，需要更换支持 Anthropic 标准接口的 endpoint。
- 排障建议：临时设置 `AGENT_DEBUG=1`，可在服务端日志查看 provider、baseURL 提示和错误详情（不含密钥）。
