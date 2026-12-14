import { useChat } from '@ai-sdk/react'
import { useEffect } from 'react'

// T3 acknowledges a queued command immediately. Assistant messages arrive
// independently from T3's projection, including work begun outside Swarm.
export function useThread({ id, api, history, delivered, fail }) {
  const { messages, setMessages, sendMessage, status } = useChat({
    id,
    transport: {
      async sendMessages({ chatId, messages, body }) {
        const text = messages.at(-1).parts.find((part) => part.type === 'text').text
        await api({ ...body, id: chatId, message: text })
        return new ReadableStream({
          start(controller) {
            controller.enqueue({ type: 'data-receipt', data: { action: body.action }, transient: true })
            controller.close()
          },
        })
      },
      async reconnectToStream() {
        return null
      },
    },
    onData(part) {
      if (part.type === 'data-receipt') delivered(part.data.action)
    },
    onError(error) {
      fail(error.message)
    },
  })
  const busy = status === 'submitted' || status === 'streaming'
  useEffect(() => {
    if (!history || busy) return
    setMessages(
      history.messages
        .map(({ role, text, time, run }, index) => ({
          id: [run, time, index].join('-'),
          role,
          metadata: { time, run },
          parts: [{ type: 'text', text: text || '' }],
        }))
        .reverse(),
    )
  }, [history, busy, setMessages])
  return {
    busy,
    send(text, body) {
      if (busy) return
      fail('')
      return sendMessage({ text }, { body })
    },
    messages: messages
      .slice()
      .reverse()
      .map((m) => ({
        ...m.metadata,
        role: m.role,
        text: m.parts
          .filter((p) => p.type === 'text')
          .map((p) => p.text)
          .join(''),
      })),
  }
}
