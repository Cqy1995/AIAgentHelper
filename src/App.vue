<script setup lang="ts">
import { Chat } from '@ai-sdk/vue'
import { computed, ref } from 'vue'

type PlatformKey = 'xiaohongshu' | 'zhihu' | 'weibo'
type ViewMode = 'render' | 'json'
type AgentStep = 'idle' | 'fetching' | 'summarizing' | 'writing' | 'done'

type PlatformDraft = {
  title?: string
  content: string
  tags?: string[]
}

type DraftResult = {
  xiaohongshu: PlatformDraft
  zhihu: PlatformDraft
  weibo: PlatformDraft
}

const emptyDrafts: DraftResult = {
  xiaohongshu: { title: '', content: '', tags: [] },
  zhihu: { title: '', content: '' },
  weibo: { content: '' },
}

const inputText = ref('')
const activePlatform = ref<PlatformKey>('xiaohongshu')
const viewMode = ref<ViewMode>('render')
const loading = ref(false)
const errorMessage = ref('')
const agentStep = ref<AgentStep>('idle')

const drafts = ref<DraftResult>({
  xiaohongshu: {
    title: '周末效率翻倍：3 个我真正在用的 AI 小技巧',
    content:
      '用了两周后我发现，真正有用的不是“更聪明的模型”，而是更清晰的输入方式。今天把我的 3 个方法分享给你：\n1) 先写目标，再写限制；\n2) 让 AI 先提问题再输出；\n3) 固定自己的提示词模板。\n收藏这条，直接抄作业！',
    tags: ['#AI工具', '#效率提升', '#自媒体运营'],
  },
  zhihu: {
    title: '为什么多数人用不好 AI：问题不在模型，而在任务拆解',
    content:
      '如果你把 AI 当成“搜索引擎增强版”，产出通常会比较平庸。更有效的方式是把任务拆成：目标、约束、评价标准。\n\n当我们在提示词里显式写出这三项，模型会更容易对齐需求，输出质量也更稳定。',
  },
  weibo: {
    content:
      '别再只问 AI“帮我写一篇文案”了，先把目标和限制写清楚，效果直接翻倍。#AI创作 #内容运营',
  },
})

const history = ref([
  { id: 1, title: 'AI 学习计划灵感', time: '今天 14:20' },
  { id: 2, title: '知乎长文改写', time: '今天 11:05' },
])

const chatInput = ref('')
const streamingChat = new Chat({})

const stepList = computed(() => [
  {
    title: '抓取内容',
    status:
      agentStep.value === 'fetching'
        ? 'process'
        : agentStep.value === 'idle'
          ? 'wait'
          : 'success',
  },
  {
    title: '长文摘要',
    status:
      agentStep.value === 'summarizing'
        ? 'process'
        : agentStep.value === 'idle' || agentStep.value === 'fetching'
          ? 'wait'
          : 'success',
  },
  {
    title: '文案生成',
    status:
      agentStep.value === 'writing'
        ? 'process'
        : agentStep.value === 'done'
          ? 'success'
          : 'wait',
  },
])

const currentDraft = computed(() => drafts.value[activePlatform.value])
const jsonPreview = computed(() => JSON.stringify(drafts.value, null, 2))

const tagSuggestions = computed(() => {
  const content = currentDraft.value.content || ''
  const candidates = ['#AI写作', '#效率提升', '#内容运营', '#自媒体', '#爆款文案']
  return candidates.filter((tag) => !currentDraft.value.tags?.includes(tag) && !content.includes(tag))
})

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const revealDrafts = async (finalDrafts: DraftResult) => {
  drafts.value = JSON.parse(JSON.stringify(emptyDrafts)) as DraftResult
  const order: PlatformKey[] = ['xiaohongshu', 'zhihu', 'weibo']

  for (const key of order) {
    drafts.value[key] = {
      ...finalDrafts[key],
      tags: finalDrafts[key].tags ? [...finalDrafts[key].tags] : undefined,
    }
    await sleep(220)
  }
}

const addTag = (tag: string) => {
  if (activePlatform.value !== 'xiaohongshu') return
  drafts.value.xiaohongshu.tags ??= []
  if (!drafts.value.xiaohongshu.tags.includes(tag)) {
    drafts.value.xiaohongshu.tags.push(tag)
  }
}

const removeTag = (tag: string) => {
  if (activePlatform.value !== 'xiaohongshu') return
  drafts.value.xiaohongshu.tags = (drafts.value.xiaohongshu.tags ?? []).filter((item) => item !== tag)
}

const generateDraft = async () => {
  const prompt = inputText.value.trim()
  if (!prompt) return

  loading.value = true
  errorMessage.value = ''
  agentStep.value = 'fetching'

  const isUrl = /^https?:\/\//i.test(prompt)
  if (isUrl) {
    await sleep(300)
    agentStep.value = 'summarizing'
    await sleep(350)
  }
  agentStep.value = 'writing'

  try {
    const response = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    })

    if (!response.ok) {
      throw new Error(`请求失败: ${response.status}`)
    }

    const result = await response.json()
    await revealDrafts(result.data as DraftResult)
    agentStep.value = 'done'
    history.value.unshift({
      id: Date.now(),
      title: prompt.slice(0, 18),
      time: '刚刚',
    })
  } catch (error) {
    agentStep.value = 'idle'
    errorMessage.value = error instanceof Error ? error.message : '生成失败，请稍后重试'
  } finally {
    loading.value = false
  }
}

