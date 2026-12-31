import React, { ButtonHTMLAttributes } from 'react'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link' | 'primary' | 'success'
  size?: 'default' | 'sm' | 'lg' | 'icon'
  asChild?: boolean
  isLoading?: boolean
}

const variants: Record<string, string> = {
  default: 'bg-ink-100 text-ink-900 hover:bg-ink-200',
  primary: 'bg-ink-950 text-white hover:bg-ink-800',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700',
  destructive: 'bg-red-600 text-white hover:bg-red-700',
  outline: 'border border-ink-950/15 bg-transparent hover:bg-ink-100 text-ink-950',
  secondary: 'bg-ink-950 text-white hover:bg-ink-800',
  ghost: 'hover:bg-ink-100 text-ink-700',
  link: 'underline-offset-4 hover:underline text-ink-950',
}

const sizes: Record<string, string> = {
  default: 'h-10 px-5 py-2 rounded-full',
  sm: 'h-9 rounded-full px-4 text-xs',
  lg: 'h-12 rounded-full px-8 text-base',
  icon: 'h-10 w-10 flex items-center justify-center rounded-full',
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'default', asChild = false, isLoading, children, ...props }, ref) => {
    const Component = asChild ? 'span' : 'button'
    return (
      <Component
        className={`inline-flex items-center justify-center text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none active:scale-[0.98] ${variants[variant]} ${sizes[size]} ${className || ''}`}
        ref={ref as any}
        disabled={isLoading || props.disabled}
        {...props}
      >
        {isLoading && (
          <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        )}
        {children}
      </Component>
    )
  }
)
Button.displayName = 'Button'
