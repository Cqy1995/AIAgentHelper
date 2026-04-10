<script setup lang="ts">
import { computed, ref } from 'vue'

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

const inputText = ref('')
const activePlatform = ref('xiaohongshu')
const loading = ref(false)
const errorMessage = ref('')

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

const currentDraft = computed(() => drafts.value[activePlatform.value as keyof DraftResult])

const jsonPreview = computed(() => JSON.stringify(drafts.value, null, 2))

const generateDraft = async () => {
  const prompt = inputText.value.trim()
  if (!prompt) return

  loading.value = true
  errorMessage.value = ''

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
    drafts.value = result.data
    history.value.unshift({
      id: Date.now(),
      title: prompt.slice(0, 18),
      time: '刚刚',
    })
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '生成失败，请稍后重试'
  } finally {
    loading.value = false
  }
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
            <div class="panel-title">动态预览（Agentic UI）</div>
          </template>
          <el-tabs v-model="activePlatform">
            <el-tab-pane label="小红书" name="xiaohongshu" />
            <el-tab-pane label="知乎" name="zhihu" />
            <el-tab-pane label="微博" name="weibo" />
          </el-tabs>

          <div class="preview">
            <h3 v-if="currentDraft.title">{{ currentDraft.title }}</h3>
            <p class="content">{{ currentDraft.content }}</p>
            <div v-if="currentDraft.tags?.length" class="tags">
              <el-tag v-for="tag in currentDraft.tags" :key="tag" round>{{ tag }}</el-tag>
            </div>
          </div>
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
      <template #header>
        <div class="panel-title">结构化 JSON 预览</div>
      </template>
      <pre>{{ jsonPreview }}</pre>
    </el-card>
  </div>
</template>
