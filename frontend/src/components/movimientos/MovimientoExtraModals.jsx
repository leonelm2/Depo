import ActionIcon from '../ui/ActionIcon'
import RetirarPedidoAnual from '../RetirarPedidoAnual'
import { printMovimiento } from '../../utils/printHelpers'
import { formatFechaCorta } from './movimientosHelpers'

export function RetirarPedidoModal({
  retirarPedidoModalOpen,
  setRetirarPedidoModalOpen,
  loadMovimientos,
  loadProductos,
}) {
  if (!retirarPedidoModalOpen) return null

  return (
    <div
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
        if (e.target === e.currentTarget) setRetirarPedidoModalOpen(false)
      }}
    >
      <div style={{ background: '#f9fafb', padding: 24, borderRadius: 10, width: 'min(980px, 100%)', maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3>Retirar Pedido Anual</h3>
          <button
            type="button"
            className="secondary"
            onClick={() => setRetirarPedidoModalOpen(false)}
            style={{ margin: 0, padding: '6px 12px' }}
          >
            ✕ Cerrar
          </button>
        </div>
        <RetirarPedidoAnual
          onSuccess={() => {
            setRetirarPedidoModalOpen(false)
            loadMovimientos()
            loadProductos()
          }}
          onCancel={() => setRetirarPedidoModalOpen(false)}
        />
      </div>
    </div>
  )
}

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
  instituciones,
}) {
  if (!detalleModalOpen || !detalleData) return null

  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100 }}
      onClick={e => { if (e.target === e.currentTarget) setDetalleModalOpen(false) }}
    >
      <div style={{ background: '#fff', padding: 20, borderRadius: 8, width: 'min(720px, 100%)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>Detalle del Movimiento</h3>
          <button type="button" className="secondary" onClick={() => setDetalleModalOpen(false)}>✕ Cerrar</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
          <div><strong>Proveedor:</strong><div>{detalleData.proveedor || '-'}</div></div>
          <div><strong>Depósito:</strong><div>{detalleData.deposito || '-'}</div></div>
          <div style={{ gridColumn: '1 / -1' }}><strong>Institución / Cargo (Recibe):</strong><div>{detalleData.institucion || '-'}</div></div>
          {detalleData.fecha_pedido && (
            <div><strong>Fecha de Creación del Pedido:</strong><div>{formatFechaCorta(detalleData.fecha_pedido)}</div></div>
          )}
          {detalleData.fecha_salida_camion && (
            <div><strong>Fecha Salida del Camión:</strong><div>{formatFechaCorta(detalleData.fecha_salida_camion)}</div></div>
          )}
        </div>
        <div>
          <h4 style={{ marginTop: 0 }}>Productos</h4>
          <ul>
            {detalleData.productos.map((p, idx) => (
              <li key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, paddingBottom: 8, borderBottom: '1px solid #eee' }}>
                <span>{p.producto_nombre || '-'} — Cantidad: {p.cantidad}</span>
                <button type="button" className="secondary" onClick={() => printMovimiento(p, instituciones)} style={{ width: 'auto', margin: 0, padding: '4px 10px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <ActionIcon name="imprimir" size={14} />
                  Imprimir este producto
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
