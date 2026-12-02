import { useEffect, useRef, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { pushLayer, removeLayer } from '../lib/backstack'

export function useBackLayer(active: boolean, close: () => void) {
  const closeRef = useRef(close)
  closeRef.current = close
  useEffect(() => {
    if (!active) return
    const id = pushLayer(() => closeRef.current())
    return () => removeLayer(id)
  }, [active])
}

export function IconButton({
  icon: Icon,
  label,
  active,
  disabled,
  onClick,
  size = 22,
  className = '',
}: {
  icon: LucideIcon
  label: string
  active?: boolean
  disabled?: boolean
  onClick?: () => void
  size?: number
  className?: string
}) {
  return (
    <button
      type="button"
      className={`ibtn ${active ? 'on' : ''} ${disabled ? 'dim' : ''} ${className}`}
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onClick}
    >
      <Icon size={size} strokeWidth={1.9} />
    </button>
  )
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  onReset,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (v: number) => void
  format?: (v: number) => string
  onReset?: () => void
}) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <label className="field">
      <span className="field-head">
        <span>{label}</span>
        <span className="field-val" onDoubleClick={onReset}>
          {format ? format(value) : value}
        </span>
      </span>
      <input
        type="range"
        className="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ ['--pct' as string]: `${Math.min(100, Math.max(0, pct))}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
        onDoubleClick={onReset}
      />
    </label>
  )
}

export function Toggle({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  disabled?: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      className="toggle"
      onClick={() => onChange(!checked)}
    >
      <span className="toggle-text">
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </span>
      <span className={`switch ${checked ? 'on' : ''}`} aria-hidden="true">
        <i />
      </span>
    </button>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: string; icon?: LucideIcon }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="seg" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={value === o.value ? 'on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.icon && <o.icon size={16} strokeWidth={1.9} />}
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function ActionButton({
  icon: Icon,
  children,
  onClick,
  active,
  disabled,
  tone,
}: {
  icon?: LucideIcon
  children: ReactNode
  onClick?: () => void
  active?: boolean
  disabled?: boolean
  tone?: 'primary' | 'danger'
}) {
  return (
    <button
      type="button"
      className={`abtn ${active ? 'on' : ''} ${tone ?? ''}`}
      disabled={disabled}
      onClick={onClick}
    >
      {Icon && <Icon size={18} strokeWidth={1.9} />}
      <span>{children}</span>
    </button>
  )
}
