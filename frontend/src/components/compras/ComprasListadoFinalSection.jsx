import ActionIcon from '../ui/ActionIcon'
import { ESTADO_BADGE } from './comprasUtils'

export default function ComprasListadoFinalSection({
  listadoPendienteAnual,
  setShowConfirmPublicar,
  licitacionesAnualesActivas,
  loading,
  editQty,
  handleEditQty,
  isMaster,
}) {
  return (
    <section className="card" style={{ padding: 24, minHeight: 'auto', width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h3 style={{ margin: 0 }}>
          📝 Listado Final a Licitar
        </h3>
        {listadoPendienteAnual.length > 0 && !isMaster && (
          <button className="primary" onClick={() => setShowConfirmPublicar(true)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ActionIcon name="agregar" size={15} /> Crear licitación
          </button>
        )}
      </div>

      {licitacionesAnualesActivas.length > 0 && (
        <div style={{ marginBottom: 16, padding: 12, border: '1px solid #e2e8f0', borderRadius: 8, background: '#f8fafc' }}>
          <strong style={{ display: 'block', marginBottom: 6 }}>Licitaciones creadas este año</strong>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {licitacionesAnualesActivas.map((licitacion) => (
              <span key={licitacion.id} className={`badge badge-${ESTADO_BADGE[licitacion.estado] || 'pendiente'}`}>
                #{licitacion.id} {licitacion.titulo || licitacion.motivo || `Licitación ${licitacion.id}`} - {licitacion.estado}
              </span>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="sv-empty-state">Cargando listado...</div>
      ) : listadoPendienteAnual.length === 0 ? (
        <div className="sv-empty-state">No quedan productos pendientes por licitar en el flujo anual.</div>
      ) : (
        <>
          <table style={{ marginBottom: 24 }}>
            <thead>
              <tr style={{ background: '#f8fafc' }}>
                <th>PRODUCTO</th>
                <th style={{ textAlign: 'center' }}>CANTIDAD TOTAL</th>
                <th style={{ textAlign: 'center' }}>STOCK ACTUAL</th>
                <th style={{ textAlign: 'center', width: 140 }}>CANT. A LICITAR</th>
                <th>UNIDAD</th>
              </tr>
            </thead>
            <tbody>
              {listadoPendienteAnual.map((item) => {
                const currentVal = editQty[item.producto_id]
                return (
                  <tr key={item.producto_id}>
                    <td style={{ fontWeight: 600 }}>{item.producto}</td>
                    <td style={{ textAlign: 'center', fontSize: '1.1rem', fontWeight: 700, color: 'var(--muted)' }}>
                      {item.cantidad_total}
                    </td>
                    <td style={{ textAlign: 'center', fontSize: '1.1rem', fontWeight: 700, color: '#ca8a04' }}>
                      {item.stock_actual}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <input
                        type="number"
                        min="0"
                        value={currentVal !== undefined ? currentVal : ''}
                        onChange={(e) => handleEditQty(item.producto_id, e.target.value)}
                        disabled={isMaster}
                        style={{ textAlign: 'center', fontWeight: 700, border: '1px solid #94a3b8', borderRadius: '6px', padding: '6px', width: '90px', margin: '0 auto', background: '#f8fafc' }}
                        title="Editar cantidad a licitar"
                      />
                    </td>
                    <td style={{ color: 'var(--muted)' }}>{item.unidad_medida}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </>
      )}
    </section>
  )
}
