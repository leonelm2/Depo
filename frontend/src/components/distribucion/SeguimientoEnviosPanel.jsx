import ActionIcon from '../ui/ActionIcon'

export function renderBadgeEstadoLote(estado) {
  const value = String(estado || '').toLowerCase()
  if (value === 'armado') return <span className="badge" style={{ background: '#fef3c7', color: '#92400e', fontWeight: 600 }}>📦 Armado</span>
  if (value === 'despachado' || value === 'en_transito') return <span className="badge" style={{ background: '#e0f2fe', color: '#0c4a6e', fontWeight: 600 }}>🚚 Despachado</span>
  if (value === 'entregado' || value === 'recibido_total') return <span className="badge" style={{ background: '#dcfce7', color: '#166534', fontWeight: 600 }}>✅ Entregado</span>
  if (value === 'con_rotura' || value === 'con_reclamos') return <span className="badge" style={{ background: '#fee2e2', color: '#991b1b', fontWeight: 600 }}>⚠️ Con Rotura</span>
  if (value === 'retorno_deposito' || value === 'devuelto') return <span className="badge" style={{ background: '#f3e8ff', color: '#6b21a8', fontWeight: 600 }}>↩️ Retorno a Depósito</span>
  if (value === 'parcialmente_recibido') return <span className="badge" style={{ background: '#fef3c7', color: '#92400e' }}>Parcial</span>
  return <span className="badge" style={{ background: '#f8fafc', color: '#334155' }}>{estado}</span>
}

