import type { HTMLAttributes, PropsWithChildren } from 'react'
import { Button } from './Button'
import { X } from '../InkIcons'
export { Button }

type Box = HTMLAttributes<HTMLDivElement>
export function Panel({ className = '', children, close, ...props }: Box & { close?: () => void }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      className={'modal ' + className}
      onClick={(e) => e.stopPropagation()}
      {...props}
    >
      {close && (
        <Button tone="Icon" className="close" aria-label="关闭" onClick={close}>
          <X />
        </Button>
      )}
      {children}
    </div>
  )
}
export function Dialog({ children }: PropsWithChildren) {
  return (
    <Panel role="alertdialog" className="kit-dialog">
      {children}
    </Panel>
  )
}
export function Drawer({ className = '', ...props }: Box) {
  return <div role="region" className={'kit-drawer ' + className} {...props} />
}
export const holdTime = 350
export function Tooltip({ children }: PropsWithChildren) {
  return (
    <span role="tooltip" className="tip">
      {children}
    </span>
  )
}
export function Tabs({ className = '', ...props }: Box) {
  return <div role="group" className={'tabs ' + className} {...props} />
}
export function Toast({ children }: PropsWithChildren) {
  return (
    <div role="status" className="toast">
      {children}
    </div>
  )
}
export function Badge({ children, className }: PropsWithChildren<{ className: string }>) {
  return <span className={'kit-badge ' + className}>{children}</span>
}
export function Chip({ children, className = '' }: PropsWithChildren<{ className?: string }>) {
  return <span className={'kit-chip ' + className}>{children}</span>
}

export function ProgressCapsule({ hp, max, loss = 0 }: { hp: number; max: number; loss?: number }) {
  const ratio = (value: number) => 'scaleX(' + Math.max(0, Math.min(1, value / Math.max(max, 1))) + ')'
  return (
    <div
      className={'gauge' + (hp <= max * 0.3 ? ' danger' : '')}
      role="meter"
      aria-label="气运"
      aria-valuenow={hp}
      aria-valuemin={0}
      aria-valuemax={max}
    >
      <b style={{ transform: ratio(hp) }} />
      <div style={{ transform: ratio(hp) }} />
      <i style={{ transform: ratio(hp - loss) }} />
    </div>
  )
}
