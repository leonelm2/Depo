import {
  RECEPCION_ESTADO_LABEL,
  RECEPCION_ESTADO_STYLE,
} from './RemitoModalAndPrint'

export function RecepcionListTable({ loading, recepciones, verDetalle }) {
  if (loading) {
    return <div className="sv-empty-state">Buscando envíos pendientes...</div>
  }
  if (recepciones.length === 0) {
    return <div className="sv-empty-state">No hay licitaciones pendientes de recepción.</div>
  }

  return (
    <table>
      <thead>
        <tr style={{ background: '#f8fafc' }}>
          <th>ID</th>
          <th>AÑO LICITACIÓN</th>
          <th>TÍTULO / MOTIVO</th>
          <th>PROVEEDOR(ES)</th>
          <th>FECHA ENVÍO</th>
          <th>ESTADO</th>
          <th style={{ textAlign: 'right' }}>ACCIONES</th>
        </tr>
      </thead>
      <tbody>
        {recepciones.map(r => (
          <tr key={r.id} style={r.estado === 'completada' ? { background: '#f8fafc' } : undefined}>
            <td>#{r.id}</td>
            <td style={{ fontWeight: 700 }}>{r.anio}</td>
            <td>{r.titulo_display || r.motivo || r.titulo || `Licitación Anual ${r.anio}`}</td>
            <td>{r.proveedores || 'Sin proveedor asignado'}</td>
            <td>{new Date(r.fecha_publicacion).toLocaleString()}</td>
            <td>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  padding: '4px 10px',
                  borderRadius: 999,
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  ...(RECEPCION_ESTADO_STYLE[r.estado] || {
                    background: '#e2e8f0',
                    color: '#334155',
                    border: '1px solid #cbd5e1'
                  })
                }}
              >
                {RECEPCION_ESTADO_LABEL[r.estado] || r.estado}
              </span>
            </td>
            <td style={{ textAlign: 'right' }}>
              <button onClick={() => verDetalle(r.id)}>📦 Recibir Mercadería</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function RecepcionIngresoTable({
  detalle,
  ingresos,
  danioFiles,
  handleQtyChange,
  handleDamagedQtyChange,
  handleDamageObsChange,
  handleDamageFilesChange,
  handleExpiryChange,
  isMaster = false,
}) {
  return (
    <div className="recepcion-table-wrap">
      <table className="recepcion-table">
        <thead>
          <tr>
            <th>PRODUCTO</th>
            <th>PROVEEDOR</th>
            <th style={{ textAlign: 'center' }}>TOTAL ADJUDICADO</th>
            <th style={{ textAlign: 'center' }}>YA RECIBIDO</th>
            <th style={{ textAlign: 'center', width: 140 }}>CANT. A INGRESAR</th>
            <th style={{ textAlign: 'center', width: 140 }}>CANT. DAÑADA</th>
            <th style={{ width: 320 }}>OBSERVACIÓN / ADJUNTOS POR DAÑO</th>
            <th style={{ textAlign: 'center', width: 180 }}>FECHA VENCIMIENTO</th>
          </tr>
        </thead>
        <tbody>
          {detalle.items.map(item => {
            const yaRecibido = detalle.recibidos?.find(r => r.producto?.trim().toLowerCase() === item.producto?.trim().toLowerCase())?.total_recibida || 0
            const pendiente = Number(item.cantidad_total) - Number(yaRecibido)
            const currentIngreso = ingresos[item.producto_id] || {}
            
            return (
              <tr key={item.producto_id}>
                <td>
                  <div style={{ fontWeight: 600 }}>{item.producto}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{item.unidad_medida}</div>
                </td>
                <td>
                  <div style={{ fontSize: '0.85rem' }}>{item.proveedor_nombre || 'Sin proveedor asignado'}</div>
                </td>
                <td style={{ textAlign: 'center' }}>{item.cantidad_total}</td>
                <td style={{ textAlign: 'center', color: yaRecibido > 0 ? 'var(--primary)' : 'var(--muted)' }}>
                  {yaRecibido}
                </td>
                <td style={{ textAlign: 'center' }}>
                  {pendiente <= 0 ? (
                    <span style={{ color: 'green', fontWeight: 700 }}>✅ Completo</span>
                  ) : (
                    <input 
                      type="number"
                      min="0"
                      max={pendiente}
                      placeholder={`Faltan ${pendiente}`}
                      value={currentIngreso.cantidad || ''}
                      onChange={e => handleQtyChange(item.producto_id, e.target.value)}
                      disabled={isMaster}
                      style={{ textAlign: 'center', fontWeight: 700, borderColor: currentIngreso.cantidad ? 'var(--primary)' : '#cbd5e1' }}
                    />
                  )}
                </td>
                <td style={{ textAlign: 'center' }}>
                  {pendiente > 0 && (
                    <input
                      type="number"
                      min="0"
                      max={pendiente}
                      placeholder="0"
                      value={currentIngreso.cantidad_danada || ''}
                      onChange={e => handleDamagedQtyChange(item.producto_id, e.target.value)}
                      disabled={isMaster}
                      style={{ textAlign: 'center', fontWeight: 700, borderColor: currentIngreso.cantidad_danada ? 'var(--orange)' : '#cbd5e1' }}
                    />
                  )}
                </td>
                <td>
                  {Number(currentIngreso.cantidad_danada || 0) > 0 ? (
                    <div className="recepcion-danio-box">
                      <div className="recepcion-field-label">
                        Observación del daño
                      </div>
                      <textarea
                        rows={2}
                        placeholder="Describa el daño del producto"
                        value={currentIngreso.obs_danio || ''}
                        onChange={e => handleDamageObsChange(item.producto_id, e.target.value)}
                        className="recepcion-textarea"
                      />
                      <div className="recepcion-field-label">
                        Adjuntar imágenes
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={e => handleDamageFilesChange(item.producto_id, e.target.files)}
                        className="recepcion-file"
                      />
                      {(danioFiles[item.producto_id] || []).length > 0 && (
                        <div className="recepcion-files-list">
                          {(danioFiles[item.producto_id] || []).map((f, idx) => (
                            <div key={`${item.producto_id}-${idx}`}>• {f.name}</div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <span className="recepcion-muted-hint">Se habilita al cargar cantidad dañada</span>
                  )}
                </td>
                <td style={{ textAlign: 'center' }}>
                  {pendiente > 0 && (
                    <input 
                      type="date"
                      value={currentIngreso.fecha_vencimiento || ''}
                      onChange={e => handleExpiryChange(item.producto_id, e.target.value)}
                      disabled={isMaster}
                      style={{ fontSize: '0.85rem', padding: '6px' }}
                    />
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
