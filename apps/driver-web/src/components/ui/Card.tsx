import React, { HTMLAttributes } from 'react'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  className?: string
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={`rounded-xl border border-gray-100 bg-white shadow-soft ${className || ''}`}
        {...props}
      />
    )
  }
)
Card.displayName = 'Card'
