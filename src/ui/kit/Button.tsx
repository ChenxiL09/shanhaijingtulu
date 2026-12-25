import type { ButtonHTMLAttributes } from 'react'

type Tone = 'Primary' | 'Accent' | 'Secondary' | 'Ghost' | 'Icon' | 'Danger'
type Props = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; ready?: boolean }

// Danger is used for the final action in a confirmation dialog.
export function Button({ tone = 'Secondary', ready, className = '', ...props }: Props) {
  return (
    <button
      type="button"
      {...props}
      className={'kit-btn ' + className}
      data-tone={tone}
      data-ready={ready || undefined}
    />
  )
}
