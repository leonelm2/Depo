export function itemKey(loteId, productoId) {
  return `${loteId}:${productoId}`
}

export function filesToBase64(files = []) {
  return Promise.all(
    Array.from(files).map((file) =>
      new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => {
          const raw = String(reader.result || '')
          const base64 = raw.includes(',') ? raw.split(',')[1] : raw
          resolve({
            nombre: file.name,
            mime_type: file.type || 'image/jpeg',
            datos: base64,
          })
        }
        reader.onerror = () => reject(new Error('No se pudo leer archivo'))
        reader.readAsDataURL(file)
      })
    )
  )
}

export function printRemito(lote, payloadItems, institucion, user) {
  const win = window.open('', '_blank', 'width=800,height=600')
  if (!win) return

  const rowsHTML = payloadItems.map(it => `
      <tr>
        <td><strong>${it.producto_nombre}</strong></td>
        <td style="text-align:center">${it.unidad_medida || '-'}</td>
        <td style="text-align:center">${it.cantidad_planificada}</td>
        <td style="text-align:center">${it.cantidad_recibida}</td>
        <td style="text-align:center;color:${it.cantidad_danada > 0 ? '#b91c1c' : '#111827'}">${it.cantidad_danada || 0}</td>
        <td style="text-align:center">${it.coincide_esperado ? 'Sí' : 'No'}</td>
        <td>${it.observaciones_directivo || '-'}</td>
        <td>${it.reclamo_directivo || it.detalle_danio || '-'}</td>
      </tr>
    `).join('')

  const itemsDanados = payloadItems.filter(it => it.cantidad_danada > 0)
  const daniosHTML = itemsDanados.map(it => `
      <tr>
        <td><strong>${it.producto_nombre}</strong></td>
        <td style="text-align:center">${it.cantidad_danada}</td>
        <td>${it.detalle_danio || it.reclamo_directivo || 'Sin detalles'}</td>
      </tr>
    `).join('')

  const logoHtml = `<img src="/faviconmin.png" alt="Logo" style="height: 40px;" />`

  win.document.write(`<!DOCTYPE html><html><head><title>Remito de Recepción Lote #${lote.lote_id}</title>
      <style>*{box-sizing:border-box;font-family:Arial,sans-serif}body{margin:24px;color:#111827;font-size:13px}
      .header{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #FF8200;padding-bottom:10px;margin-bottom:16px}
      .header-left{display:flex;align-items:center;gap:12px}
      table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #d1d5db;padding:8px 10px;text-align:left}th{background:#f3f4f6}
      .meta{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px;font-size:13px}
      .meta div{padding:6px 10px;background:#f8fafc;border-radius:6px}
      .sigs{display:grid;grid-template-columns:1fr 1fr;gap:36px;margin-top:54px}
      .sig{border-top:1px solid #111827;padding-top:8px;text-align:center;font-size:12px}</style></head><body>
      <div class="header">
        <div class="header-left">${logoHtml}
          <div><div style="font-weight:bold;font-size:1.1rem">San Juan Gobierno</div>
          <div style="color:#666">Ministerio de Educación</div></div></div>
        <div style="text-align:right"><div style="font-weight:bold;font-size:1.2rem">Lote #${lote.lote_id}</div>
          <div style="color:#666">Remito de Recepción de Mercadería</div></div></div>
      <div class="meta">
        <div><strong>Institución:</strong> ${institucion ? `${institucion.nombre} (CUE: ${institucion.cue})` : 'Institución Directivo'}</div>
        <div><strong>Zona:</strong> ${lote.zona_nombre || '-'}</div>
        <div><strong>Fecha Recepción:</strong> ${lote.recibido_at ? new Date(lote.recibido_at).toLocaleString('es-AR') : new Date().toLocaleString('es-AR')}</div>
        <div><strong>Depósito Origen:</strong> ${lote.deposito_nombre || '-'}</div>
        <div style="grid-column: 1 / -1"><strong>Registrado por:</strong> ${user?.nombre || 'Directivo'}</div>
      </div>
      <table><thead><tr><th>Producto</th><th style="text-align:center">Unidad</th><th style="text-align:center">Planificado</th><th style="text-align:center">Recibido</th><th style="text-align:center">Dañado</th><th style="text-align:center">Coincide</th><th>Observaciones</th><th>Reclamo / Daño</th></tr></thead>
      <tbody>${rowsHTML}</tbody></table>
      ${itemsDanados.length > 0 ? `
        <h3 style="margin-top:20px; color:#b91c1c;">Detalle de Mercadería Dañada</h3>
        <table><thead><tr><th>Producto</th><th style="text-align:center">Cant. Dañada</th><th>Detalle/Reclamo</th></tr></thead><tbody>${daniosHTML}</tbody></table>
      ` : ''}
      <div class="sigs"><div class="sig">Firma del Directivo / Responsable</div><div class="sig">Firma de Transporte / Distribuidor</div></div>
    </body></html>`)
  win.document.close()
  win.print()
}

export function RecepcionFotoModal({
  fotoModalOpen,
  setFotoModalOpen,
  fotoModalTitle,
  fotoModalSrc,
}) {
  if (!fotoModalOpen) return null

  return (
    <div
      style={{
        position: 'fixed', inset: 0,
        background: 'rgba(0, 0, 0, 0.7)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 1100, padding: 16, cursor: 'pointer'
      }}
      onClick={() => setFotoModalOpen(false)}
    >
      <div style={{
        position: 'relative', maxWidth: '90vw', maxHeight: '85vh',
        background: '#fff', borderRadius: 12, padding: 8,
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)'
      }} onClick={e => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => setFotoModalOpen(false)}
          style={{
            position: 'absolute', top: -10, right: -10,
            background: '#1d252d', color: '#fff', border: 'none',
            borderRadius: '50%', width: 32, height: 32, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.1rem', fontWeight: 700, margin: 0, padding: 0, minHeight: 0
          }}
        >×</button>
        <div style={{ textAlign: 'center', padding: '4px 8px 8px 8px', fontWeight: 600, color: 'var(--dark)', fontSize: '0.9rem' }}>
          {fotoModalTitle}
        </div>
        <img
          src={fotoModalSrc}
          alt="Foto de evidencia ampliada"
          style={{ maxWidth: '85vw', maxHeight: '70vh', borderRadius: 8, objectFit: 'contain', display: 'block' }}
        />
      </div>
    </div>
  )
}
