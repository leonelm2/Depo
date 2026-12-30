export function DespachoLoteModal({
  loteDespachoModal,
  setLoteDespachoModal,
  fechaDespachoReal,
  setFechaDespachoReal,
  obsDespacho,
  setObsDespacho,
  savingEnvio,
  handleConfirmarDespachoLote,
}) {
  if (!loteDespachoModal) return null

  return (
    <div className="custom-modal-overlay" style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex',
      alignItems: 'center', justifyContent: 'center', padding: 20
    }}>
      <div className="custom-modal-sheet custom-modal-body" style={{
        background: '#fff', borderRadius: 12, width: '100%', maxWidth: 520,
        maxHeight: '90dvh', overflowY: 'auto',
        padding: 24, boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)'
      }}>
        <h3 style={{ marginTop: 0, borderBottom: '2px solid #0284c7', paddingBottom: 10, color: '#0284c7' }}>
          🚚 Confirmar Despacho de Camión - Lote #{loteDespachoModal.lote_id}
        </h3>
        <p style={{ fontSize: '0.9rem', color: 'var(--muted)' }}>
          Ingresa la fecha real en que salió el camión del depósito (permite indicar fechas anteriores como un domingo).
        </p>

        <div style={{ marginBottom: 16 }}>
          <label style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>Fecha Real de Salida del Camión:</label>
          <input
            type="date"
            value={fechaDespachoReal}
            onChange={(e) => setFechaDespachoReal(e.target.value)}
            style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1', fontSize: '1rem' }}
          />
          <span style={{ fontSize: '0.8rem', color: 'var(--muted)', display: 'block', marginTop: 4 }}>
            📅 Fecha de registro en sistema: {new Date().toLocaleDateString('es-AR')} {new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>

        <div style={{ marginBottom: 20 }}>
          <label style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>Observaciones de Despacho (Opcional):</label>
          <textarea
            rows={3}
            value={obsDespacho}
            onChange={(e) => setObsDespacho(e.target.value)}
            placeholder="Ej: Chofer Juan Pérez, Patente AA123BB..."
            style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
          />
        </div>

        <div className="mobile-stack" style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
          <button type="button" className="secondary" onClick={() => setLoteDespachoModal(null)} disabled={savingEnvio}>
            Cancelar
          </button>
          <button type="button" className="primary" style={{ background: '#0284c7', borderColor: '#0284c7' }} onClick={handleConfirmarDespachoLote} disabled={savingEnvio}>
            {savingEnvio ? 'Despachando...' : '🚚 Confirmar Despacho'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function ResultadoEntregaModal({
  loteResultadoModal,
  setLoteResultadoModal,
  resultadoTipo,
  setResultadoTipo,
  loteItemsResultado,
  itemsDanosMap,
  setItemsDanosMap,
  observacionesResultado,
  setObservacionesResultado,
  savingEnvio,
  handleGuardarResultadoEntrega,
}) {
  if (!loteResultadoModal) return null

  return (
    <div className="custom-modal-overlay" style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex',
      alignItems: 'center', justifyContent: 'center', padding: 20
    }}>
      <div className="custom-modal-sheet custom-modal-body" style={{
        background: '#fff', borderRadius: 12, width: '100%', maxWidth: 780,
        maxHeight: '90dvh', overflowY: 'auto', padding: 24, boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)'
      }}>
        <h3 style={{ marginTop: 0, borderBottom: '2px solid var(--primary)', paddingBottom: 10 }}>
          Registrar Resultado de Entrega en Escuela - Lote #{loteResultadoModal.lote_id}
        </h3>
        <p style={{ fontSize: '0.9rem', color: 'var(--muted)' }}>
          Departamento: {loteResultadoModal.departamento} | Depósito: {loteResultadoModal.deposito_nombre || '-'}
        </p>

        <div style={{ marginBottom: 16 }}>
          <label style={{ fontWeight: 600, display: 'block', marginBottom: 8 }}>Resultado final del viaje:</label>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <label style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '10px 14px', borderRadius: 8,
              border: '2px solid ' + (resultadoTipo === 'exitosa' ? '#16a34a' : '#e2e8f0'),
              background: resultadoTipo === 'exitosa' ? '#f0fdf4' : '#fff', cursor: 'pointer'
            }}>
              <input type="radio" name="resTipo" value="exitosa" checked={resultadoTipo === 'exitosa'} onChange={(e) => setResultadoTipo(e.target.value)} />
              <span style={{ fontWeight: 600, color: '#15803d' }}>🟢 Entrega Exitosa (Sin Problemas)</span>
            </label>

            <label style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '10px 14px', borderRadius: 8,
              border: '2px solid ' + (resultadoTipo === 'rotura' ? '#dc2626' : '#e2e8f0'),
              background: resultadoTipo === 'rotura' ? '#fef2f2' : '#fff', cursor: 'pointer'
            }}>
              <input type="radio" name="resTipo" value="rotura" checked={resultadoTipo === 'rotura'} onChange={(e) => setResultadoTipo(e.target.value)} />
              <span style={{ fontWeight: 600, color: '#b91c1c' }}>🟡 Entrega con Roturas (Generar Vale)</span>
            </label>

            <label style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '10px 14px', borderRadius: 8,
              border: '2px solid ' + (resultadoTipo === 'retorno_deposito' ? '#9333ea' : '#e2e8f0'),
              background: resultadoTipo === 'retorno_deposito' ? '#faf5ff' : '#fff', cursor: 'pointer'
            }}>
              <input type="radio" name="resTipo" value="retorno_deposito" checked={resultadoTipo === 'retorno_deposito'} onChange={(e) => setResultadoTipo(e.target.value)} />
              <span style={{ fontWeight: 600, color: '#7e22ce' }}>🔴 Sin Recepción (Retorno a Depósito)</span>
            </label>
          </div>
        </div>

        {resultadoTipo === 'retorno_deposito' && (
          <div style={{ background: '#faf5ff', border: '1px solid #c084fc', padding: 12, borderRadius: 8, color: '#6b21a8', marginBottom: 16 }}>
            <strong>ℹ️ Retorno al depósito:</strong> Al confirmar esta opción, la totalidad de la mercadería retornará al stock central del depósito de origen y la cuota asignada a la escuela se mantendrá intacta para un próximo envío.
          </div>
        )}

        {resultadoTipo === 'rotura' && (
          <div style={{ marginBottom: 16 }}>
            <h4 style={{ color: '#b91c1c', marginBottom: 8 }}>Detalle de productos y mercadería dañada</h4>
            <p style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: 0 }}>
              Indica las cantidades recibidas efectivamente por la escuela y las cantidades dañadas en el camino. Se generará un Vale de Reposición por los daños.
            </p>

            {loteItemsResultado.map(inst => (
              <div key={inst.id_institucion} style={{ border: '1px solid #fee2e2', borderRadius: 8, padding: 12, marginBottom: 12, background: '#fff5f5' }}>
                <strong style={{ fontSize: '0.95rem' }}>{inst.institucion_nombre}</strong>
                <div className="table-scroll-wrap">
                <table style={{ marginTop: 8, marginBottom: 0 }}>
                  <thead>
                    <tr style={{ background: '#fee2e2' }}>
                      <th>Producto</th>
                      <th style={{ textAlign: 'center', width: 90 }}>Planificada</th>
                      <th style={{ textAlign: 'center', width: 110 }}>Recibida OK</th>
                      <th style={{ textAlign: 'center', width: 110 }}>Dañada</th>
                      <th>Motivo de daño</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(inst.items || []).map(item => {
                      const key = `${inst.id_institucion}:${item.id_producto}`
                      const currentData = itemsDanosMap[key] || {}
                      return (
                        <tr key={key}>
                          <td style={{ fontWeight: 600 }}>{item.producto_nombre}</td>
                          <td style={{ textAlign: 'center' }}>{item.cantidad_planificada}</td>
                          <td style={{ textAlign: 'center' }}>
                            <input
                              type="number"
                              min="0"
                              max={item.cantidad_planificada}
                              value={currentData.cantidad_recibida ?? item.cantidad_planificada}
                              onChange={(e) => {
                                const rec = Number(e.target.value)
                                const dan = Math.max(0, item.cantidad_planificada - rec)
                                setItemsDanosMap(prev => ({
                                  ...prev,
                                  [key]: { ...prev[key], cantidad_recibida: rec, cantidad_danada: dan }
                                }))
                              }}
                              style={{ width: 80, textAlign: 'center', padding: '4px 6px' }}
                            />
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <input
                              type="number"
                              min="0"
                              max={item.cantidad_planificada}
                              value={currentData.cantidad_danada ?? 0}
                              onChange={(e) => {
                                const dan = Number(e.target.value)
                                const rec = Math.max(0, item.cantidad_planificada - dan)
                                setItemsDanosMap(prev => ({
                                  ...prev,
                                  [key]: { ...prev[key], cantidad_danada: dan, cantidad_recibida: rec }
                                }))
                              }}
                              style={{ width: 80, textAlign: 'center', padding: '4px 6px', color: '#b91c1c', fontWeight: 700 }}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              placeholder="Ej: Embalaje roto / Moja..."
                              value={currentData.motivo_danio || ''}
                              onChange={(e) => {
                                const val = e.target.value
                                setItemsDanosMap(prev => ({
                                  ...prev,
                                  [key]: { ...prev[key], motivo_danio: val }
                                }))
                              }}
                              style={{ width: '100%', padding: '4px 8px', fontSize: '0.85rem' }}
                            />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                </div>
              </div>
            ))}
          </div>
        )}

        <div style={{ marginBottom: 16 }}>
          <label style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>Observaciones generales / Justificación:</label>
          <textarea
            rows={3}
            value={observacionesResultado}
            onChange={(e) => setObservacionesResultado(e.target.value)}
            placeholder="Escriba cualquier detalle u observación relevante sobre la entrega..."
            style={{ width: '100%', padding: 10, borderRadius: 8, borderColor: '#cbd5e1' }}
          />
        </div>

        <div className="mobile-stack" style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
          <button type="button" className="secondary" onClick={() => setLoteResultadoModal(null)} disabled={savingEnvio}>
            Cancelar
          </button>
          <button type="button" className="primary" onClick={handleGuardarResultadoEntrega} disabled={savingEnvio}>
            {savingEnvio ? 'Guardando...' : 'Confirmar y Finalizar Entrega'}
          </button>
        </div>
      </div>
    </div>
  )
}
