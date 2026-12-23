import { CATEGORIAS_CONSUMO } from './MiStockCommon'

export default function MiStockConsumoTab({
  depositoItems,
  consumos,
  setConsumos,
  savingConsumo,
  handleGuardarConsumo,
  isMaster = false,
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{
        background: '#f8fafc',
        border: '1px solid #e2e8f0',
        borderRadius: 8,
        padding: '12px 16px',
        fontSize: '0.85rem',
        color: '#475569',
      }}>
        Ingresá las cantidades utilizadas en aulas o tareas de la escuela. Las cantidades se descontarán del stock físico actual.
      </div>

      {depositoItems.filter((i) => Number(i.stock_actual) > 0).length === 0 ? (
        <div style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 10,
          padding: '40px 20px',
          textAlign: 'center',
        }}>
          <h3 style={{ margin: '0 0 6px', fontSize: '1.05rem', color: '#0f172a' }}>No hay stock físico disponible</h3>
          <p style={{ margin: 0, color: '#64748b', fontSize: '0.88rem' }}>
            Tu escuela no tiene productos con existencias para registrar consumos en este momento.
          </p>
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {depositoItems
              .filter((i) => Number(i.stock_actual) > 0)
              .map((item) => {
                const val = consumos[item.producto_id] || { cantidad: '', categoria: '', motivo: '' }
                const setField = (f, v) => {
                  setConsumos((prev) => ({
                    ...prev,
                    [item.producto_id]: { ...(prev[item.producto_id] || {}), [f]: v },
                  }))
                }
                const cantNum = Number(val.cantidad || 0)
                const excede = cantNum > Number(item.stock_actual)

                return (
                  <div
                    key={item.producto_id}
                    style={{
                      background: '#ffffff',
                      border: `1px solid ${cantNum > 0 ? (excede ? '#ef4444' : '#0f172a') : '#e2e8f0'}`,
                      borderRadius: 8,
                      padding: '14px 18px',
                      transition: 'border-color 0.15s ease',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>
                          {item.producto_nombre}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                          Disponible: <strong>{item.stock_actual} {item.unidad_medida || 'u.'}</strong>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <label style={{ fontSize: '0.82rem', fontWeight: 600, color: '#475569' }}>
                          Cantidad a usar:
                        </label>
                        <input
                          type="number"
                          min="0"
                          max={item.stock_actual}
                          value={val.cantidad}
                          onChange={(e) => setField('cantidad', e.target.value)}
                          placeholder="0"
                          style={{
                            width: 80,
                            textAlign: 'center',
                            fontWeight: 700,
                            fontSize: '1rem',
                            borderColor: excede ? '#ef4444' : '#cbd5e1',
                          }}
                        />
                      </div>
                    </div>

                    {excede && (
                      <div style={{ color: '#dc2626', fontSize: '0.78rem', fontWeight: 600, marginTop: 6 }}>
                        La cantidad supera el stock disponible ({item.stock_actual})
                      </div>
                    )}

                    {cantNum > 0 && !excede && (
                      <div style={{ display: 'flex', gap: 10, marginTop: 10, flexWrap: 'wrap', borderTop: '1px solid #f1f5f9', paddingTop: 10 }}>
                        <div style={{ flex: 1, minWidth: 180 }}>
                          <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 3 }}>
                            Destino / Área
                          </label>
                          <select
                            value={val.categoria}
                            onChange={(e) => setField('categoria', e.target.value)}
                            style={{ width: '100%', padding: '6px 8px', fontSize: '0.85rem' }}
                          >
                            <option value="">— Seleccionar —</option>
                            {CATEGORIAS_CONSUMO.map((c) => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                          </select>
                        </div>

                        <div style={{ flex: 2, minWidth: 220 }}>
                          <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 3 }}>
                            Motivo / Detalle (opcional)
                          </label>
                          <input
                            type="text"
                            value={val.motivo}
                            onChange={(e) => setField('motivo', e.target.value)}
                            placeholder="Ej: Sala de 5 años, limpieza semanal..."
                            style={{ width: '100%', padding: '6px 8px', fontSize: '0.85rem' }}
                            maxLength={200}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
          </div>

          {/* Resumen */}
          {Object.values(consumos).some((v) => Number(v.cantidad) > 0) && (
            <div style={{
              background: '#f8fafc',
              border: '1px solid #cbd5e1',
              borderRadius: 8,
              padding: '12px 16px',
            }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>
                Resumen del consumo:
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {Object.entries(consumos)
                  .filter(([, v]) => Number(v.cantidad) > 0)
                  .map(([pid, v]) => {
                    const item = depositoItems.find((i) => i.producto_id === Number(pid))
                    return (
                      <div key={pid} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                        <span>{item?.producto_nombre} {v.categoria ? `(${v.categoria})` : ''}</span>
                        <span style={{ fontWeight: 700, color: '#0f172a' }}>
                          -{v.cantidad} {item?.unidad_medida || 'u.'}
                        </span>
                      </div>
                    )
                  })}
              </div>
            </div>
          )}

          {/* Botones */}
          {!isMaster && (
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              className="primary"
              onClick={handleGuardarConsumo}
              disabled={
                savingConsumo ||
                Object.values(consumos).every((v) => Number(v.cantidad) <= 0) ||
                Object.entries(consumos).some(([pid, v]) => {
                  const item = depositoItems.find((i) => i.producto_id === Number(pid))
                  return Number(v.cantidad) > Number(item?.stock_actual || 0)
                })
              }
              style={{ flex: 1, padding: '10px 16px', fontSize: '0.9rem', fontWeight: 700 }}
            >
              {savingConsumo ? 'Guardando...' : 'Confirmar Consumo'}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                const reset = {}
                for (const item of depositoItems) reset[item.producto_id] = { cantidad: '', categoria: '', motivo: '' }
                setConsumos(reset)
              }}
              style={{ padding: '10px 16px', fontSize: '0.85rem' }}
            >
              Limpiar
            </button>
          </div>
          )}
        </>
      )}
    </div>
  )
}
