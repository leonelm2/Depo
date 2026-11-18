export const CATEGORIAS_CONSUMO = [
  'Uso en aula',
  'Limpieza y desinfección',
  'Uso administrativo',
  'Pérdida / rotura',
  'Donación',
  'Devolución',
  'Otro',
]

export function formatDate(value, withTime = false) {
  if (!value) return '-'
  const d = new Date(value)
  if (isNaN(d.getTime())) return '-'
  return d.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  })
}

export function ProgressBar({ value, total, color, showText = true }) {
  const pct = total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0
  const barColor = color || (pct >= 100 ? '#16a34a' : '#0284c7')

  return (
    <div style={{ width: '100%' }}>
      <div style={{
        width: '100%',
        height: 6,
        background: '#e2e8f0',
        borderRadius: 999,
        overflow: 'hidden',
        position: 'relative'
      }}>
        <div style={{
          height: '100%',
          width: `${pct}%`,
          background: barColor,
          borderRadius: 999,
          transition: 'width 0.3s ease'
        }} />
      </div>
      {showText && (
        <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 3, display: 'flex', justifyContent: 'space-between' }}>
          <span>{pct}%</span>
          <span>{value} / {total}</span>
        </div>
      )}
    </div>
  )
}
