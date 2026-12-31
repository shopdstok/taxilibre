import React, { InputHTMLAttributes } from 'react'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, ...props }, ref) => {
    return (
      <div className="w-full">
        {label && (
          <label className="block text-sm font-semibold text-ink-700 mb-1.5">
            {label}
          </label>
        )}
        <input
          className={`flex h-12 w-full rounded-xl border ${error ? 'border-red-400' : 'border-ink-200'} bg-white px-4 py-2.5 text-[15px] text-ink-950 placeholder:text-ink-400 transition-all focus:outline-none focus:border-ink-950 focus:ring-4 focus:ring-brand-200/60 disabled:cursor-not-allowed disabled:opacity-50 ${className || ''}`}
          ref={ref}
          {...props}
        />
        {error && (
          <p className="mt-1 text-xs font-medium text-red-600">{error}</p>
        )}
      </div>
    )
  }
)
Input.displayName = 'Input'
