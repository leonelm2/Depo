export default function ZonasDistribucionView({
  detalleZona,
  setDetalleZona,
  loading,
  zonas,
  verDetalleZona,
  saving,
  selectedDeposito,
  setSelectedDeposito,
  depositos,
  totalEscuelasConCarga,
  anioActual,
  entregas,
  handleQtyChange,
  handleConfirmarEgresoMultiple,
  isMaster,
}) {
  if (!detalleZona) {
    if (loading) return <div className="sv-empty-state">Buscando zonas con pendientes...</div>
    if (zonas.length === 0) return <div className="sv-empty-state">No hay zonas con distribución pendiente.</div>

    return (
      <table>
        <thead>
          <tr style={{ background: '#f8fafc' }}>
            <th>ZONA</th>
            <th style={{ textAlign: 'center' }}>ESCUELAS CON PENDIENTE</th>
            <th style={{ textAlign: 'center' }}>PRODUCTOS PENDIENTES</th>
            <th style={{ textAlign: 'center' }}>CANTIDAD TOTAL PENDIENTE</th>
            <th style={{ textAlign: 'right' }}>ACCIONES</th>
          </tr>
        </thead>
        <tbody>
          {zonas.map((z) => (
            <tr key={z.zona_id}>
              <td style={{ fontWeight: 700 }}>{z.zona_nombre}</td>
              <td style={{ textAlign: 'center' }}>{z.escuelas_pendientes}</td>
              <td style={{ textAlign: 'center' }}>{z.productos_pendientes}</td>
              <td style={{ textAlign: 'center' }}>{z.cantidad_pendiente_total}</td>
              <td style={{ textAlign: 'right' }}>
                <button onClick={() => verDetalleZona(z)}>{isMaster ? 'Ver Detalle' : 'Armar Egreso Múltiple'}</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  }

  return (
    <section>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <button className="secondary" onClick={() => setDetalleZona(null)} disabled={saving}>Volver a zonas</button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', maxWidth: '100%' }}>
          <label style={{ fontSize: '0.85rem' }}>Depósito de origen:</label>
          <select
            value={selectedDeposito}
            onChange={(e) => setSelectedDeposito(e.target.value)}
            style={{ padding: '8px 12px', borderRadius: 8, minWidth: 0, width: 'min(260px, 100%)' }}
          >
            {depositos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
          </select>
        </div>
      </div>

      <h3 style={{ borderBottom: '2px solid var(--primary)', paddingBottom: 10, marginBottom: 10 }}>
        Zona: {detalleZona.zona?.nombre}
      </h3>
      <p style={{ marginTop: 0, color: 'var(--muted)' }}>
        Escuelas con carga actual: {totalEscuelasConCarga}. Año operativo: {detalleZona.anio || anioActual}.
      </p>

      {(detalleZona.escuelas || []).map((escuela) => (
        <div key={escuela.id} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 14, marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
            <div>
              <div style={{ fontWeight: 700 }}>{escuela.nombre}</div>
              <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>CUE: {escuela.cue || '-'} | Nivel: {escuela.nivel || '-'}</div>
              <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>Ubicación: {escuela.ubicacion || '-'}</div>
            </div>
            <div style={{ textAlign: 'right', fontSize: '0.85rem', color: 'var(--muted)' }}>
              <div>Productos pendientes: {escuela.productos_pendientes}</div>
              <div>Cantidad pendiente total: {escuela.cantidad_pendiente_total}</div>
            </div>
          </div>

          <div className="table-scroll-wrap">
          <table style={{ marginBottom: 0 }}>
            <thead>
              <tr style={{ background: '#f8fafc' }}>
                <th>Producto</th>
                <th style={{ textAlign: 'center' }}>Adjudicado</th>
                <th style={{ textAlign: 'center' }}>Entregado</th>
                <th style={{ textAlign: 'center' }}>Pendiente</th>
                <th style={{ textAlign: 'center', width: 160 }}>Enviar Ahora</th>
              </tr>
            </thead>
            <tbody>
              {(escuela.items || []).map((item) => {
                const pendiente = Number(item.cantidad_pendiente || 0)
                return (
                  <tr key={`${escuela.id}-${item.id}`}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{item.producto}</div>
                      <div style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>{item.unidad_medida || '-'}</div>
                    </td>
                    <td style={{ textAlign: 'center' }}>{item.cantidad_adjudicada}</td>
                    <td style={{ textAlign: 'center' }}>{item.cantidad_entregada}</td>
                    <td style={{ textAlign: 'center', fontWeight: 700 }}>{pendiente}</td>
                    <td style={{ textAlign: 'center' }}>
                      <input
                        type="number"
                        min="0"
                        max={pendiente}
                        value={entregas[escuela.id]?.[item.id] || ''}
                        placeholder={`0-${pendiente}`}
                        disabled={isMaster}
                        onChange={(e) => handleQtyChange(escuela.id, item.id, e.target.value)}
                        style={{ width: 120, textAlign: 'center' }}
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

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
        <button className="secondary" onClick={() => setDetalleZona(null)} disabled={saving}>Cancelar</button>
        {!isMaster && (
          <button className="primary" onClick={handleConfirmarEgresoMultiple} disabled={saving}>
            {saving ? 'Registrando...' : 'Confirmar Egreso Múltiple'}
          </button>
        )}
      </div>
    </section>
  )
}
