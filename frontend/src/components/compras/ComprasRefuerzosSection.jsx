import ActionIcon from '../ui/ActionIcon'
import { ESTADO_BADGE } from './comprasUtils'

export default function ComprasRefuerzosSection({
  listadoPendienteRefuerzo,
  setShowConfirmPublicar,
  licitacionesRefuerzoActivas,
  loading,
  editQty,
  handleEditQty,
  isMaster,
}) {
  return (
    <section className="card" style={{ padding: 24, minHeight: 'auto', width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h3 style={{ margin: 0 }}>🚨 Refuerzos sin stock</h3>
        {listadoPendienteRefuerzo.length > 0 && !isMaster && (
          <button className="primary" onClick={() => setShowConfirmPublicar(true)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ActionIcon name="agregar" size={15} /> Crear licitación de refuerzo
          </button>
        )}
      </div>

      {licitacionesRefuerzoActivas.length > 0 && (
        <div style={{ marginBottom: 16, padding: 12, border: '1px solid #e2e8f0', borderRadius: 8, background: '#f8fafc' }}>
          <strong style={{ display: 'block', marginBottom: 6 }}>Licitaciones de refuerzo creadas</strong>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {licitacionesRefuerzoActivas.map((licitacion) => (
              <span key={licitacion.id} className={`badge badge-${ESTADO_BADGE[licitacion.estado] || 'pendiente'}`}>
                #{licitacion.id} {licitacion.titulo || licitacion.motivo || `Refuerzo ${licitacion.id}`} - {licitacion.estado}
              </span>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="sv-empty-state">Cargando refuerzos...</div>
      ) : listadoPendienteRefuerzo.length === 0 ? (
        <div className="sv-empty-state">No hay productos de refuerzo sin stock para licitar.</div>
      ) : (
        <table style={{ marginBottom: 0 }}>
          <thead>
            <tr style={{ background: '#f8fafc' }}>
              <th>PRODUCTO</th>
              <th style={{ textAlign: 'center' }}>CANTIDAD REFUERZO</th>
              <th style={{ textAlign: 'center' }}>STOCK ACTUAL</th>
              <th style={{ textAlign: 'center' }}>PEDIDOS</th>
              <th>ESCUELAS</th>
              <th style={{ textAlign: 'center', width: 140 }}>CANT. A LICITAR</th>
            </tr>
          </thead>
          <tbody>
            {listadoPendienteRefuerzo.map((item) => {
              const currentVal = editQty[item.producto_id]
              return (
                <tr key={`refuerzo-${item.producto_id}`}>
                  <td>
                    <div style={{ fontWeight: 700 }}>{item.producto}</div>
                    <div style={{ color: 'var(--muted)', fontSize: '0.84rem' }}>{item.unidad_medida}</div>
                  </td>
                  <td style={{ textAlign: 'center', fontWeight: 700 }}>{item.cantidad_total}</td>
                  <td style={{ textAlign: 'center', color: '#b91c1c', fontWeight: 700 }}>{item.stock_actual}</td>
                  <td style={{ textAlign: 'center' }}>{item.pedidos_origen}</td>
                  <td style={{ color: 'var(--muted)' }}>{item.instituciones}</td>
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="number"
                      min="0"
                      value={currentVal !== undefined ? currentVal : item.cantidad_total}
                      onChange={(e) => handleEditQty(item.producto_id, e.target.value)}
                      disabled={isMaster}
                      style={{ textAlign: 'center', fontWeight: 700, border: '1px solid #94a3b8', borderRadius: '6px', padding: '6px', width: '90px', margin: '0 auto', background: '#f8fafc' }}
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </section>
  )
}
