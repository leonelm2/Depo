import SelectorTrigger from '../ui/SelectorTrigger'

export default function DevolucionModal({
  devolucionModalOpen,
  setDevolucionModalOpen,
  depositosDisponibles,
  devolucionDeposito,
  setDevolucionDeposito,
  isOperadorCivico,
  handleDevolucionSubmit,
  instituciones,
  devolucionInst,
  setDevolucionInst,
  setDevolucionInstModalOpen,
  devolucionMantenerReserva,
  setDevolucionMantenerReserva,
  devolucionMotivo,
  setDevolucionMotivo,
  devolucionImagenes,
  setDevolucionImagenes,
  loteDevolucion,
  updateDevolucionItem,
  removeFromDevolucion,
  cloneSourceInfo,
}) {
  if (!devolucionModalOpen) return null

  return (
    <div
      className="custom-modal-overlay"
      style={{
        position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.60)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16, overflowY: 'auto'
      }}
      onClick={e => { if (e.target === e.currentTarget) setDevolucionModalOpen(false) }}
    >
      <div className="custom-modal-sheet" style={{
        background: '#ffffff', borderRadius: 20, width: 'min(900px, 100%)', maxHeight: '92vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', boxShadow: '0 25px 60px -12px rgba(15,23,42,0.25)', border: '1px solid #e2e8f0', animation: 'modalSlideUp 0.25s ease-out'
      }}>
        <div className="custom-modal-header" style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 24px', borderBottom: '1px solid #e2e8f0', background: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)', borderRadius: '20px 20px 0 0', flexShrink: 0
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 40, height: 40, borderRadius: 12, background: 'linear-gradient(135deg, #d97706, #b45309)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0, boxShadow: '0 4px 12px rgba(217,119,6,0.30)'
            }}>↩️</div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#0f172a', lineHeight: 1.2 }}>Devolución de Productos</div>
              <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span>Depósito destino:</span>
                {depositosDisponibles.length > 1 ? (
                  <select
                    value={devolucionDeposito}
                    onChange={e => setDevolucionDeposito(e.target.value)}
                    style={{ padding: '2px 6px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: '0.8rem', fontWeight: 600 }}
                  >
                    {depositosDisponibles.map(d => (
                      <option key={d.id} value={d.id}>{d.nombre}</option>
                    ))}
                  </select>
                ) : (
                  <strong>{depositosDisponibles.find(d => String(d.id) === String(devolucionDeposito))?.nombre || (isOperadorCivico ? 'Centro Cívico' : 'Central')}</strong>
                )}
              </div>
            </div>
          </div>
          <button
            type="button" onClick={() => setDevolucionModalOpen(false)}
            style={{ background: 'transparent', border: 'none', color: '#64748b', width: 32, height: 32, borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem' }}
          >✕</button>
        </div>

        <div className="custom-modal-body" style={{ padding: '20px 24px', flex: 1 }}>
          {cloneSourceInfo?.tipo === 'devolucion' && (
            <div style={{
              marginBottom: 16,
              padding: '10px 14px',
              background: '#f0fdfa',
              border: '1px solid #99f6e4',
              borderRadius: 10,
              color: '#115e59',
              fontSize: '0.82rem',
              fontWeight: 500,
            }}>
              📋 <strong>Clonando devolución #{cloneSourceInfo.id}</strong> — Modificá los datos o cantidades y registrá para generar un nuevo movimiento.
            </div>
          )}
          <form id="devolucion-form" onSubmit={handleDevolucionSubmit}>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 14, padding: '18px 20px', marginBottom: 20 }}>
              <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 14 }}>
                Detalles de la Devolución
              </div>

              <div style={{ marginBottom: 12 }}>
                <SelectorTrigger
                  label="Institución de origen (opcional)"
                  placeholder="Buscar escuela que devuelve..."
                  selectedItem={instituciones.find(i => i.nombre.toLowerCase() === devolucionInst.trim().toLowerCase()) || (devolucionInst ? { nombre: devolucionInst } : null)}
                  onClick={() => setDevolucionInstModalOpen(true)}
                  onClear={() => setDevolucionInst('')}
                />
              </div>

              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }}>¿Qué desea hacer con el pedido?</label>
                <select value={devolucionMantenerReserva ? 'mantener' : 'liberar'} onChange={e => setDevolucionMantenerReserva(e.target.value === 'mantener')} style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.875rem' }}>
                  <option value="liberar">Devolver al stock general (El pedido se cancela)</option>
                  <option value="mantener">Guardar para reintento de envío (Mantener reserva)</option>
                </select>
              </div>

              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }}>Motivo de la Devolución (Opcional)</label>
                <input
                  type="text"
                  placeholder="Ej: El transporte no encontró a nadie..."
                  value={devolucionMotivo}
                  onChange={e => setDevolucionMotivo(e.target.value)}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.875rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }}>Evidencia Fotográfica (Máx 2)</label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    const files = Array.from(e.target.files)
                    if (devolucionImagenes.length + files.length > 2) {
                      alert('Solo se permiten hasta 2 imágenes.')
                      return
                    }
                    files.forEach(file => {
                      const reader = new FileReader()
                      reader.onload = (ev) => {
                        setDevolucionImagenes(prev => [...prev, {
                          nombre: file.name,
                          mime_type: file.type,
                          datos: ev.target.result
                        }])
                      }
                      reader.readAsDataURL(file)
                    })
                  }}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px dashed #cbd5e1', fontSize: '0.875rem', background: '#fff' }}
                />
                {devolucionImagenes.length > 0 && (
                  <div style={{ display: 'flex', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
                    {devolucionImagenes.map((img, idx) => (
                      <div key={idx} style={{ position: 'relative', width: 60, height: 60, borderRadius: 8, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
                        <img src={img.datos} alt="evidencia" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        <button
                          type="button"
                          onClick={() => setDevolucionImagenes(prev => prev.filter((_, i) => i !== idx))}
                          style={{ position: 'absolute', top: 2, right: 2, background: 'rgba(255,0,0,0.7)', color: 'white', border: 'none', borderRadius: '50%', width: 20, height: 20, fontSize: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
                        >×</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 14, padding: '18px 20px', marginBottom: 20 }}>
              <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 14 }}>
                Lote a Devolver ({loteDevolucion.length})
              </div>
              {loteDevolucion.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '30px 20px', color: '#94a3b8', fontSize: '0.9rem' }}>
                  No hay productos en el lote.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {loteDevolucion.map((item, i) => (
                    <div key={i} className="mov-lote-item" style={{ justifyContent: 'space-between', background: '#fff', border: '1px solid #e2e8f0', padding: '12px 16px', borderRadius: 10 }}>
                      <div style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
                        <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.9rem', marginBottom: 8 }}>{item.nombre}</div>
                        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <label style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>Cant:</label>
                            <input
                              type="number"
                              min="1"
                              value={item.cantidad}
                              onChange={e => updateDevolucionItem(i, 'cantidad', parseInt(e.target.value) || 1)}
                              style={{ width: '70px', padding: '4px 8px', borderRadius: 6, border: '1.5px solid #e2e8f0', fontSize: '0.875rem' }}
                            />
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <label style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>Est:</label>
                            <select
                              value={item.estado}
                              onChange={e => updateDevolucionItem(i, 'estado', e.target.value)}
                              style={{ padding: '4px 8px', borderRadius: 6, border: '1.5px solid #e2e8f0', fontSize: '0.875rem' }}
                            >
                              <option value="bueno">Bueno / Nuevo</option>
                              <option value="dañado">Dañado</option>
                              <option value="usado">Usado</option>
                            </select>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromDevolucion(i)}
                        style={{ background: '#fee2e2', border: 'none', color: '#ef4444', width: 32, height: 32, borderRadius: '50%', cursor: 'pointer', flexShrink: 0 }}
                        title="Quitar del lote"
                      >✕</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </form>
        </div>

        <div className="custom-modal-footer" style={{ padding: '16px 24px', borderTop: '1px solid #e2e8f0', background: '#f8fafc', borderRadius: '0 0 20px 20px' }}>
          <div className="custom-modal-footer-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
            <button type="button" onClick={() => setDevolucionModalOpen(false)} className="secondary">Cancelar</button>
            <button
              type="button"
              onClick={handleDevolucionSubmit}
              disabled={loteDevolucion.length === 0}
              style={{ background: loteDevolucion.length === 0 ? '#cbd5e1' : 'linear-gradient(135deg, #d97706, #b45309)', color: '#fff', border: 'none', padding: '9px 22px', borderRadius: 10, fontWeight: 700, cursor: loteDevolucion.length === 0 ? 'not-allowed' : 'pointer' }}
            >
              ✓ Registrar Devolución
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
