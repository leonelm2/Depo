import { formatDate } from './MiStockCommon'

export default function MiStockHistorialTab({
  timelineFlujos,
  historialRetiros,
  historialDistribuciones,
  historialConsumos,
  historialFilter,
  setHistorialFilter,
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Filtros */}
      <div style={{
        display: 'flex',
        gap: 6,
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: 8,
        padding: '8px 10px',
        overflowX: 'auto',
      }}>
        {[
          { key: 'todos', label: 'Todos', count: timelineFlujos.length },
          { key: 'retiro', label: 'Retiros de Kit', count: historialRetiros.length },
          { key: 'distribucion', label: 'Recepciones', count: historialDistribuciones.length },
          { key: 'consumo', label: 'Consumos', count: historialConsumos.length },
        ].map((f) => {
          const isSelected = historialFilter === f.key
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => setHistorialFilter(f.key)}
              style={{
                background: isSelected ? '#0f172a' : 'transparent',
                color: isSelected ? '#ffffff' : '#475569',
                border: 'none',
                borderRadius: 6,
                padding: '6px 12px',
                fontSize: '0.82rem',
                fontWeight: isSelected ? 700 : 500,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <span>{f.label}</span>
              <span style={{
                background: isSelected ? 'rgba(255,255,255,0.2)' : '#e2e8f0',
                color: isSelected ? '#ffffff' : '#64748b',
                fontSize: '0.72rem',
                padding: '1px 6px',
                borderRadius: 999,
                fontWeight: 600,
              }}>
                {f.count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Listado */}
      <div style={{
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: 10,
        overflow: 'hidden',
      }}>
        {timelineFlujos.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 16px', color: '#64748b' }}>
            <p style={{ margin: 0, fontSize: '0.88rem' }}>No hay registros en este flujo.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {timelineFlujos.map((item, idx) => (
              <div
                key={item.id}
                style={{
                  padding: '14px 18px',
                  borderBottom: idx === timelineFlujos.length - 1 ? 'none' : '1px solid #f1f5f9',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  flexWrap: 'wrap',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '0.92rem', color: '#0f172a' }}>{item.titulo}</strong>
                    <span style={{
                      background: '#f1f5f9',
                      color: '#475569',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '2px 6px',
                      borderRadius: 4,
                      border: '1px solid #e2e8f0',
                    }}>
                      {item.tipoLabel}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 2 }}>
                    {item.subtitulo}
                  </div>

                  <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {(item.items || []).map((prod, i) => (
                      <div key={i} style={{ fontSize: '0.82rem', color: '#334155' }}>
                        • {prod.nombre}: <strong>{prod.cantidad} {prod.unidad}</strong>
                      </div>
                    ))}
                  </div>

                  {item.detalles && (
                    <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 4 }}>
                      {item.detalles}
                    </div>
                  )}
                </div>

                <div style={{ fontSize: '0.8rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                  {formatDate(item.fecha, true)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
