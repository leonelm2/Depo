export function normalizeText(value) {
  return String(value || '').trim()
}

export function normalizeKey(value) {
  return normalizeText(value).toUpperCase()
}

export function normalizeSearch(value) {
  return normalizeText(value).toLowerCase()
}

export function getZoneLabel(zone) {
  const zoneName = normalizeText(zone?.name)
  const departamento = normalizeText(zone?.departamento)
  if (zoneName && normalizeKey(zoneName) !== normalizeKey(departamento)) {
    return zoneName
  }
  return `Zona ${zone?.id || ''}`.trim()
}

export function getZoneSupervisorLabel(zone) {
  const supervisors = zone?.supervisores || []
  if (supervisors.length === 0) return 'Sin supervisor asignado'
  return supervisors
    .map((supervisor) => [supervisor.nombre, supervisor.apellido].filter(Boolean).join(' ').trim())
    .filter(Boolean)
    .join(', ')
}

export function getInstitutionOptionLabel(institucion) {
  return [
    institucion.nombre,
    institucion.cue ? `CUE ${institucion.cue}` : '',
    institucion.departamento || '',
    institucion.nivel_educativo || ''
  ]
    .filter(Boolean)
    .join(' - ')
}

export default function ZoneFormSection({
  inline = false,
  nombreZona,
  setNombreZona,
  setSuccess,
  departamentoSeleccionado,
  setDepartamentoSeleccionado,
  departamentos,
  institucionesFiltradas,
  institucionesSeleccionadasDetalle,
  toggleInstitucion,
  busquedaEscuela,
  setBusquedaEscuela,
  terminoBusquedaEscuela,
  institucionesBuscadas,
  institucionesSeleccionadas,
  editingZoneId,
  handleGuardarZona,
  creando,
  resetForm,
}) {
  return (
    <div
      style={{
        marginTop: inline ? 16 : 0,
        padding: inline ? 16 : 0,
        border: inline ? '1px solid #e6e6e6' : 'none',
        borderRadius: inline ? 8 : 0,
        background: inline ? '#fafafa' : 'transparent'
      }}
    >
      {inline && <h5 style={{ margin: '0 0 12px 0', fontSize: '1rem' }}>Editar zona</h5>}

      <div style={{ marginBottom: 16 }}>
        <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--muted)' }}>Nombre de la zona</label>
        <input
          type="text"
          value={nombreZona}
          onChange={(e) => {
            setNombreZona(e.target.value)
            setSuccess('')
          }}
          placeholder="Ej: Zona Centro Norte"
          style={{ fontSize: '0.9rem', padding: '10px 12px' }}
        />
      </div>

      <div style={{ marginBottom: 16 }}>
        <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--muted)' }}>Filtrar escuelas por departamento</label>
        <select
          value={departamentoSeleccionado}
          onChange={(e) => {
            setDepartamentoSeleccionado(e.target.value)
            setSuccess('')
          }}
          style={{ fontSize: '0.9rem', padding: '10px 12px' }}
        >
          <option value="">Todos los departamentos</option>
          {departamentos.map((departamento) => (
            <option key={departamento} value={departamento}>{departamento}</option>
          ))}
        </select>
      </div>

      <div style={{ marginBottom: 16 }}>
        <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--muted)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.3px' }}>
          Escuelas disponibles ({institucionesFiltradas.length})
        </label>
        {institucionesSeleccionadasDetalle.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--muted)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.3px' }}>
              Escuelas seleccionadas ({institucionesSeleccionadasDetalle.length})
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {institucionesSeleccionadasDetalle.map((institucion) => (
                <div
                  key={`selected-${institucion.id}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '4px 10px',
                    border: '1px solid #cfe2ff',
                    borderRadius: 20,
                    background: '#e7f1ff',
                    color: '#084298',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                  }}
                  title={getInstitutionOptionLabel(institucion)}
                >
                  <span style={{
                    maxWidth: '220px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    lineHeight: 1.2
                  }}>
                    {institucion.nombre}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleInstitucion(institucion.id)}
                    style={{
                      margin: 0,
                      minHeight: 'auto',
                      padding: 0,
                      background: 'transparent',
                      border: 'none',
                      color: '#dc3545',
                      fontSize: '1rem',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      lineHeight: 1,
                      width: 16,
                      height: 16,
                    }}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={{ marginBottom: 12 }}>
          <label style={{ display: 'block', marginBottom: 6, fontSize: '0.85rem', fontWeight: 600, color: 'var(--muted)' }}>Buscar por CUE o nombre</label>
          <input
            type="text"
            value={busquedaEscuela}
            onChange={(e) => setBusquedaEscuela(e.target.value)}
            placeholder="Ej: 700057900 o Escuela Tecnica"
            style={{ fontSize: '0.9rem', padding: '10px 12px' }}
          />
          <div style={{ fontSize: '0.8rem', color: '#6b7280', marginTop: 6 }}>
            Los resultados se actualizan mientras escribís
          </div>
        </div>

        {institucionesFiltradas.length === 0 ? (
          <p style={{ color: '#888', fontSize: '0.9rem', fontStyle: 'italic' }}>
            {departamentoSeleccionado
              ? 'No hay instituciones disponibles de tu nivel para el filtro seleccionado'
              : 'No hay instituciones disponibles de tu nivel'}
          </p>
        ) : !terminoBusquedaEscuela ? (
          <p style={{ color: '#6b7280', fontSize: '0.9rem', fontStyle: 'italic' }}>Escribí en el buscador para ver coincidencias.</p>
        ) : institucionesBuscadas.length === 0 ? (
          <p style={{ color: '#888', fontSize: '0.9rem', fontStyle: 'italic' }}>No se encontraron escuelas con ese CUE o nombre.</p>
        ) : (
          <div
            style={{
              border: '1px solid var(--border)',
              borderRadius: 8,
              padding: 10,
              display: 'grid',
              gap: 8,
              background: '#fcfcfd',
              maxHeight: '260px',
              overflowY: 'auto'
            }}
          >
            {institucionesBuscadas.map((institucion) => (
              <div
                key={institucion.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '8px 12px',
                  border: '1px solid #e2e8f0',
                  borderRadius: 8,
                  background: '#fff'
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                  <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--dark)', lineHeight: 1.35, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {institucion.nombre}
                  </span>
                  <span style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                    CUE: {institucion.cue} • {institucion.departamento}
                  </span>
                </div>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => toggleInstitucion(institucion.id)}
                  style={{ margin: 0, minHeight: 'auto', padding: '6px 12px', whiteSpace: 'nowrap', fontSize: '0.82rem' }}
                >
                  Agregar
                </button>
              </div>
            ))}
            {terminoBusquedaEscuela && institucionesBuscadas.length === 25 && (
              <div style={{ fontSize: '0.8rem', color: '#6b7280', textAlign: 'center', padding: '4px 0' }}>
                Mostrando los primeros 25 resultados. Seguí escribiendo para acotar.
              </div>
            )}
          </div>
        )}
      </div>

      {(institucionesSeleccionadas.length > 0 || editingZoneId) && (
        <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
          <button type="button" onClick={handleGuardarZona} disabled={creando || institucionesSeleccionadas.length === 0} style={{ margin: 0, padding: '10px 20px' }}>
            {creando
              ? 'Guardando...'
              : editingZoneId
                ? `Guardar cambios (${institucionesSeleccionadas.length})`
                : `Crear Zona (${institucionesSeleccionadas.length})`}
          </button>
          {editingZoneId && (
            <button type="button" className="secondary" onClick={resetForm} disabled={creando} style={{ margin: 0, padding: '10px 20px' }}>
              Cancelar edición
            </button>
          )}
        </div>
      )}
    </div>
  )
}
