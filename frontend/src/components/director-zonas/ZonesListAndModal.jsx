import ActionIcon from '../ui/ActionIcon'
import ZoneFormSection, {
  getZoneLabel,
  getZoneSupervisorLabel,
} from './ZoneFormSection'

export function ZonesListSection({
  isMaster,
  zonas,
  editingZoneId,
  startEditZone,
  openSupervisorModal,
  handleDeleteZone,
  deletingZoneId,
  expandedZonas,
  toggleEscuelas,
  departamentos,
  error,
  zoneFormProps,
}) {
  return (
    <section style={{ border: '1px solid var(--border)', borderRadius: 16, padding: 28, background: '#fff', boxShadow: 'var(--shadow-premium)' }}>
      <h3 style={{ marginBottom: 20, fontSize: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: 12 }}>
        Zonas Registradas ({zonas.length})
      </h3>

      {zonas.length === 0 ? (
        <p style={{ color: 'var(--muted)', textAlign: 'center', padding: '32px 0', fontStyle: 'italic' }}>
          No hay zonas registradas para tu nivel.
        </p>
      ) : (
        <div style={{ display: 'grid', gap: '18px' }}>
          {zonas.map((zona) => {
            const isEditing = editingZoneId === zona.id
            return (
              <div
                key={zona.id}
                style={{
                  padding: '20px',
                  borderRadius: '12px',
                  border: isEditing ? '2px solid var(--orange)' : '1px solid #e2e8f0',
                  background: isEditing ? '#fffbf7' : '#fff',
                  boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)',
                  transition: 'all 0.2s ease',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <h4 style={{ margin: '0 0 8px 0', fontSize: '1.1rem', fontWeight: 700, color: 'var(--dark)' }}>
                      {getZoneLabel(zona)}
                    </h4>
                    
                    {/* Badges de Departamentos */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8, alignItems: 'center' }}>
                      <span style={{ fontSize: '0.72rem', color: 'var(--muted)', fontWeight: 700, textTransform: 'uppercase', marginRight: 4 }}>Dptos:</span>
                      {(zona.instituciones || []).length === 0 ? (
                        <span style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>-</span>
                      ) : (
                        [...new Set((zona.instituciones || []).map(i => i.departamento).filter(Boolean))].map(d => (
                          <span key={d} style={{ background: '#f1f5f9', color: '#475569', padding: '2px 8px', borderRadius: '12px', fontSize: '0.72rem', fontWeight: 600 }}>
                            {d}
                          </span>
                        ))
                      )}
                    </div>

                    {/* Supervisor Badge */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85rem', color: '#475569', marginTop: 8 }}>
                      <span style={{ fontWeight: 700, color: 'var(--muted)', fontSize: '0.72rem', textTransform: 'uppercase' }}>Supervisor:</span>
                      <span style={{
                        background: (zona.supervisores || []).length > 0 ? '#f0fdf4' : '#fff1f2',
                        color: (zona.supervisores || []).length > 0 ? '#166534' : '#991b1b',
                        padding: '2px 8px',
                        borderRadius: '12px',
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        border: (zona.supervisores || []).length > 0 ? '1px solid #dcfce7' : '1px solid #ffe4e6'
                      }}>
                        {getZoneSupervisorLabel(zona)}
                      </span>
                    </div>
                  </div>

                  {/* Botones de acción rápidos */}
                  {!isMaster && (
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => startEditZone(zona)}
                      style={{ margin: 0, minHeight: 'auto', padding: '6px 10px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 6 }}
                      title="Editar nombre y escuelas"
                    >
                      <ActionIcon name="editar" size={15} /> <span className="btn-label-text">Editar</span>
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => openSupervisorModal(zona)}
                      style={{ margin: 0, minHeight: 'auto', padding: '6px 10px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 6 }}
                      title="Asignar Supervisor"
                    >
                      <ActionIcon name="usuario" size={15} /> <span className="btn-label-text">Supervisor</span>
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => handleDeleteZone(zona)}
                      disabled={deletingZoneId === zona.id}
                      style={{ margin: 0, minHeight: 'auto', padding: '6px 10px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 6, borderColor: '#fecaca' }}
                      title="Eliminar Zona"
                    >
                      <ActionIcon name="eliminar" size={15} /> <span className="btn-label-text">Eliminar</span>
                    </button>
                  </div>
                  )}
                </div>

                {/* Acordeón de escuelas */}
                {(zona.instituciones || []).length > 0 && (
                  <div style={{ marginTop: 14, borderTop: '1px solid #f1f5f9', paddingTop: 10 }}>
                    <button
                      type="button"
                      onClick={() => toggleEscuelas(zona.id)}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        cursor: 'pointer',
                        fontSize: '0.82rem',
                        color: '#0284c7',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6
                      }}
                    >
                      <span style={{ transition: 'transform 0.2s', display: 'inline-block', transform: expandedZonas[zona.id] ? 'rotate(90deg)' : 'rotate(0deg)' }}>▶</span>
                      {expandedZonas[zona.id] ? 'Ocultar' : 'Ver'} escuelas ({zona.instituciones.length})
                    </button>
                    {expandedZonas[zona.id] && (
                      <div style={{ display: 'grid', gap: 6, marginTop: 10, paddingLeft: 12, borderLeft: '2px solid #e2e8f0' }}>
                        {zona.instituciones.map((institucion) => (
                          <div key={institucion.id} style={{ fontSize: '0.78rem', color: '#334155', display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                            <span style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>🏫 {institucion.nombre}</span>
                            <span style={{ color: 'var(--muted)', fontSize: '0.72rem', flexShrink: 0 }}>CUE {institucion.cue} ({institucion.departamento})</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                
                {/* Formulario de edición inline */}
                {isEditing && (
                  <div style={{ marginTop: 16, borderTop: '2px dashed var(--orange)', paddingTop: 16 }}>
                    <ZoneFormSection inline={true} {...zoneFormProps} />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {departamentos.length === 0 && !error && (
        <p style={{ color: '#888', textAlign: 'center', marginTop: 16, fontSize: '0.9rem' }}>No hay departamentos disponibles</p>
      )}
    </section>
  )
}

export function AssignSupervisorModal({
  modalOpen,
  modalLoading,
  modalSupervisores,
  selectedSupervisores,
  setSelectedSupervisores,
  setModalOpen,
  setZonaIdCreada,
  handleAssignSupervisores,
}) {
  if (!modalOpen) return null

  return (
    <div className="custom-modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,.45)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}>
      <div className="card fade-in custom-modal-sheet custom-modal-body" style={{ padding: 28, borderRadius: 16, width: 'min(480px, 100%)', minWidth: 0, minHeight: 'auto', maxHeight: '90dvh', overflowY: 'auto', boxShadow: 'var(--shadow-premium)' }}>
        <h4 style={{ margin: '0 0 8px 0', fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: 8 }}>
          <ActionIcon name="usuario" size={20} /> Asignar Supervisor
        </h4>
        <p style={{ color: 'var(--muted)', fontSize: '0.9rem', marginBottom: 20 }}>Selecciona los supervisores que estarán a cargo de esta zona:</p>
        {modalLoading ? (
          <p style={{ textAlign: 'center', padding: '20px 0', color: 'var(--muted)', fontSize: '0.9rem' }}>Cargando supervisores...</p>
        ) : modalSupervisores.length === 0 ? (
          <p style={{ textAlign: 'center', padding: '20px 0', color: 'var(--muted)', fontSize: '0.9rem' }}>No hay supervisores disponibles para este nivel.</p>
        ) : (
          <div style={{ maxHeight: 260, overflowY: 'auto', marginBottom: 24, padding: '4px', display: 'grid', gap: 10 }}>
            {modalSupervisores.map((supervisor) => (
              <label
                key={supervisor.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '10px 12px',
                  border: '1px solid #e2e8f0',
                  borderRadius: 8,
                  cursor: 'pointer',
                  background: selectedSupervisores.includes(supervisor.id) ? '#f0fdf4' : 'transparent',
                  borderColor: selectedSupervisores.includes(supervisor.id) ? '#bbf7d0' : '#e2e8f0',
                  transition: 'all 0.2s',
                  margin: 0
                }}
              >
                <input
                  type="checkbox"
                  checked={selectedSupervisores.includes(supervisor.id)}
                  onChange={() => {
                    setSelectedSupervisores((prev) => (
                      prev.includes(supervisor.id)
                        ? prev.filter((id) => id !== supervisor.id)
                        : [...prev, supervisor.id]
                    ))
                  }}
                  style={{ width: 'auto', minHeight: 'auto' }}
                />
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--dark)' }}>
                    {supervisor.nombre} {supervisor.apellido}
                  </span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                    {supervisor.email || supervisor.username || 'Supervisor'}
                  </span>
                </div>
              </label>
            ))}
          </div>
        )}
        <div className="mobile-stack" style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button
            className="secondary"
            onClick={() => {
              setModalOpen(false)
              setZonaIdCreada(null)
            }}
            style={{ margin: 0, padding: '8px 16px', display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <ActionIcon name="cancelar" size={14} />
            Cancelar
          </button>
          <button
            onClick={handleAssignSupervisores}
            disabled={modalLoading}
            style={{ margin: 0, padding: '8px 20px', display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <ActionIcon name="guardar" size={14} />
            Guardar asignación
          </button>
        </div>
      </div>
    </div>
  )
}