export default function SeguimientoEnviosPanel({
  resumenSeguimiento,
  loadingSeguimiento,
  seguimientoEnvio,
  verDetalleSeguimiento,
  setLoteDespachoModal,
  setFechaDespachoReal,
  setObsDespacho,
  savingEnvio,
  abrirModalResultado,
  handlePrintLote,
  detalleSeguimiento,
  setDetalleSeguimiento,
  isMaster,
}) {
  return (
    <section style={{ marginTop: 18, borderTop: '1px solid #e2e8f0', paddingTop: 16 }}>
      <h4 style={{ margin: '0 0 8px 0' }}>Seguimiento y Acciones de Envíos</h4>
      <p style={{ marginTop: 0, color: 'var(--muted)' }}>
        Gestiona el ciclo de vida del envío: Armado 📦 → Despachado 🚚 → Entrega en Escuela 🏫 (Exitosa / Rotura / Retorno).
      </p>

      {resumenSeguimiento && (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
          <span className="badge" style={{ background: '#f8fafc', color: '#334155' }}>Lotes: {resumenSeguimiento.total_lotes || 0}</span>
          <span className="badge" style={{ background: '#fef3c7', color: '#92400e' }}>Armados: {resumenSeguimiento.armados || 0}</span>
          <span className="badge" style={{ background: '#e0f2fe', color: '#0c4a6e' }}>Despachados / En tránsito: {resumenSeguimiento.despachados || 0}</span>
          <span className="badge" style={{ background: '#dcfce7', color: '#166534' }}>Entregados: {resumenSeguimiento.entregados || 0}</span>
          <span className="badge" style={{ background: '#fee2e2', color: '#991b1b' }}>Con Rotura: {resumenSeguimiento.con_rotura || 0}</span>
          <span className="badge" style={{ background: '#f3e8ff', color: '#6b21a8' }}>Retorno a Depósito: {resumenSeguimiento.retorno_deposito || 0}</span>
        </div>
      )}

      {loadingSeguimiento ? (
        <div className="sv-empty-state">Cargando seguimiento...</div>
      ) : seguimientoEnvio.length === 0 ? (
        <div className="sv-empty-state">Todavía no hay lotes de envío registrados.</div>
      ) : (
        <table>
          <thead>
            <tr style={{ background: '#f8fafc' }}>
              <th>LOTE</th>
              <th>DEPARTAMENTO</th>
              <th>DEPÓSITO</th>
              <th style={{ textAlign: 'center' }}>SALIDA CAMIÓN / REGISTRO</th>
              <th style={{ textAlign: 'center' }}>INSTITUCIONES</th>
              <th style={{ textAlign: 'center' }}>PLANIFICADA</th>
              <th style={{ textAlign: 'center' }}>RECIBIDA</th>
              <th style={{ textAlign: 'center' }}>ESTADO</th>
              <th style={{ textAlign: 'right' }}>ACCIONES</th>
            </tr>
          </thead>
          <tbody>
            {seguimientoEnvio.map((lote) => {
              const st = String(lote.estado_lote).toLowerCase()
              const fRealStr = lote.fecha_despacho_real ? new Date(lote.fecha_despacho_real + 'T00:00:00').toLocaleDateString('es-AR') : null
              const fRegStr = new Date(lote.created_at).toLocaleDateString('es-AR')

              return (
                <tr key={lote.lote_id}>
                  <td style={{ fontWeight: 700 }}>#{lote.lote_id}</td>
                  <td>{lote.departamento || 'SIN_DEPARTAMENTO'}</td>
                  <td>{lote.deposito_nombre || '-'}</td>
                  <td style={{ textAlign: 'center' }}>
                    {fRealStr ? (
                      <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0284c7' }}>
                        🚚 Salida: {fRealStr}
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.82rem', color: '#94a3b8', fontStyle: 'italic' }}>
                        🚚 Sin despachar
                      </div>
                    )}
                    <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                      📝 Reg: {fRegStr}
                    </div>
                  </td>
                  <td style={{ textAlign: 'center' }}>{lote.total_instituciones || 0}</td>
                  <td style={{ textAlign: 'center' }}>{lote.cantidad_planificada_total || 0}</td>
                  <td style={{ textAlign: 'center' }}>{lote.cantidad_recibida_total || 0}</td>
                  <td style={{ textAlign: 'center' }}>{renderBadgeEstadoLote(lote.estado_lote)}</td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                      <button type="button" className="secondary" style={{ padding: '4px 8px', fontSize: '0.8rem' }} onClick={() => verDetalleSeguimiento(lote.lote_id)}>
                        Ver Detalle
                      </button>

                      {st === 'armado' && !isMaster && (
                        <button
                          type="button"
                          className="primary"
                          style={{ padding: '4px 8px', fontSize: '0.8rem', background: '#0284c7', borderColor: '#0284c7' }}
                          onClick={() => {
                            setLoteDespachoModal(lote)
                            setFechaDespachoReal(new Date().toISOString().split('T')[0])
                            setObsDespacho('')
                          }}
                          disabled={savingEnvio}
                        >
                          🚚 Despachar
                        </button>
                      )}

                      {(st === 'despachado' || st === 'en_transito') && !isMaster && (
                        <button
                          type="button"
                          className="primary"
                          style={{ padding: '4px 8px', fontSize: '0.8rem', background: '#16a34a', borderColor: '#16a34a' }}
                          onClick={() => abrirModalResultado(lote)}
                          disabled={savingEnvio}
                        >
                          🏫 Registrar Entrega
                        </button>
                      )}

                      <button
                        type="button"
                        className="secondary"
                        style={{ padding: '4px 10px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        onClick={() => handlePrintLote(lote.lote_id)}
                      >
                        <ActionIcon name="imprimir" size={14} />
                        Comprobante
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      {detalleSeguimiento?.lote && (
        <div style={{ marginTop: 14, border: '1px solid #e2e8f0', borderRadius: 10, padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
            <div>
              <strong>Lote #{detalleSeguimiento.lote.lote_id}</strong>
              <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
                Departamento: {detalleSeguimiento.lote.departamento} | Depósito: {detalleSeguimiento.lote.deposito_nombre || '-'}
              </div>
            </div>
            <button className="secondary" type="button" onClick={() => setDetalleSeguimiento(null)}>Cerrar detalle</button>
          </div>

          {(detalleSeguimiento.instituciones || []).map((institucion) => (
            <div key={institucion.id_institucion} style={{ border: '1px solid #f1f5f9', borderRadius: 8, padding: 10, marginBottom: 10 }}>
              <div style={{ fontWeight: 700 }}>{institucion.institucion_nombre}</div>
              <div style={{ fontSize: '0.82rem', color: 'var(--muted)', marginBottom: 8 }}>CUE: {institucion.cue || '-'}</div>
              <table style={{ marginBottom: 0 }}>
                <thead>
                  <tr style={{ background: '#f8fafc' }}>
                    <th>Producto</th>
                    <th style={{ textAlign: 'center' }}>Planificada</th>
                    <th style={{ textAlign: 'center' }}>Recibida</th>
                    <th style={{ textAlign: 'center' }}>Dañada</th>
                    <th style={{ textAlign: 'center' }}>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {(institucion.items || []).map((item) => (
                    <tr key={item.lote_item_id}>
                      <td>{item.producto_nombre}</td>
                      <td style={{ textAlign: 'center' }}>{item.cantidad_planificada}</td>
                      <td style={{ textAlign: 'center' }}>{item.cantidad_recibida}</td>
                      <td style={{ textAlign: 'center' }}>{item.cantidad_danada || 0}</td>
                      <td style={{ textAlign: 'center' }}>{renderBadgeEstadoLote(item.estado_recepcion)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
