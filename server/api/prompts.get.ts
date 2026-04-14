import { defineEventHandler } from 'h3'
import { listPromptTemplates } from '../../src/api/prompt-templates'

export default defineEventHandler(() => {
  return {
    templates: listPromptTemplates(),
  }
})
