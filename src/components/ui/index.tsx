import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-black hover:brightness-110',
  secondary: 'bg-panel2 text-ink hover:bg-line',
  danger: 'bg-danger text-white hover:brightness-110',
  ghost: 'text-muted hover:text-ink hover:bg-panel2',
}

export function Button({
  variant = 'secondary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`min-h-10 rounded-md px-4 py-2 text-sm font-semibold transition disabled:pointer-events-none disabled:opacity-40 ${variants[variant]} ${className}`}
      {...props}
    />
  )
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-xl border border-line bg-panel p-4 ${className}`}>{children}</section>
}

/** Single-choice toggle group. */
export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label?: string
  value: T
  options: { value: T; label: ReactNode }[]
  onChange: (value: T) => void
}) {
  return (
    <div>
      {label && <div className="mb-1 text-xs uppercase tracking-wide text-muted">{label}</div>}
      <div role="group" aria-label={label} className="flex flex-wrap gap-1">
        {options.map((option) => (
          <Button
            key={option.value}
            variant={option.value === value ? 'primary' : 'secondary'}
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  )
}

/** Two-column trainer layout: board on the left, controls on the right; stacks on mobile. */
export function BoardLayout({ board, side }: { board: ReactNode; side: ReactNode }) {
  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,560px)_minmax(260px,1fr)]">
      <div className="mx-auto w-full max-w-[560px]">{board}</div>
      <div className="flex min-w-0 flex-col gap-3">{side}</div>
    </div>
  )
}
