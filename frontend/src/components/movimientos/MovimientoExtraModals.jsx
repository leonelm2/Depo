import ActionIcon from '../ui/ActionIcon'
import { printMovimiento } from '../../utils/printHelpers'
import { formatFechaCorta } from './movimientosHelpers'

export function FotoBajaModal({ fotoModalUrl, setFotoModalUrl }) {
  if (!fotoModalUrl) return null

  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200 }}
      onClick={() => setFotoModalUrl(null)}
    >
      <div style={{ background: '#fff', padding: 16, borderRadius: 10, maxWidth: '90vw', maxHeight: '90vh' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <strong>Foto de la Baja</strong>
          <button type="button" className="secondary" onClick={() => setFotoModalUrl(null)} style={{ margin: 0, padding: '4px 10px' }}>✕</button>
        </div>
        <img src={fotoModalUrl} alt="Foto de baja" style={{ maxWidth: '80vw', maxHeight: '70vh', objectFit: 'contain', borderRadius: 6 }} />
      </div>
    </div>
  )
}

export function MovimientoDetalleModal({
  detalleModalOpen,
  setDetalleModalOpen,
  detalleData,
  detalleImagenes = [],
  setFotoModalUrl,
  instituciones,
  productos,
  user,
  handleDeleteMovimiento,
  canEdit = false,
  onEdit,
}) {
  if (!detalleModalOpen || !detalleData) return null

  return (
    <div
      className="custom-modal-overlay"
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: 16 }}
      onClick={e => { if (e.target === e.currentTarget) setDetalleModalOpen(false) }}
    >
      <div className="custom-modal-sheet custom-modal-body" style={{ background: '#fff', padding: 20, borderRadius: 8, width: 'min(720px, 100%)', maxHeight: '90dvh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 10 }}>
          <h3 style={{ margin: 0 }}>Detalle del Movimiento</h3>
          <button type="button" className="secondary" onClick={() => setDetalleModalOpen(false)} style={{ width: 'auto', margin: 0, flexShrink: 0 }}>✕ Cerrar</button>
        </div>
        <div className="responsive-grid-2-sm" style={{ marginBottom: 12 }}>
          <div><strong>Proveedor:</strong><div>{detalleData.proveedor || '-'}</div></div>
          <div><strong>Depósito:</strong><div>{detalleData.deposito || '-'}</div></div>
          <div style={{ gridColumn: '1 / -1' }}>
            <strong>{detalleData.dependencia_destino ? 'Dependencia / Responsable Receptor:' : 'Institución / Cargo (Recibe):'}</strong>
            <div>{detalleData.institucion || '-'} {detalleData.cargo_retira ? `— ${detalleData.cargo_retira}` : ''}</div>
          </div>
          {detalleData.fecha_pedido && (
            <div>
              <strong>{detalleData.dependencia_destino ? 'Fecha de Entrega:' : 'Fecha de Creación del Pedido:'}</strong>
              <div>{formatFechaCorta(detalleData.fecha_pedido)}</div>
            </div>
          )}
          {detalleData.fecha_salida_camion && !detalleData.dependencia_destino && (
            <div><strong>Fecha Salida del Camión:</strong><div>{formatFechaCorta(detalleData.fecha_salida_camion)}</div></div>
          )}
        </div>
        {detalleImagenes.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <strong>Foto del ingreso:</strong>
            <div style={{ display: 'flex', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
              {detalleImagenes.map((img, i) => (
                <img
                  key={i}
                  src={img.datos}
                  alt={img.nombre || 'Foto del ingreso'}
                  onClick={() => setFotoModalUrl(img.datos)}
                  style={{ width: 90, height: 90, objectFit: 'cover', borderRadius: 8, border: '1px solid #e2e8f0', cursor: 'zoom-in' }}
                />
              ))}
            </div>
          </div>
        )}
        <div>
          <h4 style={{ marginTop: 0 }}>Productos</h4>
          <ul>
            {detalleData.productos.map((p, idx) => (
              <li key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8, paddingBottom: 8, borderBottom: '1px solid #eee' }}>
                <span>{p.producto_nombre || '-'} — Cantidad: {p.cantidad}</span>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="secondary" onClick={() => printMovimiento(p, instituciones, productos)} style={{ width: 'auto', margin: 0, padding: '4px 10px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <ActionIcon name="imprimir" size={14} />
                    Imprimir
                  </button>
                  {canEdit && onEdit && p.id && (
                    <button type="button" className="secondary" onClick={() => onEdit(p)} style={{ width: 'auto', margin: 0, padding: '4px 10px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: 6, color: '#1d4ed8', borderColor: '#bfdbfe', background: '#eff6ff' }}>
                      ✏️ Editar
                    </button>
                  )}
                  {(user?.role === 'admin' || user?.role === 'superadmin') && user?.role !== 'master' && (
                    <button type="button" onClick={() => handleDeleteMovimiento(p.id)} style={{ width: 'auto', margin: 0, padding: '4px 10px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: 6, background: '#fee2e2', color: '#dc2626', border: '1px solid #fecaca' }}>
                      <ActionIcon name="basura" size={14} />
                      Eliminar
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
