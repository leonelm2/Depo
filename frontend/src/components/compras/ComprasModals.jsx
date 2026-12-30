import ActionIcon from '../ui/ActionIcon'

export default function ComprasModals({
  section,
  showConfirmPublicar,
  setShowConfirmPublicar,
  motivoLicitacion,
  setMotivoLicitacion,
  saving,
  handlePublicar,
  devolucionModal,
  setDevolucionModal,
  handleConfirmDevolucionModal,
  detalle,
  setDetalle,
  detalleSearch,
  setDetalleSearch,
  filteredDetalleItems,
}) {
  return (
    <>
      {showConfirmPublicar && (
        <div className="sv-modal-overlay">
          <div className="sv-modal">
            <h2 className="sv-modal-title" style={{ color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <ActionIcon name="agregar" size={22} /> ¿Crear nueva licitación?
            </h2>
            <div className="sv-modal-body">
              <p>
                {section === 'refuerzos'
                  ? 'Se tomará un snapshot de los productos de refuerzo sin stock para crear una nueva licitación de refuerzo.'
                  : 'Se tomará un snapshot del listado final anual pendiente para crear una nueva licitación.'}
              </p>
              <label style={{ display: 'block', marginTop: 12, fontWeight: 700 }}>Motivo de Licitación (título visible en Recepción)</label>
              <input
                type="text"
                value={motivoLicitacion}
                onChange={(e) => setMotivoLicitacion(e.target.value)}
                placeholder={section === 'refuerzos' ? 'Ej: Licitación Refuerzo Productos Sin Stock' : 'Ej: Licitación Anual Artículos de Limpieza'}
                style={{ width: '100%', marginTop: 8 }}
                maxLength={255}
              />
              <p style={{ fontWeight: 700, color: '#0f766e' }}>Podrás adjudicar y enviar esta licitación de forma independiente.</p>
            </div>
            <div className="sv-modal-footer">
              <button className="secondary" onClick={() => setShowConfirmPublicar(false)} disabled={saving}>
                Cancelar
              </button>
              <button className="primary" onClick={handlePublicar} disabled={saving}>
                {saving ? 'Creando...' : 'Crear licitación'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Devolución de Planilla */}
      {devolucionModal && (
        <div className="custom-modal-overlay" style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(29, 37, 45, 0.4)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          animation: 'fadeIn 0.2s ease'
        }}>
          <div className="card custom-modal-sheet custom-modal-body" style={{
            width: '100%',
            maxWidth: '480px',
            padding: '28px',
            borderRadius: '16px',
            background: '#ffffff',
            boxShadow: 'var(--shadow-premium)',
            margin: '16px'
          }}>
            <h3 style={{ margin: '0 0 8px', display: 'flex', alignItems: 'center', gap: 8, color: '#b91c1c', fontSize: '1.1rem', fontWeight: 700 }}>
              <span style={{ fontSize: '1.25rem' }}>↩</span> Devolver Planilla
            </h3>
            <p style={{ margin: '0 0 20px', fontSize: '0.88rem', color: 'var(--muted)' }}>
              ¿Estás seguro que deseas devolver la planilla de <strong>{devolucionModal.directorArea}</strong>? El Director de Área deberá corregirla y enviarla nuevamente.
            </p>

            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: 6, fontSize: '0.85rem' }}>
                Motivo de Devolución
              </label>
              <textarea
                rows={3}
                placeholder="Escribe el motivo detallado de la devolución..."
                value={devolucionModal.motivo}
                onChange={e => setDevolucionModal(prev => ({ ...prev, motivo: e.target.value }))}
                style={{
                  width: '100%',
                  fontSize: '0.9rem',
                  padding: '10px 12px',
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  outline: 'none',
                  resize: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <div className="mobile-stack" style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="secondary"
                onClick={() => setDevolucionModal(null)}
                style={{ padding: '8px 16px', borderRadius: 8, fontSize: '0.85rem', margin: 0, width: 'auto' }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={devolucionModal.loading}
                onClick={handleConfirmDevolucionModal}
                style={{
                  padding: '8px 16px',
                  background: '#b91c1c',
                  color: 'white',
                  border: 'none',
                  borderRadius: 8,
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  margin: 0,
                  width: 'auto',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                {devolucionModal.loading ? 'Devolviendo...' : '↩ Devolver Planilla'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Detalle de Planilla */}
      {detalle && detalle.planilla && (
        <div className="custom-modal-overlay" style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(29, 37, 45, 0.4)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          animation: 'fadeIn 0.2s ease'
        }}>
          <div className="card custom-modal-sheet custom-modal-body" style={{
            width: '100%',
            maxWidth: '850px',
            padding: '28px',
            borderRadius: '16px',
            background: '#ffffff',
            boxShadow: 'var(--shadow-premium)',
            maxHeight: '85vh',
            display: 'flex',
            flexDirection: 'column',
            margin: '16px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--dark)', fontWeight: 700 }}>
                  Detalle del Resumen #{detalle.planilla.id}
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: 'var(--muted)' }}>
                  Director: <strong>{detalle.planilla.director_nombre} {detalle.planilla.director_apellido}</strong> | Nivel: <strong>{detalle.planilla.nivel_educativo}</strong>
                </p>
              </div>
              <button
                onClick={() => { setDetalle(null); setDetalleSearch(''); }}
                style={{
                  background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--muted)', padding: '0 4px', margin: 0, width: 'auto'
                }}
              >
                &times;
              </button>
            </div>

            <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
              <input
                type="text"
                placeholder="Buscar por producto o institución..."
                value={detalleSearch}
                onChange={e => setDetalleSearch(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  fontSize: '0.88rem',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <div style={{ overflowY: 'auto', flex: 1, border: '1px solid var(--border)', borderRadius: 10 }}>
              <table style={{ marginBottom: 0, width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid var(--border)' }}>
                    <th style={{ textAlign: 'left', padding: '12px 16px' }}>PRODUCTO</th>
                    <th style={{ textAlign: 'center', padding: '12px 16px' }}>CANTIDAD</th>
                    <th style={{ textAlign: 'left', padding: '12px 16px' }}>UNIDAD</th>
                    <th style={{ textAlign: 'left', padding: '12px 16px' }}>INSTITUCIÓN</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDetalleItems.length === 0 ? (
                    <tr>
                      <td colSpan={4} style={{ textAlign: 'center', padding: 24, color: 'var(--muted)' }}>
                        No se encontraron productos coincidentes.
                      </td>
                    </tr>
                  ) : (
                    filteredDetalleItems.map((det) => (
                      <tr key={`${det.producto_id}-${det.cue}`} style={{ borderBottom: '1px solid rgba(29,37,45,0.05)' }}>
                        <td style={{ fontWeight: 600, padding: '12px 16px' }}>{det.producto}</td>
                        <td style={{ textAlign: 'center', fontWeight: 700, color: 'var(--primary)', padding: '12px 16px' }}>{det.cantidad}</td>
                        <td style={{ color: 'var(--muted)', padding: '12px 16px' }}>{det.unidad_medida}</td>
                        <td style={{ padding: '12px 16px' }}>{det.institucion} <span style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>({det.cue})</span></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18 }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                Mostrando {filteredDetalleItems.length} de {detalle.detalles.length} filas
              </span>
              <button
                type="button"
                className="secondary"
                onClick={() => { setDetalle(null); setDetalleSearch(''); }}
                style={{ padding: '8px 18px', borderRadius: 8, fontSize: '0.85rem', margin: 0, width: 'auto' }}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
