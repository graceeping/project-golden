import { forwardRef } from 'react'
import { cn } from '@/lib/utils'

type Props = React.InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }

const Input = forwardRef<HTMLInputElement, Props>(({ label, error, className, id, ...props }, ref) => (
  <div className="space-y-1">
    {label && (
      <label htmlFor={id} className="block text-sm font-medium text-black">
        {label}
      </label>
    )}
    <input
      id={id}
      ref={ref}
      className={cn(
        'w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent transition-colors',
        error ? 'border-red-400 bg-red-50' : 'border-tan-300 bg-white',
        className
      )}
      {...props}
    />
    {error && <p className="text-xs text-red-600">{error}</p>}
  </div>
))
Input.displayName = 'Input'

export default Input
