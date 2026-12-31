import React, { HTMLAttributes } from 'react'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  className?: string
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={`rounded-2xl border border-ink-950/8 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${className || ''}`}
        {...props}
      />
    )
  }
)
Card.displayName = 'Card'