const sendStreamingMessage = (event: Event) => {
  event.preventDefault()
  const text = chatInput.value.trim()
  if (!text) return
  streamingChat.sendMessage({ text })
  chatInput.value = ''
}
</script>

<template>
  <div class="page">
    <header class="header">
      <h1>Social Media Agent</h1>
      <p>从一个想法生成多平台文案（小红书 / 知乎 / 微博）</p>
    </header>

    <el-row :gutter="16">
      <el-col :md="8" :sm="24">
        <el-card shadow="never" class="panel">
          <template #header>
            <div class="panel-title">输入区</div>
          </template>
          <el-input
            v-model="inputText"
            type="textarea"
            :rows="8"
            placeholder="输入粗糙想法或粘贴网页链接..."
          />
          <div class="panel-actions">
            <el-button :loading="loading" type="primary" @click="generateDraft">生成草稿</el-button>
          </div>
          <el-steps class="agent-steps" :active="agentStep === 'done' ? 3 : 2" finish-status="success">
            <el-step v-for="step in stepList" :key="step.title" :title="step.title" :status="step.status" />
          </el-steps>
          <el-alert
            v-if="errorMessage"
            class="error-box"
            :title="errorMessage"
            type="error"
            :closable="false"
            show-icon
          />
        </el-card>
      </el-col>

      <el-col :md="10" :sm="24">
        <el-card shadow="never" class="panel">
          <template #header>
            <div class="panel-title panel-header-row">
              <span>动态预览（Agentic UI）</span>
              <el-segmented
                v-model="viewMode"
                :options="[
                  { label: '渲染视图', value: 'render' },
                  { label: 'JSON视图', value: 'json' },
                ]"
              />
            </div>
          </template>
          <el-tabs v-model="activePlatform">
            <el-tab-pane label="小红书" name="xiaohongshu" />
            <el-tab-pane label="知乎" name="zhihu" />
            <el-tab-pane label="微博" name="weibo" />
          </el-tabs>

          <div v-if="viewMode === 'render'" class="preview">
            <el-input
              v-if="activePlatform !== 'weibo'"
              v-model="currentDraft.title"
              class="editor-title"
              placeholder="可编辑标题..."
            />
            <el-input
              v-model="currentDraft.content"
              type="textarea"
              :rows="8"
              class="editor-content"
              placeholder="可编辑正文..."
            />
            <div v-if="activePlatform === 'xiaohongshu'" class="tags">
              <el-tag
                v-for="tag in currentDraft.tags"
                :key="tag"
                round
                closable
                @close="removeTag(tag)"
              >
                {{ tag }}
              </el-tag>
            </div>
            <div v-if="activePlatform === 'xiaohongshu'" class="tag-suggestions">
              <el-text size="small" type="info">推荐标签：</el-text>
              <el-button v-for="tag in tagSuggestions.slice(0, 5)" :key="tag" text @click="addTag(tag)">
                {{ tag }}
              </el-button>
            </div>
          </div>
          <pre v-else class="json-raw">{{ jsonPreview }}</pre>
        </el-card>
      </el-col>

      <el-col :md="6" :sm="24">
        <el-card shadow="never" class="panel">
          <template #header>
            <div class="panel-title">历史记录</div>
          </template>
          <div class="history-list">
            <el-empty v-if="!history.length" description="暂无记录" />
            <div v-for="item in history" :key="item.id" class="history-item">
              <div class="history-title">{{ item.title }}</div>
              <div class="history-time">{{ item.time }}</div>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="never" class="panel json-panel">
      <template #header><div class="panel-title">结构化 JSON 快照</div></template>
      <pre>{{ jsonPreview }}</pre>
    </el-card>

    <el-card shadow="never" class="panel">
      <template #header><div class="panel-title">Streaming Chat（useChat 核心能力）</div></template>

      <div class="chat-box">
        <div
          v-for="(m, index) in streamingChat.messages"
          :key="m.id ? m.id : index"
          class="chat-message"
        >
          <div class="chat-role">{{ m.role === 'user' ? '你' : 'AI' }}</div>
          <div
            v-for="(part, pIndex) in m.parts"
            :key="`${m.id || index}-${part.type}-${pIndex}`"
            class="chat-part"
          >
            <span v-if="part.type === 'text'">{{ part.text }}</span>
          </div>
        </div>
      </div>

      <form class="chat-form" @submit="sendStreamingMessage">
        <el-input v-model="chatInput" placeholder="输入问题，观察流式打字机效果..." />
        <el-button type="primary" native-type="submit">发送</el-button>
      </form>
    </el-card>
  </div>
</template>
