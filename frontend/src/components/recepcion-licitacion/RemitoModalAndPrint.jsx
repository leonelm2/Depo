import ActionIcon from '../ui/ActionIcon'

export const RECEPCION_ESTADO_LABEL = {
  en_deposito: 'En deposito',
  completada: 'Completada'
}

export const RECEPCION_ESTADO_STYLE = {
  en_deposito: {
    background: '#fff7ed',
    color: '#c2410c',
    border: '1px solid #fdba74'
  },
  completada: {
    background: '#dcfce7',
    color: '#166534',
    border: '1px solid #86efac'
  }
}

export const fileToBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => {
    const raw = typeof reader.result === 'string' ? reader.result : ''
    const b64 = raw.includes(',') ? raw.split(',')[1] : raw
    resolve(b64)
  }
  reader.onerror = reject
  reader.readAsDataURL(file)
})

export function printRemito(remito, detalle) {
  const win = window.open('', '_blank', 'width=800,height=600')
  if (!win) return
  const itemsDanados = remito.items.filter(it => Number(it.cantidad_danada) > 0)
  const rowsHTML = remito.items.map(it => `
      <tr>
        <td>${it.producto_nombre}</td>
        <td>${it.proveedor_nombre || '-'}</td>
        <td style="text-align:center">${it.unidad_medida || '-'}</td>
        <td style="text-align:center">${it.cantidad_recibida}</td>
        <td style="text-align:center;color:${Number(it.cantidad_danada) > 0 ? '#b91c1c' : '#111827'}">${it.cantidad_danada || 0}</td>
        <td style="text-align:center">${it.fecha_vencimiento ? new Date(it.fecha_vencimiento).toLocaleDateString('es-AR') : '-'}</td>
      </tr>`).join('')
  const daniosHTML = itemsDanados.map(it =>
    `<tr><td>${it.producto_nombre}</td><td style="text-align:center">${it.cantidad_danada}</td><td>${it.obs_danio || '-'}</td></tr>`
  ).join('')
  win.document.write(`<!DOCTYPE html><html><head><title>${remito.numero}</title>
      <style>*{box-sizing:border-box;font-family:Arial,sans-serif}body{margin:24px;color:#111827;font-size:13px}
      .header{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #FF8200;padding-bottom:10px;margin-bottom:16px}
      .header-left{display:flex;align-items:center;gap:12px}.header-left img{height:40px}
      table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #d1d5db;padding:8px 10px;text-align:left}th{background:#f3f4f6}
      .meta{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px;font-size:13px}
      .meta div{padding:6px 10px;background:#f8fafc;border-radius:6px}
      .sigs{display:grid;grid-template-columns:1fr 1fr;gap:36px;margin-top:54px}
      .sig{border-top:1px solid #111827;padding-top:8px;text-align:center;font-size:12px}</style></head><body>
      <div class="header">
        <div class="header-left"><img src="/faviconmin.png" alt="Logo"/>
          <div><div style="font-weight:bold;font-size:1.1rem">San Juan Gobierno</div>
          <div style="color:#666">Ministerio de Educación</div></div></div>
        <div style="text-align:right"><div style="font-weight:bold;font-size:1.2rem">${remito.numero}</div>
          <div style="color:#666">Remito de Ingreso</div></div></div>
      <div class="meta">
        <div><strong>Licitación:</strong> ${detalle?.titulo_display || (`Licitación #${detalle?.id} — Año ${detalle?.anio}`)}</div>
        <div><strong>Fecha:</strong> ${new Date(remito.created_at).toLocaleString('es-AR')}</div>
        <div><strong>Depósito:</strong> ${remito.deposito_nombre || '-'}</div>
        <div><strong>Registrado por:</strong> ${remito.usuario_nombre || '-'}</div>
        ${remito.observaciones ? `<div style="grid-column:1/-1"><strong>Observaciones:</strong> ${remito.observaciones}</div>` : ''}
      </div>
      <table><thead><tr><th>Producto</th><th>Proveedor</th><th style="text-align:center">Unidad</th><th style="text-align:center">Cant. Recibida</th><th style="text-align:center">Cant. Dañada</th><th style="text-align:center">Vencimiento</th></tr></thead>
      <tbody>${rowsHTML}</tbody></table>
      ${itemsDanados.length > 0 ? `<h3 style="margin-top:20px">Mercadería Dañada / En Mal Estado</h3>
      <table><thead><tr><th>Producto</th><th style="text-align:center">Cant. Dañada</th><th>Observación</th></tr></thead><tbody>${daniosHTML}</tbody></table>
      <div style="margin-top:6px;font-size:12px;color:#6b7280">Adjuntos fotográficos: ${remito.imagenes?.length || 0}</div>` : ''}
      <div class="sigs"><div class="sig">Firma del Operador</div><div class="sig">Firma y Sello de Autorización</div></div>
    </body></html>`)
  win.document.close()
  win.print()
}

export function RemitosHistorySection({
  remitosLoading,
  remitos,
  openDetalleRemito,
}) {
  return (
    <div style={{ marginTop: 36 }}>
      <h3 style={{ borderBottom: '2px solid #e5e7eb', paddingBottom: 8, marginBottom: 16 }}>
        Historial de Remitos
      </h3>
      {remitosLoading ? (
        <p style={{ color: 'var(--muted)', textAlign: 'center' }}>Cargando remitos...</p>
      ) : remitos.length === 0 ? (
        <p style={{ color: 'var(--muted)', textAlign: 'center' }}>No hay remitos registrados para esta licitación.</p>
      ) : (
        <table>
          <thead>
            <tr style={{ background: '#f8fafc' }}>
              <th>N° REMITO</th>
              <th>FECHA</th>
              <th>DEPÓSITO</th>
              <th>PROVEEDOR</th>
              <th style={{ textAlign: 'center' }}>PRODUCTOS</th>
              <th>REGISTRADO POR</th>
              <th style={{ textAlign: 'center' }}>ACCIONES</th>
            </tr>
          </thead>
          <tbody>
            {remitos.map(r => {
              const proveedores = [...new Set((r.items || []).map(it => it.proveedor_nombre).filter(Boolean))]
              return (
                <tr key={r.id}>
                  <td style={{ fontWeight: 700, color: 'var(--primary)' }}>{r.numero}</td>
                  <td>{new Date(r.created_at).toLocaleString('es-AR')}</td>
                  <td>{r.deposito_nombre || '-'}</td>
                  <td>{proveedores.length > 0 ? proveedores.join(', ') : '-'}</td>
                  <td style={{ textAlign: 'center' }}>{r.items?.length || 0}</td>
                  <td>{r.usuario_nombre || '-'}</td>
                  <td style={{ textAlign: 'center' }}>
                    <button className="secondary" onClick={() => openDetalleRemito(r)} style={{ padding: '4px 10px', fontSize: '0.8rem' }}>
                      Ver detalle
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </div>
  )
}

export function RemitoDetalleModal({
  detalleRemito,
  closeDetalleRemito,
  showFotos,
  setShowFotos,
  viewingImageIndex,
  setViewingImageIndex,
  prevImage,
  nextImage,
  detalle,
}) {
  if (!detalleRemito) return null

  return (
    <div className="recepcion-modal-overlay" onClick={closeDetalleRemito}>
      <div className="recepcion-modal-content recepcion-modal-wide" onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="recepcion-modal-header">
          <div>
            <h3 style={{ margin: 0 }}>Detalle — {detalleRemito.numero}</h3>
            {showFotos && (
              <button
                onClick={() => { setShowFotos(false); setViewingImageIndex(0) }}
                style={{ background: 'none', border: 'none', color: 'var(--orange)', cursor: 'pointer', fontSize: '0.85rem', padding: 0, marginTop: 4 }}
              >
                ← Volver al detalle
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {!showFotos && (
              <button className="secondary" onClick={() => printRemito(detalleRemito, detalle)} style={{ padding: '5px 12px', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <ActionIcon name="imprimir" size={15} />
                Imprimir
              </button>
            )}
            <button className="recepcion-modal-close" onClick={closeDetalleRemito}>✕</button>
          </div>
        </div>

        <div className="recepcion-image-viewer">
          {!showFotos ? (
            /* ── VISTA DETALLE ── */
            <>
              {/* Info general */}
              <div className="recepcion-detalle-info">
                <div className="recepcion-info-item"><span className="recepcion-info-label">Fecha</span><span>{new Date(detalleRemito.created_at).toLocaleString('es-AR')}</span></div>
                <div className="recepcion-info-item"><span className="recepcion-info-label">Depósito</span><span>{detalleRemito.deposito_nombre || '-'}</span></div>
                <div className="recepcion-info-item"><span className="recepcion-info-label">Registrado por</span><span>{detalleRemito.usuario_nombre || '-'}</span></div>
                {detalleRemito.observaciones && (
                  <div className="recepcion-info-item recepcion-info-full"><span className="recepcion-info-label">Observaciones</span><span>{detalleRemito.observaciones}</span></div>
                )}
              </div>

              {/* Tabla de productos */}
              <div style={{ overflowX: 'auto', marginTop: 4 }}>
                <table style={{ width: '100%', fontSize: '0.9rem', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', textAlign: 'left' }}>
                      <th style={{ padding: '8px 10px', fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', fontSize: '0.78rem', borderBottom: '1px solid #e5e7eb' }}>Producto</th>
                      <th style={{ padding: '8px 10px', fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', fontSize: '0.78rem', borderBottom: '1px solid #e5e7eb' }}>Proveedor</th>
                      <th style={{ padding: '8px 10px', fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', fontSize: '0.78rem', borderBottom: '1px solid #e5e7eb', textAlign: 'center' }}>Cant. recibida</th>
                      <th style={{ padding: '8px 10px', fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', fontSize: '0.78rem', borderBottom: '1px solid #e5e7eb', textAlign: 'center' }}>Cant. dañada</th>
                      <th style={{ padding: '8px 10px', fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', fontSize: '0.78rem', borderBottom: '1px solid #e5e7eb' }}>Observación de daño</th>
                      <th style={{ padding: '8px 10px', fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', fontSize: '0.78rem', borderBottom: '1px solid #e5e7eb' }}>Vencimiento</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(detalleRemito.items || []).map((item, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid #f0f0f0' }}>
                        <td style={{ padding: '8px 10px' }}>
                          <div style={{ fontWeight: 500 }}>{item.producto_nombre}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>{item.unidad_medida}</div>
                        </td>
                        <td style={{ padding: '8px 10px', fontSize: '0.85rem' }}>{item.proveedor_nombre || '-'}</td>
                        <td style={{ padding: '8px 10px', textAlign: 'center' }}>{item.cantidad_recibida}</td>
                        <td style={{ padding: '8px 10px', textAlign: 'center' }}>
                          {Number(item.cantidad_danada) > 0 ? (
                            <span style={{ color: '#dc2626', fontWeight: 600 }}>{item.cantidad_danada}</span>
                          ) : '-'}
                        </td>
                        <td style={{ padding: '8px 10px', color: 'var(--muted)', fontSize: '0.85rem' }}>{item.obs_danio || '-'}</td>
                        <td style={{ padding: '8px 10px', fontSize: '0.85rem' }}>{item.fecha_vencimiento ? new Date(item.fecha_vencimiento).toLocaleDateString('es-AR') : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Botón ver fotos */}
              {detalleRemito.imagenes && detalleRemito.imagenes.length > 0 && (
                <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid #e5e7eb' }}>
                  <button
                    className="secondary"
                    onClick={() => { setShowFotos(true); setViewingImageIndex(0) }}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.9rem' }}
                  >
                    <ActionIcon name="foto" size={16} /> Ver fotos de daño ({detalleRemito.imagenes.length})
                  </button>
                </div>
              )}
            </>
          ) : (
            /* ── GALERÍA DE FOTOS ── */
            <>
              <div className="recepcion-image-container">
                <img
                  src={`data:${detalleRemito.imagenes[viewingImageIndex].mime_type || 'image/jpeg'};base64,${detalleRemito.imagenes[viewingImageIndex].datos}`}
                  alt={`Imagen ${viewingImageIndex + 1}`}
                  style={{ maxWidth: '100%', maxHeight: '420px', objectFit: 'contain' }}
                />
              </div>

              <div className="recepcion-image-nav">
                <button className="recepcion-nav-btn" onClick={prevImage} disabled={viewingImageIndex === 0} style={{ opacity: viewingImageIndex === 0 ? 0.5 : 1 }}>← Anterior</button>
                <span style={{ fontSize: '0.9rem', color: 'var(--muted)', minWidth: 100, textAlign: 'center' }}>
                  {viewingImageIndex + 1} de {detalleRemito.imagenes.length}
                </span>
                <button className="recepcion-nav-btn" onClick={nextImage} disabled={viewingImageIndex === detalleRemito.imagenes.length - 1} style={{ opacity: viewingImageIndex === detalleRemito.imagenes.length - 1 ? 0.5 : 1 }}>Siguiente →</button>
              </div>

              <div className="recepcion-image-meta">
                <div className="recepcion-meta-item"><strong>Archivo:</strong> {detalleRemito.imagenes[viewingImageIndex].nombre || 'Sin nombre'}</div>
                <div className="recepcion-meta-item"><strong>Fecha:</strong> {new Date(detalleRemito.imagenes[viewingImageIndex].created_at).toLocaleString('es-AR')}</div>
              </div>

              {detalleRemito.imagenes.length > 1 && (
                <div className="recepcion-thumbnails">
                  {detalleRemito.imagenes.map((img, idx) => (
                    <button
                      key={idx}
                      className={`recepcion-thumb ${viewingImageIndex === idx ? 'recepcion-thumb-active' : ''}`}
                      onClick={() => setViewingImageIndex(idx)}
                    >
                      <img src={`data:${img.mime_type || 'image/jpeg'};base64,${img.datos}`} alt={`Thumb ${idx + 1}`} />
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
