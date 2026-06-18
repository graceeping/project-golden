'use client'

import { useRef, useState } from 'react'

type Props = {
  onSend: (content: string) => Promise<void>
  disabled?: boolean
}

export default function MessageInput({ onSend, disabled }: Props) {
  const [value, setValue] = useState('')
  const [sending, setSending] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  async function handleSend() {
    const trimmed = value.trim()
    if (!trimmed || sending) return
    setSending(true)
    setValue('')
    // Reset height
    if (textareaRef.current) textareaRef.current.style.height = 'auto'
    await onSend(trimmed)
    setSending(false)
    textareaRef.current?.focus()
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  function handleInput() {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`
  }

  return (
    <div className="flex items-end gap-2 p-3 border-t border-tan-100 bg-white">
      <textarea
        ref={textareaRef}
        rows={1}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        onInput={handleInput}
        disabled={disabled || sending}
        placeholder="Message..."
        className="flex-1 resize-none px-3.5 py-2.5 bg-tan-50 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-gold leading-relaxed max-h-[120px] disabled:opacity-50"
      />
      <button
        onClick={handleSend}
        disabled={!value.trim() || sending || disabled}
        className="w-9 h-9 rounded-full bg-gold text-black font-bold text-base flex items-center justify-center hover:bg-gold-500 transition-colors disabled:opacity-30 flex-shrink-0 mb-0.5"
      >
        ↑
      </button>
    </div>
  )
}
