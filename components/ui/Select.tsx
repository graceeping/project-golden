import { forwardRef } from 'react'
import { cn } from '@/lib/utils'

type Props = React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string; error?: string }

const Select = forwardRef<HTMLSelectElement, Props>(({ label, error, className, id, children, ...props }, ref) => (
  <div className="space-y-1">
    {label && (
      <label htmlFor={id} className="block text-sm font-medium text-black">
        {label}
      </label>
    )}
    <select
      id={id}
      ref={ref}
      className={cn(
        'w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent bg-white transition-colors appearance-none',
        error ? 'border-red-400' : 'border-tan-300',
        className
      )}
      {...props}
    >
      {children}
    </select>
    {error && <p className="text-xs text-red-600">{error}</p>}
  </div>
))
Select.displayName = 'Select'

export default Select
