import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import ActionIcon from '../ui/ActionIcon'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import 'leaflet.markercluster/dist/MarkerCluster.Default.css'
import L from 'leaflet'
import 'leaflet.markercluster'

export function InstitucionesListadoTable({
  filteredInstituciones,
  userRole,
  setAssignKitModal,
}) {
  return (
    <div style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: 8, padding: 16, overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
        <thead>
          <tr style={{ borderBottom: '2px solid var(--border)', textAlign: 'left' }}>
            <th style={{ padding: 10 }}>Nombre</th>
            <th style={{ padding: 10 }}>CUE</th>
            <th style={{ padding: 10 }}>CUI</th>
            <th style={{ padding: 10 }}>Nivel</th>
            <th style={{ padding: 10 }}>Departamento</th>
            {userRole === 'master' && <th style={{ padding: 10 }}>Kit Asignado</th>}
          </tr>
        </thead>
        <tbody>
          {filteredInstituciones.map(inst => (
            <tr key={inst.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
              <td style={{ padding: 10, fontWeight: 500, color: 'var(--dark)' }}>{inst.nombre}</td>
              <td style={{ padding: 10 }}>{inst.cue || '-'}</td>
              <td style={{ padding: 10 }}>{inst.cui || '-'}</td>
              <td style={{ padding: 10 }}>
                <span className="badge" style={{ background: '#f1f5f9', color: '#475569' }}>
                  {inst.nivel || '-'}
                </span>
              </td>
              <td style={{ padding: 10 }}>{inst.departamento || '-'}</td>
              {userRole === 'master' && (
                <td style={{ padding: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {inst.kit_nombre ? (
                      <div style={{ fontSize: '0.85rem' }}>
                        <span style={{ fontWeight: 600 }}>{inst.kit_nombre}</span>
                        <br />
                        <span style={{ color: 'var(--muted)' }}>Cant: {inst.kit_cantidad || 0}</span>
                      </div>
                    ) : (
                      <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>Sin kit</span>
                    )}
                    <button 
                      onClick={() => setAssignKitModal({ open: true, instId: inst.id, kit_id: inst.kit_id || '', kit_cantidad: inst.kit_cantidad || '', instNombre: inst.nombre })}
                      style={{ margin: 0, padding: '4px 8px', background: 'transparent', border: '1px solid var(--border)', color: 'var(--dark)' }}
                      title="Asignar Kit"
                    >
                      <ActionIcon name="editar" size={14} />
                    </button>
                  </div>
                </td>
              )}
            </tr>
          ))}
          {filteredInstituciones.length === 0 && (
            <tr>
              <td colSpan="5" style={{ padding: 20, textAlign: 'center', color: 'var(--muted)' }}>No se encontraron instituciones con los filtros aplicados.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

// Fix for default markers
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
})

export function createMarkerIcon(status, pedido_status, supervisorMode) {
  let color = 'red'
  if (supervisorMode) {
    if (status === 'sin_kit') {
      color = 'red'
    } else if (status === 'sin_solicitud') {
      color = 'yellow'
    } else if (status === 'solicitud_enviada') {
      color = 'orange'
    } else if (status === 'solicitud_aprobada') {
      color = 'green'
    }
  } else {
    if (status === 'retiraron') {
      color = 'green'
    } else if (pedido_status === 'con_pedido') {
      color = 'yellow'
    }
  }
  
  return L.icon({
    iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-${color}.png`,
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
  })
}

export function InstitucionesMapView({
  validInstituciones,
  groupedByEdificio,
  supervisorMode,
  handleSelectEdificio,
  selectedEdificioKey,
  selectedInstituciones,
  cuesDelEdificio,
  pedidosError,
  expandedInstitucionId,
  pedidosByInstitucion,
  handleToggleInstitucion,
  loadingPedidosId,
}) {
  return (
    <div className="instituciones-map-layout">
      {/* Mapa */}
      <div className="instituciones-map-container" style={{ isolation: 'isolate' }}>
        {validInstituciones.length === 0 ? (
          <div style={{ padding: 20, color: 'var(--muted)' }}>
            No hay instituciones georreferenciadas para mostrar en el mapa con los filtros actuales.
          </div>
        ) : (
          <MapContainer
            center={[-31.5375, -68.5364]}
            zoom={10}
            minZoom={9}
            maxZoom={15}
            style={{ height: '100%', width: '100%' }}
          >
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            />
            {Object.entries(groupedByEdificio).map(([buildingKey, insts]) => {
              const firstInst = insts[0]
              const lat = Number(firstInst.latitud)
              const lng = Number(firstInst.longitud)
              const cueCount = new Set(insts.map(i => i.cue)).size

              return (
                <Marker
                  key={buildingKey}
                  position={[lat, lng]}
                  icon={createMarkerIcon(firstInst.status, firstInst.pedido_status, supervisorMode)}
                  eventHandlers={{ click: () => handleSelectEdificio(buildingKey) }}
                >
                  <Popup>
                    <div>
                      <strong>Edificio: {firstInst.cui || 'Sin CUI'}</strong>
                      <div>{cueCount} CUE(s) - {insts.length} escuela(s)</div>
                      <div style={{ marginTop: 6, color: '#6b7280', fontSize: '0.85rem' }}>Hace click en el pin para ver las CUE del edificio.</div>
                    </div>
                  </Popup>
                </Marker>
              )
            })}
          </MapContainer>
        )}
      </div>

      {/* Panel derecho */}
      <aside className="instituciones-map-aside">
        <h3 style={{ marginTop: 4 }}>CUE por Edificio</h3>

        {!selectedEdificioKey && (
          <p style={{ color: 'var(--muted)', marginTop: 8 }}>
            Seleccioná un pin en el mapa para ver las CUE del edificio y los últimos egresos.
          </p>
        )}

        {selectedEdificioKey && (
          <>
            <p style={{ marginTop: 8, marginBottom: 12 }}>
              <strong>Edificio:</strong> {selectedInstituciones[0]?.cui || selectedEdificioKey}
            </p>

            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: '0.85rem', color: 'var(--muted)', marginBottom: 6 }}>CUE en este edificio</div>
              {cuesDelEdificio.length === 0 ? (
                <div style={{ color: 'var(--muted)' }}>Sin CUE registrados</div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {cuesDelEdificio.map(cue => (
                    <span key={cue} className="badge">{cue}</span>
                  ))}
                </div>
              )}
            </div>

            {pedidosError && <div className="msg show msg-error">{pedidosError}</div>}

            <div style={{ display: 'grid', gap: 10 }}>
              {selectedInstituciones.map(inst => {
                const expanded = expandedInstitucionId === inst.id
                const pedidos = pedidosByInstitucion[inst.id] || []

                return (
                  <div key={inst.id} style={{ border: '1px solid var(--border)', borderRadius: 6, overflow: 'hidden' }}>
                    <button
                      type="button"
                      onClick={() => handleToggleInstitucion(inst)}
                      style={{
                        width: '100%',
                        margin: 0,
                        borderRadius: 0,
                        textAlign: 'left',
                        justifyContent: 'space-between',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        background: '#f9fafb',
                        color: 'var(--dark)',
                        border: 'none',
                        minHeight: 46,
                        padding: '10px 12px'
                      }}
                    >
                      <span>{inst.nombre}</span>
                      <span style={{ fontSize: 12, color: 'var(--muted)' }}>{expanded ? 'Ocultar' : 'Ver egresos'}</span>
                    </button>

                    {expanded && (
                      <div style={{ padding: 10, background: '#fff' }}>
                        {loadingPedidosId === inst.id && <p style={{ margin: 0, color: 'var(--muted)' }}>Cargando egresos...</p>}

                        {loadingPedidosId !== inst.id && pedidos.length === 0 && (
                          <p style={{ margin: 0, color: 'var(--muted)' }}>Sin egresos registrados.</p>
                        )}

                        {loadingPedidosId !== inst.id && pedidos.length > 0 && (
                          <ul style={{ margin: 0, paddingLeft: 18 }}>
                            {pedidos.map(p => (
                              <li key={p.id} style={{ marginBottom: 6 }}>
                                #{p.id} - {p.producto_nombre || '-'} x {p.cantidad} {p.unidad_medida || ''} - Egreso - {new Date(p.created_at).toLocaleDateString('es-AR')}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </>
        )}
      </aside>
    </div>
  )
}

export function AssignKitModal({
  assignKitModal,
  setAssignKitModal,
  handleSaveAssignKit,
  kits,
  savingKit,
}) {
  if (!assignKitModal.open) return null

  return (
    <div
      style={{ 
        position: 'fixed', 
        inset: 0, 
        background: 'rgba(15, 23, 42, 0.6)', 
        backdropFilter: 'blur(8px)',
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        zIndex: 1000, 
        padding: 16 
      }}
      onClick={(e) => { if (e.target === e.currentTarget) setAssignKitModal({ ...assignKitModal, open: false }) }}
    >
      <div style={{ 
        background: '#ffffff', 
        padding: 32, 
        borderRadius: 16, 
        width: '100%',
        maxWidth: '500px',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)'
      }}>
        <h3 style={{ marginTop: 0, color: '#1e3a8a' }}>Asignar Kit</h3>
        <p style={{ color: 'var(--muted)', fontSize: '0.9rem', marginBottom: 20 }}>
          Escuela: <strong>{assignKitModal.instNombre}</strong>
        </p>
        <form onSubmit={handleSaveAssignKit}>
          <div style={{ marginBottom: 16 }}>
            <label>Kit Asignado</label>
            <select
              value={assignKitModal.kit_id}
              onChange={(e) => setAssignKitModal({ ...assignKitModal, kit_id: e.target.value })}
              style={{ width: '100%' }}
            >
              <option value="">Ninguno</option>
              {kits.map(k => <option key={k.id} value={k.id}>{k.nombre}</option>)}
            </select>
          </div>
          <div style={{ marginBottom: 24 }}>
            <label>Cantidad de Kits</label>
            <input
              type="number"
              min="0"
              value={assignKitModal.kit_cantidad}
              onChange={(e) => setAssignKitModal({ ...assignKitModal, kit_cantidad: e.target.value })}
              style={{ width: '100%' }}
              placeholder="0"
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
            <button 
              type="button" 
              className="secondary" 
              onClick={() => setAssignKitModal({ ...assignKitModal, open: false })}
            >
              Cancelar
            </button>
            <button type="submit" disabled={savingKit}>
              {savingKit ? 'Guardando...' : 'Guardar asignación'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
