import ActionIcon from '../ui/ActionIcon'

export function getTipoLabel(tipo, nombre) {
  switch (tipo) {
    case 'central': return '📦 Central'
    case 'centro_civico': return '🏛️ Centro Cívico'
    case 'capsula': return '🔐 Cápsula'
    case 'desguace': return '🔧 Desguace (Scrap)'
    default: return nombre || tipo || 'Depósito'
  }
}

export function handlePrintTraslados(traslados) {
  const printWindow = window.open('', '_blank', 'width=800,height=600')
  if (!printWindow) return

  const rowsHTML = traslados.map(t => `
      <tr>
        <td>${t.producto_nombre}</td>
        <td>${t.cantidad}</td>
        <td>${t.origen_nombre}</td>
        <td>${t.destino_nombre}</td>
        <td>${t.motivo}</td>
        <td>${t.usuario_nombre || '-'}</td>
        <td>${new Date(t.created_at).toLocaleDateString()}</td>
      </tr>
    `).join('')

  printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Historial de Traslados</title>
        <style>
          * { box-sizing: border-box; font-family: Arial, sans-serif; }
          body { margin: 24px; color: #111827; font-size: 13px; }
          .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #FF8200; padding-bottom: 10px; margin-bottom: 16px; }
          .header-left { display: flex; align-items: center; gap: 12px; }
          .header-left img { height: 40px; width: auto; }
          .header-right { text-align: right; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 28px; }
          th, td { border: 1px solid #d1d5db; padding: 8px 10px; text-align: left; }
          th { background: #f3f4f6; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="header-left">
            <img src="/faviconmin.png" alt="Logo San Juan" />
            <div>
              <div style="font-weight: bold; font-size: 1.1rem;">San Juan Gobierno</div>
              <div style="font-size: 0.9rem; color: #666;">Ministerio de Educación</div>
            </div>
          </div>
          <div class="header-right">
            <div style="font-weight: bold; font-size: 1.1rem;">Historial de Traslados</div>
            <div style="font-size: 0.9rem; color: #666;">Entre Depósitos</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Producto</th>
              <th>Cantidad</th>
              <th>Origen</th>
              <th>Destino</th>
              <th>Motivo</th>
              <th>Registrado por</th>
              <th>Fecha</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHTML}
          </tbody>
        </table>
      </body>
      </html>
    `)
  printWindow.document.close()
  printWindow.print()
}

export function handlePrintSingleTraslado(t) {
  const printWindow = window.open('', '_blank', 'width=600,height=400')
  if (!printWindow) return

  printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Comprobante de Traslado</title>
        <style>
          * { box-sizing: border-box; font-family: Arial, sans-serif; }
          body { margin: 24px; color: #111827; font-size: 13px; }
          .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #FF8200; padding-bottom: 10px; margin-bottom: 16px; }
          .header-left { display: flex; align-items: center; gap: 12px; }
          .header-left img { height: 40px; width: auto; }
          .header-right { text-align: right; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 28px; }
          th, td { border: 1px solid #d1d5db; padding: 8px 10px; text-align: left; }
          th { background: #f3f4f6; width: 150px; }
          .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 36px; margin-top: 54px; }
          .signature { border-top: 1px solid #111827; padding-top: 8px; text-align: center; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="header-left">
            <img src="/faviconmin.png" alt="Logo San Juan" />
            <div>
              <div style="font-weight: bold; font-size: 1.1rem;">San Juan Gobierno</div>
              <div style="font-size: 0.9rem; color: #666;">Ministerio de Educación</div>
            </div>
          </div>
          <div class="header-right">
            <div style="font-weight: bold; font-size: 1.1rem;">Comprobante de Traslado</div>
            <div style="font-size: 0.9rem; color: #666;">Entre Depósitos</div>
          </div>
        </div>

        <table>
          <tr><th>Producto</th><td>${t.producto_nombre}</td></tr>
          <tr><th>Cantidad</th><td>${t.cantidad}</td></tr>
          <tr><th>Origen</th><td>${t.origen_nombre}</td></tr>
          <tr><th>Destino</th><td>${t.destino_nombre}</td></tr>
          <tr><th>Motivo</th><td>${t.motivo}</td></tr>
          <tr><th>Registrado por</th><td>${t.usuario_nombre || '-'}</td></tr>
          <tr><th>Fecha</th><td>${new Date(t.created_at).toLocaleString()}</td></tr>
        </table>

        <div class="signatures">
          <div class="signature">Firma de quien entrega</div>
          <div class="signature">Firma y sello del directivo</div>
        </div>
      </body>
      </html>
    `)
  printWindow.document.close()
  printWindow.print()
}

export function DepositoTrasladosCard({ traslados }) {
  return (
    <div className="card" style={{ padding: '24px', marginTop: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h3 style={{ margin: 0 }}>Historial de Traslados</h3>
        <button type="button" className="secondary" onClick={() => handlePrintTraslados(traslados)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <ActionIcon name="imprimir" size={15} />
          Imprimir Historial
        </button>
      </div>
      <div className="table-responsive">
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '2px solid #f1f5f9', textAlign: 'left' }}>
              <th style={{ padding: '12px 8px' }}>Producto</th>
              <th style={{ padding: '12px 8px' }}>Cantidad</th>
              <th style={{ padding: '12px 8px' }}>Origen</th>
              <th style={{ padding: '12px 8px' }}>Destino</th>
              <th style={{ padding: '12px 8px' }}>Motivo</th>
              <th style={{ padding: '12px 8px' }}>Registrado por</th>
              <th style={{ padding: '12px 8px' }}>Fecha</th>
              <th style={{ padding: '12px 8px', textAlign: 'center' }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {traslados.map(t => (
              <tr key={t.id_movimiento} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '12px 8px' }}>{t.producto_nombre}</td>
                <td style={{ padding: '12px 8px' }}>{t.cantidad}</td>
                <td style={{ padding: '12px 8px' }}>{t.origen_nombre}</td>
                <td style={{ padding: '12px 8px' }}>{t.destino_nombre}</td>
                <td style={{ padding: '12px 8px' }}>{t.motivo}</td>
                <td style={{ padding: '12px 8px' }}>{t.usuario_nombre || '-'}</td>
                <td style={{ padding: '12px 8px' }}>{new Date(t.created_at).toLocaleDateString()}</td>
                <td style={{ padding: '12px 8px', textAlign: 'center' }}>
                  <button type="button" className="secondary" onClick={() => handlePrintSingleTraslado(t)} style={{ padding: '6px 8px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }} title="Imprimir traslado">
                    <ActionIcon name="imprimir" size={16} />
                  </button>
                </td>
              </tr>
            ))}
            {traslados.length === 0 && (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '20px', color: 'var(--muted)' }}>No hay traslados registrados.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function DepositoMovimientoModal({
  modalType,
  setModalType,
  stock,
  form,
  setForm,
  depositoSeleccionado,
  msg,
  handleAction,
  productos,
  depositos,
}) {
  if (!modalType) return null

  return (
    <div className="modal-overlay" onClick={() => setModalType(null)} style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000
    }}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{
        background: 'white', padding: '28px', borderRadius: '16px', width: 'min(500px, 95%)', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)'
      }}>
        {form.id_producto && (modalType === 'egreso' || modalType === 'traslado') && (() => {
          const disp = stock.find(s => s.id === parseInt(form.id_producto))?.cantidad || 0
          if (disp === 0) {
            return <div style={{ marginBottom: '20px', padding: '10px 14px', background: '#fef2f2', color: '#b91c1c', borderRadius: '8px', fontSize: '0.9rem', fontWeight: 600, border: '1px solid #fecaca' }}>🚫 Sin stock para trasladar o egresar.</div>
          }
          if (disp < 10) {
            return <div style={{ marginBottom: '20px', padding: '10px 14px', background: '#fffbeb', color: '#92400e', borderRadius: '8px', fontSize: '0.9rem', fontWeight: 600, border: '1px solid #fde68a' }}>⚠️ Queda poco stock ({disp} unidades).</div>
          }
          return <div style={{ marginBottom: '20px', padding: '10px 14px', background: '#f0fdf4', color: '#166534', borderRadius: '8px', fontSize: '0.9rem', fontWeight: 600, border: '1px solid #bbf7d0' }}>✅ Stock disponible: {disp}</div>
        })()}

        <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          {modalType === 'ingreso' ? (
            <><ActionIcon name="agregar" size={20} /> Registrar Ingreso Manual</>
          ) : modalType === 'egreso' ? (
            '➖ Registrar Egreso Manual'
          ) : (
            <><ActionIcon name="recargar" size={20} /> Traslado entre Depósitos</>
          )}
        </h3>
        <p style={{ color: 'var(--muted)', fontSize: '0.9rem', marginBottom: '20px' }}>
          Depósito: <strong>{depositoSeleccionado.nombre}</strong>
        </p>

        {msg.text && (
          <div className={`msg show ${msg.type === 'success' ? 'msg-success' : 'msg-error'}`} style={{ marginBottom: '20px' }}>
            {msg.text}
          </div>
        )}

        <form onSubmit={handleAction} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}>Producto</label>
            <select
              value={form.id_producto}
              onChange={e => setForm({ ...form, id_producto: e.target.value })}
              required
              style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db' }}
            >
              <option value="">Seleccionar producto</option>
              {productos.map(p => {
                const disp = stock.find(s => s.id === p.id)?.cantidad || 0
                const stockText = (modalType === 'egreso' || modalType === 'traslado') ? ` - Disp: ${disp}` : ''
                return (
                  <option key={p.id} value={p.id}>{p.nombre}{p.marca ? ` - ${p.marca}` : ''} ({p.unidad_medida}){stockText}</option>
                )
              })}
            </select>
          </div>

          {modalType === 'traslado' && (
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}>Depósito Destino</label>
              <select
                value={form.destino_id}
                onChange={e => setForm({ ...form, destino_id: e.target.value })}
                required
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              >
                <option value="">Seleccionar destino</option>
                {depositos.filter(d => d.id !== depositoSeleccionado.id).map(d => (
                  <option key={d.id} value={d.id}>{d.nombre}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}>Cantidad</label>
            <input
              type="number"
              min="1"
              value={form.cantidad}
              onChange={e => setForm({ ...form, cantidad: e.target.value })}
              required
              placeholder="0"
              style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}>Motivo / Observaciones</label>
            <input
              type="text"
              value={form.motivo}
              onChange={e => setForm({ ...form, motivo: e.target.value })}
              placeholder="Ej: Ajuste por rotura, vencimiento, etc."
              style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db' }}
            />
          </div>

          <div style={{ marginTop: '12px', display: 'flex', gap: '12px' }}>
            <button type="submit" className="primary" style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <ActionIcon name="guardar" size={15} />
              Confirmar Operación
            </button>
            <button type="button" className="secondary" onClick={() => setModalType(null)} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <ActionIcon name="cancelar" size={15} />
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
