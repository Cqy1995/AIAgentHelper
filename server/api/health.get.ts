import { defineEventHandler } from 'h3'
import { getAgentHealthSnapshot } from '../../src/api/agent'

export default defineEventHandler(() => {
  return getAgentHealthSnapshot()
})
