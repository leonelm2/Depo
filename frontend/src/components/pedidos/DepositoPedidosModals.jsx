import Modal from '../ui/Modal'
import { formatProductoOptionLabel } from './pedidosUtils'

export default function DepositoPedidosModals({
  canCreatePedido,
  createModalOpen,
  setCreateModalOpen,
  handleCreate,
  form,
  setForm,
  productosOrdenados,
  viewingPedido,
  setViewingPedido,
  pedidoACancelar,
  setPedidoACancelar,
  cancelando,
  setCancelando,
  handleAction,
}) {
  return (
    <>
      {canCreatePedido && createModalOpen && (
        <div
          className="custom-modal-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: 16
          }}
          onClick={e => {
            if (e.target === e.currentTarget) {
              setCreateModalOpen(false)
            }
          }}
        >
          <div className="custom-modal-sheet custom-modal-body" style={{ background: '#f9fafb', padding: 24, borderRadius: 10, width: 'min(760px, 100%)', maxHeight: '90dvh', overflowY: 'auto' }}>
            <h3 style={{ marginTop: 0 }}>Nuevo pedido</h3>
            <form onSubmit={handleCreate} className="grid">
              <div>
                <label>Kit</label>
                <select value={form.kit_id} onChange={e => setForm({ ...form, kit_id: e.target.value, producto_id: e.target.value })} required>
                  <option value="">Seleccionar kit...</option>
                  {productosOrdenados.map(p => (
                    <option key={p.id} value={p.id}>{formatProductoOptionLabel(p)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label>Cantidad de kits</label>
                <input type="number" value={form.cantidad} onChange={e => setForm({ ...form, cantidad: e.target.value })} placeholder="0" min="1" required />
              </div>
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
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setCreateModalOpen(false)
                    setForm({ producto_id: '', cantidad: '', notas: '' })
                  }}
                >
                  Cancelar
                </button>
                <button type="submit">Crear pedido</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewingPedido && (
        <div
          className="custom-modal-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: 16
          }}
          onClick={e => {
            if (e.target === e.currentTarget) {
              setViewingPedido(null)
            }
          }}
        >
          <div className="custom-modal-sheet custom-modal-body" style={{ background: '#f9fafb', padding: 24, borderRadius: 10, width: 'min(500px, 100%)', maxHeight: '90dvh', overflowY: 'auto' }}>
            <h3 style={{ marginTop: 0 }}>Detalle del Pedido #{viewingPedido.id}</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div><b>Institución:</b> {viewingPedido.institucion || '-'}</div>
              <div><b>Producto:</b> {viewingPedido.producto_nombre || '-'}</div>
              <div><b>Cantidad:</b> {viewingPedido.cantidad}</div>
              <div><b>Estado:</b> <span className={`badge badge-estado-\${viewingPedido.estado}`}>{viewingPedido.estado}</span></div>
              <div><b>Solicitado por:</b> {viewingPedido.usuario_nombre || '-'}</div>
              <div><b>Fecha:</b> \${new Date(viewingPedido.created_at).toLocaleDateString()}</div>
              <div><b>Notas:</b> {viewingPedido.notas || '-'}</div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20 }}>
              <button className="secondary" onClick={() => setViewingPedido(null)}>Cerrar</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmación para cancelar pedido */}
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
                  Esta acción anulará el pedido.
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
              <div><strong>Nº de Pedido:</strong> #{pedidoACancelar.id}</div>
              <div><strong>Producto:</strong> {pedidoACancelar.producto_nombre || '-'}</div>
              <div><strong>Cantidad:</strong> {pedidoACancelar.cantidad}</div>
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
                onClick={async () => {
                  setCancelando(true)
                  try {
                    await handleAction(pedidoACancelar.id, 'cancelar')
                    setPedidoACancelar(null)
                  } finally {
                    setCancelando(false)
                  }
                }}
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
