import Modal from '../ui/Modal'

export default function DirectivoPedidosModals({
  modalOpen,
  setModalOpen,
  tab,
  handleCreate,
  form,
  setForm,
  kits,
  kitSeleccionado,
  cantidadKits,
  kitAsignado,
  pedidoACancelar,
  setPedidoACancelar,
  cancelando,
  confirmarCancelar,
}) {
  return (
    <>
      {/* Modal nuevo pedido */}
      {modalOpen && (
        <div
          className="custom-modal-overlay"
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}
          onClick={e => { if (e.target === e.currentTarget) setModalOpen(false) }}
        >
          <div className="custom-modal-sheet custom-modal-body" style={{ background: '#f9fafb', padding: 24, borderRadius: 10, width: 'min(760px, 100%)', maxHeight: '90dvh', overflowY: 'auto' }}>
            <h3 style={{ marginTop: 0 }}>
              Nueva {tab === 'anual' ? 'Solicitud Anual' : 'Solicitud de Refuerzos'}
            </h3>
            <form onSubmit={handleCreate} className="grid">
              {tab === 'anual' ? (
                <>
                  <div>
                    <label>Kit</label>
                    <select value={form.kit_id} onChange={e => setForm({ ...form, kit_id: e.target.value })} required>
                      <option value="">Seleccionar kit...</option>
                      {kits.map(k => (
                        <option key={k.id} value={k.id}>{k.nombre}</option>
                      ))}
                    </select>
                  </div>
                  {kitSeleccionado && (
                    <div className="msg show" style={{ gridColumn: '1 / -1', marginBottom: 0, background: '#eff6ff', color: '#1e3a8a', border: '1px solid #93c5fd' }}>
                      <strong>{kitSeleccionado.nombre}</strong>
                      <div style={{ marginTop: 8 }}>
                        <b>Detalle de productos del kit:</b>
                        <ul style={{ margin: 0, paddingLeft: 18 }}>
                          {(kitSeleccionado.items || []).map((item) => (
                            <li key={`${kitSeleccionado.id}-${item.producto_id}`}>
                              {item.producto_nombre}: {Number(item.cantidad) * cantidadKits} {item.unidad_medida || 'unidad'}
                            </li>
                          ))}
                        </ul>
                        {kitSeleccionado.cantidad_alumnos && (
                          <div style={{ marginTop: 6 }}>
                            <b>Cantidad de alumnos para este kit:</b> {kitSeleccionado.cantidad_alumnos}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  <div>
                    <label>Cantidad de kits</label>
                    <input type="number" value={form.cantidad} onChange={e => setForm({ ...form, cantidad: e.target.value })} placeholder="0" min="1" required />
                  </div>
                </>
              ) : (
                <>
                  <div className="msg show" style={{ gridColumn: '1 / -1', marginBottom: 0, background: '#ecfeff', color: '#155e75', border: '1px solid #67e8f9' }}>
                    Vas a solicitar <b>productos individuales</b> del kit asignado a tu escuela.
                  </div>

                  {!kitAsignado ? (
                    <div className="msg show msg-error" style={{ gridColumn: '1 / -1' }}>
                      Tu escuela no tiene kit asignado. Contactá al director de área.
                    </div>
                  ) : (
                    <div style={{ gridColumn: '1 / -1' }}>
                      <div style={{ fontWeight: 700, marginBottom: 8 }}>{kitAsignado.nombre}</div>
                      {(kitAsignado.items || []).length === 0 ? (
                        <div className="msg show msg-error">
                          El kit asignado no tiene productos configurados.
                        </div>
                      ) : (
                        <div className="refuerzo-item-grid">
                          {(kitAsignado.items || []).map((item) => (
                            <div key={`${kitAsignado.id}-${item.producto_id}`} style={{ display: 'contents' }}>
                              <div style={{ padding: '10px 12px', border: '1px solid var(--border)', borderRadius: 8, background: '#fff' }}>
                                <div style={{ fontWeight: 600 }}>{item.producto_nombre}</div>
                                <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
                                  Unidad: {item.unidad_medida || 'unidad'}
                                </div>
                              </div>
                              <div>
                                <label style={{ display: 'block' }}>Cantidad</label>
                                <input
                                  type="number"
                                  min="0"
                                  placeholder="0"
                                  value={form.items?.[String(item.producto_id)] ?? ''}
                                  onChange={(e) => {
                                    const value = e.target.value
                                    setForm((prev) => ({
                                      ...prev,
                                      items: {
                                        ...(prev.items || {}),
                                        [String(item.producto_id)]: value
                                      }
                                    }))
                                  }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
              <div style={{ gridColumn: '1 / -1' }}>
                <label>Notas</label>
                <textarea
                  value={form.notas}
                  onChange={e => setForm({ ...form, notas: e.target.value })}
                  placeholder="Observaciones del pedido"
                  rows={4}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', fontFamily: 'inherit', fontSize: '0.9rem', resize: 'vertical' }}
                />
              </div>
              <div className="mobile-stack" style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="secondary" onClick={() => { setModalOpen(false); setForm({ kit_id: '', cantidad: '1', notas: '', items: {} }) }}>
                  Cancelar
                </button>
                <button type="submit">Crear solicitud</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de confirmación para cancelar pedido (Doble check) */}
      <Modal
        isOpen={Boolean(pedidoACancelar)}
        onClose={() => {
          if (!cancelando) setPedidoACancelar(null)
        }}
        title="Confirmar cancelación de pedido"
        maxWidth={480}
      >
        {pedidoACancelar && (
          <div>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 16 }}>
              <div
                style={{
                  fontSize: '1.5rem',
                  background: '#fee2e2',
                  color: '#dc2626',
                  borderRadius: '50%',
                  width: 44,
                  height: 44,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                ⚠️
              </div>
              <div>
                <p style={{ margin: '0 0 6px 0', fontSize: '1.05rem', fontWeight: 600, color: '#111827' }}>
                  ¿Está seguro que desea cancelar este pedido?
                </p>
                <p style={{ margin: 0, fontSize: '0.875rem', color: '#64748b', lineHeight: 1.45 }}>
                  Esta acción anulará la solicitud y no podrá ser procesada por el supervisor.
                </p>
              </div>
            </div>

            <div
              style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 8,
                padding: '12px 16px',
                marginBottom: 20,
                fontSize: '0.9rem',
                display: 'flex',
                flexDirection: 'column',
                gap: 6
              }}
            >
              <div><strong>Nº de Solicitud:</strong> #{pedidoACancelar.id}</div>
              <div><strong>Tipo:</strong> {(pedidoACancelar.tipo || 'anual') === 'refuerzo' ? 'Solicitud de Refuerzo' : 'Solicitud Anual'}</div>
              <div><strong>Producto / Kit:</strong> {pedidoACancelar.producto_nombre || '-'}</div>
              <div><strong>Cantidad:</strong> {pedidoACancelar.cantidad}</div>
              {pedidoACancelar.notas && (
                <div style={{ color: '#64748b', fontStyle: 'italic', marginTop: 2 }}>
                  <strong>Notas:</strong> "{pedidoACancelar.notas}"
                </div>
              )}
            </div>

            <div className="mobile-stack" style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="secondary"
                disabled={cancelando}
                onClick={() => setPedidoACancelar(null)}
                style={{ margin: 0 }}
              >
                No, mantener pedido
              </button>
              <button
                type="button"
                className="sv-btn-rechazar"
                disabled={cancelando}
                onClick={confirmarCancelar}
                style={{
                  margin: 0,
                  padding: '9px 18px',
                  background: '#dc2626',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 6,
                  fontWeight: 600,
                  cursor: cancelando ? 'not-allowed' : 'pointer',
                  opacity: cancelando ? 0.7 : 1
                }}
              >
                {cancelando ? 'Cancelando...' : 'Sí, cancelar pedido'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  )
}
