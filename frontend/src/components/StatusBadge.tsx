import clsx from 'clsx';

const statusConfig = {
  pending:    { label: 'Pending',    dot: 'bg-ink-300',    classes: 'bg-surface-100 text-ink-600'    },
  processing: { label: 'Processing', dot: 'bg-amber-500',  classes: 'bg-amber-50 text-amber-700'     },
  completed:  { label: 'Completed',  dot: 'bg-emerald-500', classes: 'bg-emerald-50 text-emerald-700' },
  failed:     { label: 'Failed',     dot: 'bg-red-500',    classes: 'bg-red-50 text-red-600'         },
  queued:     { label: 'Queued',     dot: 'bg-blue-500',   classes: 'bg-blue-50 text-blue-700'       },
} as const;

type Status = keyof typeof statusConfig;

interface Props {
  status: string;
  size?: 'sm' | 'md';
}

export function StatusBadge({ status, size = 'sm' }: Props) {
  const key = status as Status;
  const cfg = statusConfig[key] ?? statusConfig.pending;

  return (
    <span
      className={clsx(
        'badge font-medium',
        cfg.classes,
        size === 'sm' ? 'text-xs' : 'text-sm px-3 py-1.5',
      )}
    >
      <span
        className={clsx(
          'rounded-full shrink-0',
          cfg.dot,
          size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2',
          key === 'processing' && 'animate-pulse',
        )}
      />
      {cfg.label}
    </span>
  );
}
