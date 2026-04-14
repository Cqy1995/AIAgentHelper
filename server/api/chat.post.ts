import { convertToModelMessages, streamText, UIMessage } from 'ai'
import { defineEventHandler, readBody } from 'h3'
import { getStreamingSystemPrompt, resolveStreamingModel } from '../../src/api/agent'

type ChatRequest = {
  messages?: UIMessage[]
}

export default defineEventHandler(async (event) => {
  const { messages = [] } = await readBody<ChatRequest>(event)

  const result = streamText({
    model: resolveStreamingModel(),
    system: getStreamingSystemPrompt(),
    messages: await convertToModelMessages(messages),
  })

  return result.toUIMessageStreamResponse()
})
