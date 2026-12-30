import ActionIcon from '../ui/ActionIcon'

export const fmtBajaDate = (d) =>
  d ? new Date(d).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'

export function printBajasReport(bajas) {
  const printWindow = window.open('', '_blank', 'width=1000,height=700')
  if (!printWindow) return

  const rowsHtml = bajas.map(b => `
      <tr>
        <td>${fmtBajaDate(b.created_at)}</td>
        <td>${b.producto_nombre || '-'} ${b.unidad_medida ? `(${b.unidad_medida})` : ''}</td>
        <td style="color:#b91c1c;font-weight:bold">-${b.cantidad}</td>
        <td>${b.deposito_nombre || '-'}</td>
        <td>${b.motivo || '-'}</td>
        <td>${b.usuario_nombre || '-'}</td>
        <td>${b.estado || 'aprobada'}</td>
      </tr>
    `).join('')

  printWindow.document.write(`<!DOCTYPE html><html>
      <head>
        <title>Reporte de Bajas de Mercadería</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 30px; color: #111827; }
          h2 { border-bottom: 2px solid #E03C31; padding-bottom: 10px; margin-bottom: 20px; color: #E03C31; }
          .meta { margin-bottom: 20px; font-size: 0.9rem; color: #4b5563; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          th { background: #f3f4f6; border: 1px solid #d1d5db; padding: 10px; text-align: left; font-size: 0.85rem; font-weight: bold; }
          td { border: 1px solid #d1d5db; padding: 10px; font-size: 0.85rem; }
        </style>
      </head>
      <body>
        <h2>Reporte de Bajas y Material Dañado</h2>
        <div class="meta">
          <strong>Fecha de generación:</strong> ${new Date().toLocaleString('es-AR')}<br>
          <strong>Total de registros:</strong> ${bajas.length}
        </div>
        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Producto</th>
              <th>Cantidad</th>
              <th>Depósito</th>
              <th>Motivo</th>
              <th>Operador</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            ${bajas.length === 0 ? '<tr><td colspan="7" style="text-align:center">No hay registros</td></tr>' : rowsHtml}
          </tbody>
        </table>
      </body>
    </html>`)
  printWindow.document.close()
  printWindow.focus()
  setTimeout(() => { printWindow.print(); printWindow.close() }, 250)
}

export function BajaFotoModal({
  fotoModalOpen,
  setFotoModalOpen,
  fotoModalError,
  setFotoModalError,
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
      onClick={() => { setFotoModalOpen(false); setFotoModalError('') }}
    >
      <div style={{
        position: 'relative', maxWidth: '90vw', maxHeight: '85vh',
        background: '#fff', borderRadius: 12, padding: 8,
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4)'
      }} onClick={e => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => { setFotoModalOpen(false); setFotoModalError('') }}
          style={{
            position: 'absolute', top: -10, right: -10,
            background: '#1d252d', color: '#fff', border: 'none',
            borderRadius: '50%', width: 32, height: 32, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.1rem', fontWeight: 700, margin: 0, padding: 0, minHeight: 0
          }}
        >×</button>
        {fotoModalError && (
          <div style={{
            minWidth: 0,
            width: 'min(480px, 85vw)',
            padding: '28px 24px',
            textAlign: 'center',
            color: '#b91c1c'
          }}>
            <div style={{ fontWeight: 700, marginBottom: 8 }}>No se pudo cargar la foto</div>
            <div style={{ fontSize: '0.92rem', color: 'var(--muted)' }}>
              El registro existe, pero el archivo de imagen no est&aacute; disponible en el servidor.
            </div>
          </div>
        )}
        <img
          src={fotoModalSrc}
          onError={() => setFotoModalError('missing')}
          alt="Foto de evidencia de daño"
          style={{ maxWidth: '85vw', maxHeight: '80vh', borderRadius: 8, objectFit: 'contain', display: fotoModalError ? 'none' : 'block' }}
        />
      </div>
    </div>
  )
}

export function BajaHistorialModal({
  historyModalOpen,
  setHistoryModalOpen,
  loadingHistory,
  historialBaja,
}) {
  if (!historyModalOpen) return null

  return (
    <div
      className="custom-modal-overlay"
      style={{
        position: 'fixed', inset: 0,
        background: 'rgba(0, 0, 0, 0.5)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 1000, padding: 16
      }}
      onClick={e => { if (e.target === e.currentTarget) setHistoryModalOpen(false) }}
    >
      <div className="custom-modal-sheet" style={{
        background: '#fff', padding: 0, borderRadius: 14, width: 'min(500px, 100%)',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        maxHeight: '90vh', overflowY: 'auto'
      }}>
        <div className="custom-modal-header" style={{
          padding: '18px 24px', borderBottom: '1px solid var(--border)',
          background: '#f8fafc', borderRadius: '14px 14px 0 0',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center'
        }}>
          <h3 style={{ margin: 0, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <ActionIcon name="historial" size={18} /> Historial de la Solicitud
          </h3>
          <button
            type="button"
            onClick={() => setHistoryModalOpen(false)}
            style={{
              background: 'none', border: 'none', fontSize: '1.4rem', cursor: 'pointer',
              color: 'var(--muted)', padding: 4, width: 36, height: 36,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              borderRadius: 6, margin: 0, minHeight: 0
            }}
          >×</button>
        </div>
        <div className="custom-modal-body" style={{ padding: 24 }}>
          {loadingHistory ? (
            <p style={{ textAlign: 'center', color: 'var(--muted)' }}>Cargando historial...</p>
          ) : historialBaja.length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--muted)' }}>No hay historial registrado para esta baja.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {historialBaja.map((h, i) => (
                <div key={h.id} style={{ display: 'flex', gap: 12 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <div style={{ width: 12, height: 12, borderRadius: '50%', background: 'var(--primary)', flexShrink: 0, marginTop: 4 }}></div>
                    {i < historialBaja.length - 1 && <div style={{ width: 2, flexGrow: 1, background: 'var(--border)', margin: '4px 0' }}></div>}
                  </div>
                  <div style={{ paddingBottom: 16 }}>
                    <div style={{ fontSize: '0.85rem', color: 'var(--muted)', marginBottom: 4 }}>
                      {fmtBajaDate(h.created_at)}
                    </div>
                    <div style={{ fontWeight: 600, fontSize: '0.95rem', marginBottom: 4 }}>
                      {h.estado_nuevo.toUpperCase()}
                    </div>
                    <div style={{ fontSize: '0.9rem', color: 'var(--dark)' }}>
                      {h.comentarios}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--muted)', marginTop: 4 }}>
                      👤 {h.usuario_nombre || 'Sistema'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
