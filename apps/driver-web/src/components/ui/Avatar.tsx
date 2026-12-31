import React, { HTMLAttributes } from 'react'

interface AvatarProps extends HTMLAttributes<HTMLDivElement> {
  src?: string
  alt?: string
  name?: string
  size?: 'sm' | 'md' | 'lg'
}

export const Avatar = React.forwardRef<HTMLDivElement, AvatarProps>(
  ({ src, alt = '', name = '', size = 'md', className = '', ...props }, ref) => {
    const sizeClasses = {
      sm: 'h-8 w-8 text-xs',
      md: 'h-10 w-10 text-sm',
      lg: 'h-12 w-12 text-base',
    };

    return (
      <div
        ref={ref}
        className={`relative flex shrink-0 overflow-hidden rounded-full bg-ink-950 flex items-center justify-center font-bold text-brand-400 ${sizeClasses[size]} ${className}`}
        {...props}
      >
        {src ? (
          <img src={src} alt={alt} className="aspect-square h-full w-full object-cover" />
        ) : (
          <span>{name.charAt(0).toUpperCase() || 'U'}</span>
        )}
      </div>
    )
  }
)
Avatar.displayName = 'Avatar'
