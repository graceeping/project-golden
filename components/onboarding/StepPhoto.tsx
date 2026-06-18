'use client'

import { useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { OnboardingData } from './types'

type Props = {
  userId: string
  data: OnboardingData
  onUpdate: (patch: Partial<OnboardingData>) => void
  onNext: () => void
}

export default function StepPhoto({ userId, data, onUpdate, onNext }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(data.avatar_url)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > 5 * 1024 * 1024) {
      setError('Photo must be under 5 MB.')
      return
    }
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file.')
      return
    }

    setError(null)
    setUploading(true)

    const ext = file.name.split('.').pop()
    const path = `${userId}/avatar.${ext}`
    const supabase = createClient()

    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(path, file, { upsert: true })

    if (uploadError) {
      setError('Upload failed. Please try again.')
      setUploading(false)
      return
    }

    const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(path)
    const url = urlData.publicUrl
    setPreview(url)
    onUpdate({ avatar_url: url })
    setUploading(false)
  }

  return (
    <div>
      <h2 className="text-xl font-bold text-black mb-1">Add a profile photo</h2>
      <p className="text-tan-600 text-sm mb-6">Help your teammates put a face to a name.</p>

      <div className="flex flex-col items-center gap-4 mb-8">
        <div
          onClick={() => inputRef.current?.click()}
          className="w-28 h-28 rounded-full bg-tan-100 border-2 border-dashed border-tan-300 flex items-center justify-center cursor-pointer overflow-hidden hover:border-gold transition-colors"
        >
          {preview ? (
            <img src={preview} alt="Preview" className="w-full h-full object-cover" />
          ) : (
            <span className="text-4xl text-tan-400">+</span>
          )}
        </div>
        <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="text-sm font-medium text-black underline underline-offset-2 hover:text-tan-700 disabled:opacity-50"
        >
          {uploading ? 'Uploading...' : preview ? 'Change photo' : 'Choose photo'}
        </button>
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onNext}
          disabled={uploading}
          className="flex-1 bg-gold text-black font-semibold py-2.5 rounded-lg text-sm hover:bg-gold-500 transition-colors disabled:opacity-50"
        >
          {preview ? 'Continue' : 'Skip for now'}
        </button>
      </div>
    </div>
  )
}
