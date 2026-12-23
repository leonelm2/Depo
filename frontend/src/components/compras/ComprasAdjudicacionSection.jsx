import { ESTADO_BADGE, formatCurrency } from './comprasUtils'

export default function ComprasAdjudicacionSection({
  selectedLicitacion,
  saving,
  handleEnviarADeposito,
  handleReabrir,
  licitacionesActivas,
  selectedLicitacionId,
  setSelectedLicitacionId,
  loading,
  adjudicacion,
  formByProduct,
  handleFormChange,
  proveedores,
  handleGuardarAdjudicacion,
  licitacionesHistoricas,
  historialExpandido,
  toggleHistorialDetalle,
  isMaster,
}) {
  return (
    <section className="card" style={{ padding: 18, minHeight: 'calc(100vh - 220px)', width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
        <h3 style={{ margin: 0 }}>Licitaciones para adjudicar y enviar</h3>
        {selectedLicitacion?.id && !isMaster && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {selectedLicitacion.estado === 'adjudicada' && (
              <button className="primary" onClick={handleEnviarADeposito} disabled={saving}>
                {saving ? 'Enviando...' : '📦 Enviar a depósito'}
              </button>
            )}
            {!['en_deposito', 'completada'].includes(selectedLicitacion.estado) && (
              <button className="secondary" onClick={handleReabrir}>
                🗑 Eliminar licitación
              </button>
            )}
          </div>
        )}
      </div>

      {licitacionesActivas.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 420px) 1fr', gap: 12, alignItems: 'end', marginBottom: 16 }}>
          <div>
            <label>Licitación activa</label>
            <select value={selectedLicitacionId} onChange={(e) => setSelectedLicitacionId(e.target.value)}>
              {licitacionesActivas.map((licitacion) => (
                <option key={licitacion.id} value={licitacion.id}>
                  [{licitacion.tipo || 'anual'}] #{licitacion.id} - {licitacion.titulo || licitacion.motivo || `Licitación ${licitacion.id}`} - {licitacion.estado}
                </option>
              ))}
            </select>
          </div>
          {selectedLicitacion && (
            <div style={{ padding: 12, borderRadius: 8, border: '1px solid #e2e8f0', background: '#f8fafc' }}>
              <strong>{selectedLicitacion.titulo || selectedLicitacion.motivo || `Licitación #${selectedLicitacion.id}`}</strong>
              <div style={{ color: 'var(--muted)', marginTop: 4 }}>
                Tipo: {selectedLicitacion.tipo || 'anual'}
              </div>
              <div style={{ color: 'var(--muted)', marginTop: 4 }}>
                Estado: <span className={`badge badge-${ESTADO_BADGE[selectedLicitacion.estado] || 'pendiente'}`}>{selectedLicitacion.estado}</span>
              </div>
              <div style={{ color: 'var(--muted)', marginTop: 4 }}>
                Fecha: {selectedLicitacion.fecha_publicacion ? new Date(selectedLicitacion.fecha_publicacion).toLocaleString('es-AR') : '-'}
              </div>
            </div>
          )}
        </div>
      )}

      {!licitacionesActivas.length ? (
        <div className="sv-empty-state" style={{ marginTop: 20 }}>
          <span style={{ fontSize: '2.5rem', display: 'block', marginBottom: 12 }}>🔒</span>
          <strong style={{ display: 'block', marginBottom: 5, fontSize: '1.2rem', color: '#334155' }}>Sin licitaciones activas</strong>
          <p style={{ color: 'var(--muted)', margin: 0 }}>Las licitaciones enviadas a depósito salen de esta bandeja y quedan disponibles en el historial de abajo.</p>
        </div>
      ) : (
        <>
          <p style={{ marginTop: 0, color: 'var(--muted)' }}>
            Selecciona una licitación, adjudica proveedor ganador y registra el precio real. Luego podrás enviarla al depósito por separado.
          </p>

          {loading ? (
            <div className="sv-empty-state">Cargando adjudicacion...</div>
          ) : adjudicacion.length === 0 ? (
            <div className="sv-empty-state">No hay productos disponibles para adjudicar.</div>
          ) : (
            <>
              <table style={{ marginBottom: 14 }}>
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Cantidad total</th>
                    <th>Proveedor ganador</th>
                    <th>Precio anterior</th>
                    <th>Precio real</th>
                  </tr>
                </thead>
                <tbody>
                  {adjudicacion.map((item) => {
                    const form = formByProduct[String(item.producto_id)] || {}
                    return (
                      <tr key={item.producto_id}>
                        <td>
                          <div style={{ fontWeight: 700 }}>{item.producto}</div>
                          <div style={{ color: 'var(--muted)', fontSize: '0.84rem' }}>{item.unidad_medida}</div>
                        </td>
                        <td>{item.cantidad_total}</td>
                        <td style={{ minWidth: 220 }}>
                          <select
                            value={form.proveedor_id || ''}
                            onChange={(e) => handleFormChange(String(item.producto_id), 'proveedor_id', e.target.value)}
                            disabled={isMaster}
                          >
                            <option value="">Seleccionar proveedor</option>
                            {proveedores.map((proveedor) => (
                              <option key={proveedor.id} value={proveedor.id}>{proveedor.nombre}</option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <div>{formatCurrency(item.precio_anterior)}</div>
                          <div style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>
                            {item.anio_referencia ? `Licitacion ${item.anio_referencia}` : 'Sin historial'}
                          </div>
                        </td>
                        <td style={{ minWidth: 160 }}>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={form.precio_compra_real || ''}
                            onChange={(e) => handleFormChange(String(item.producto_id), 'precio_compra_real', e.target.value)}
                            disabled={isMaster}
                            placeholder="0,00"
                          />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              {!isMaster && (
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button onClick={handleGuardarAdjudicacion} disabled={saving}>
                    {saving ? 'Guardando...' : 'Guardar adjudicacion'}
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}

      <div style={{ marginTop: 28, borderTop: '1px solid #e2e8f0', paddingTop: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
          <h3 style={{ margin: 0 }}>Historial de licitaciones</h3>
          <span style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
            Incluye adjudicadas y enviadas a depósito con su detalle de compra.
          </span>
        </div>

        {!licitacionesHistoricas.length ? (
          <div className="sv-empty-state">Todavía no hay licitaciones en historial.</div>
        ) : (
          <div style={{ display: 'grid', gap: 16 }}>
            {licitacionesHistoricas.map((licitacion) => {
              const expanded = Boolean(historialExpandido[licitacion.id])
              const detalleCount = licitacion.detalle?.length || 0
              return (
                <section key={`hist-${licitacion.id}`} style={{ border: '1px solid #e2e8f0', borderRadius: 12, background: '#fff', padding: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '1rem' }}>
                        #{licitacion.id} {licitacion.titulo || licitacion.motivo || `Licitación ${licitacion.id}`}
                      </div>
                      <div style={{ color: 'var(--muted)', fontSize: '0.9rem', marginTop: 4 }}>
                        Tipo: {licitacion.tipo || 'anual'} | Año: {licitacion.anio} | Creador: {licitacion.creador || 'Sin dato'}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div>
                        <span className={`badge badge-${ESTADO_BADGE[licitacion.estado] || 'pendiente'}`}>{licitacion.estado}</span>
                      </div>
                      <div style={{ color: 'var(--muted)', fontSize: '0.84rem', marginTop: 6 }}>
                        Publicada: {licitacion.fecha_publicacion ? new Date(licitacion.fecha_publicacion).toLocaleString('es-AR') : '-'}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, marginBottom: 14 }}>
                    <div style={{ padding: 10, borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                      <div style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>Productos</div>
                      <div style={{ fontWeight: 800 }}>{licitacion.total_items_snapshot || 0}</div>
                    </div>
                    <div style={{ padding: 10, borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                      <div style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>Monto estimado</div>
                      <div style={{ fontWeight: 800 }}>{formatCurrency(licitacion.monto_estimado)}</div>
                    </div>
                    <div style={{ padding: 10, borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                      <div style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>Total recibido</div>
                      <div style={{ fontWeight: 800 }}>{licitacion.total_recibido}</div>
                    </div>
                    <div style={{ padding: 10, borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                      <div style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>Último movimiento</div>
                      <div style={{ fontWeight: 800, fontSize: '0.9rem' }}>
                        {licitacion.ultima_recepcion ? new Date(licitacion.ultima_recepcion).toLocaleString('es-AR') : (licitacion.adjudicada_at ? new Date(licitacion.adjudicada_at).toLocaleString('es-AR') : '-')}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: expanded ? 12 : 0, flexWrap: 'wrap' }}>
                    <div style={{ color: 'var(--muted)', fontSize: '0.92rem' }}>
                      {detalleCount} producto{detalleCount === 1 ? '' : 's'} adjudicado{detalleCount === 1 ? '' : 's'}
                    </div>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => toggleHistorialDetalle(licitacion.id)}
                      style={{ minHeight: 'auto', padding: '8px 14px' }}
                    >
                      {expanded ? 'Ocultar productos' : 'Ver productos'}
                    </button>
                  </div>

                  {!licitacion.detalle?.length ? (
                    <div style={{ color: 'var(--muted)' }}>Sin detalle adjudicado registrado.</div>
                  ) : expanded ? (
                    <table style={{ marginBottom: 0 }}>
                      <thead>
                        <tr style={{ background: '#f8fafc' }}>
                          <th>Producto</th>
                          <th style={{ textAlign: 'center' }}>Cantidad</th>
                          <th>Proveedor</th>
                          <th style={{ textAlign: 'right' }}>Precio</th>
                          <th style={{ textAlign: 'right' }}>Subtotal</th>
                          <th style={{ textAlign: 'center' }}>Recibido</th>
                        </tr>
                      </thead>
                      <tbody>
                        {licitacion.detalle.map((item) => (
                          <tr key={`hist-item-${licitacion.id}-${item.producto_id}`}>
                            <td>
                              <div style={{ fontWeight: 700 }}>{item.producto}</div>
                              <div style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>{item.unidad_medida}</div>
                            </td>
                            <td style={{ textAlign: 'center' }}>{item.cantidad_adjudicada}</td>
                            <td>{item.proveedor_nombre || '-'}</td>
                            <td style={{ textAlign: 'right' }}>{formatCurrency(item.precio_compra_real)}</td>
                            <td style={{ textAlign: 'right' }}>{formatCurrency(item.subtotal_estimado)}</td>
                            <td style={{ textAlign: 'center' }}>{item.cantidad_recibida}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : null}
                </section>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
