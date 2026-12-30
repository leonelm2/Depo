import ActionIcon from '../ui/ActionIcon'
import { ESTADO_BADGE, TrafficLightIcon, HistoryIcon, ClipboardIcon } from './comprasUtils'

export default function ComprasLicitacionSection({
  estadoDirectores,
  setDevolucionModal,
  planillas,
  handleVerDetalle,
  consolidadoSearch,
  setConsolidadoSearch,
  handleExportCSV,
  consolidado,
  loading,
  filteredConsolidado,
  isMaster,
}) {
  return (
    <div>
      <section className="card" style={{ padding: 24, marginBottom: 24, minHeight: 'auto', width: '100%', borderRadius: 16 }}>
        <h3 style={{ marginTop: 0, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10, fontSize: '1.1rem', fontWeight: 700 }}>
          <span style={{ display: 'flex', alignItems: 'center', color: '#1e3a8a' }}><TrafficLightIcon /></span> Estado de envío por Director de Área
        </h3>
        <table style={{ marginBottom: 0 }}>
          <thead>
            <tr style={{ background: '#f8fafc' }}>
              <th style={{ padding: '12px 16px' }}>DIRECCIÓN DE ÁREA</th>
              <th style={{ textAlign: 'center', padding: '12px 16px' }}>ESTADO</th>
              <th style={{ textAlign: 'center', padding: '12px 16px' }}>ACCIÓN</th>
            </tr>
          </thead>
          <tbody>
            {estadoDirectores.length === 0 ? (
              <tr>
                <td colSpan={3} style={{ textAlign: 'center', padding: 24, color: 'var(--muted)' }}>
                  No hay direcciones de área registradas.
                </td>
              </tr>
            ) : (
              estadoDirectores.map((dir) => {
                const pid = dir.planilla_id
                return (
                  <tr key={dir.direccion_area} style={{ borderBottom: '1px solid rgba(29,37,45,0.05)' }}>
                    <td style={{ fontWeight: 700, padding: '12px 16px' }}>{dir.direccion_area || 'Sin dirección'}</td>
                    <td style={{ textAlign: 'center', padding: '12px 16px' }}>
                      {dir.enviado ? (
                        <span style={{ color: '#0f5132', background: '#d1fae5', padding: '4px 12px', borderRadius: 12, fontSize: '0.78rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          ✓ Enviado
                        </span>
                      ) : (
                        <span style={{ color: '#92400e', background: '#fef3c7', padding: '4px 12px', borderRadius: 12, fontSize: '0.78rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          ⏳ Pendiente
                        </span>
                      )}
                    </td>
                    <td style={{ textAlign: 'center', padding: '12px 16px', minWidth: 150 }}>
                      {dir.enviado && pid && !isMaster ? (
                        <button
                          onClick={() => setDevolucionModal({
                            planillaId: pid,
                            motivo: '',
                            loading: false,
                            directorArea: dir.direccion_area
                          })}
                          style={{
                            background: 'rgba(185, 28, 28, 0.08)',
                            color: '#b91c1c',
                            border: '1px solid rgba(185, 28, 28, 0.2)',
                            borderRadius: 8,
                            padding: '6px 14px',
                            cursor: 'pointer',
                            fontSize: '0.82rem',
                            fontWeight: 600,
                            transition: 'all 0.2s ease',
                            margin: 0,
                            width: 'auto'
                          }}
                          onMouseOver={e => e.currentTarget.style.background = 'rgba(185, 28, 28, 0.15)'}
                          onMouseOut={e => e.currentTarget.style.background = 'rgba(185, 28, 28, 0.08)'}
                        >
                          Devolver
                        </button>
                      ) : (
                        <span style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>—</span>
                      )}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </section>

      <section className="card" style={{ padding: 24, marginBottom: 24, minHeight: 'auto', width: '100%', borderRadius: 16 }}>
        <h3 style={{ marginTop: 0, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10, fontSize: '1.1rem', fontWeight: 700 }}>
          <span style={{ display: 'flex', alignItems: 'center', color: '#1e3a8a' }}><HistoryIcon /></span> Historial de Resúmenes Enviados
        </h3>
        <table style={{ marginBottom: 0 }}>
          <thead>
            <tr style={{ background: '#f8fafc' }}>
              <th style={{ padding: '12px 16px' }}>AÑO</th>
              <th style={{ padding: '12px 16px' }}>DIRECTOR DE ÁREA</th>
              <th style={{ padding: '12px 16px' }}>NIVEL</th>
              <th style={{ padding: '12px 16px' }}>ESTADO</th>
              <th style={{ padding: '12px 16px' }}>FECHA ENVÍO</th>
              <th style={{ padding: '12px 16px' }}>ACCIONES</th>
            </tr>
          </thead>
          <tbody>
            {planillas.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: 24, color: 'var(--muted)' }}>
                  No hay resúmenes enviados aún.
                </td>
              </tr>
            ) : (
              planillas.map((p) => (
                <tr key={p.id} style={{ borderBottom: '1px solid rgba(29,37,45,0.05)' }}>
                  <td style={{ padding: '12px 16px' }}>{p.anio}</td>
                  <td style={{ fontWeight: 600, padding: '12px 16px' }}>{`${p.director_nombre || ''} ${p.director_apellido || ''}`.trim()}</td>
                  <td style={{ padding: '12px 16px' }}>{p.nivel_educativo || '-'}</td>
                  <td style={{ padding: '12px 16px' }}>
                    <span className={`badge badge-${ESTADO_BADGE[p.estado] || 'pendiente'}`}>
                      {p.estado}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px' }}>{p.enviada_at ? new Date(p.enviada_at).toLocaleString('es-AR') : '-'}</td>
                  <td style={{ padding: '12px 16px' }}>
                    <button
                      className="secondary"
                      style={{ padding: '6px 12px', fontSize: '0.82rem', borderRadius: 8, margin: 0, width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      onClick={() => handleVerDetalle(p.id)}
                    >
                      <ActionIcon name="verdetalle" size={15} />
                      Ver Detalle
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      <section className="card" style={{ padding: 24, minHeight: 'auto', width: '100%', borderRadius: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 20, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: 'rgba(30, 58, 138, 0.08)',
              color: '#1e3a8a',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <ClipboardIcon />
            </div>
            <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--dark)', fontWeight: 700 }}>Consolidado general</h3>
          </div>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', flex: 1, justifyContent: 'flex-end', maxWidth: '600px' }}>
            <input
              type="text"
              placeholder="Buscar producto consolidado..."
              value={consolidadoSearch}
              onChange={e => setConsolidadoSearch(e.target.value)}
              style={{
                padding: '8px 12px',
                borderRadius: 8,
                border: '1px solid var(--border)',
                fontSize: '0.85rem',
                outline: 'none',
                minWidth: 0,
                width: '100%',
                maxWidth: '300px'
              }}
            />
            <button className="secondary" onClick={handleExportCSV} disabled={!consolidado.length} style={{ padding: '8px 16px', fontSize: '0.85rem', borderRadius: 8, margin: 0, width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <ActionIcon name="excel" size={15} /> Exportar Consolidado (CSV)
            </button>
          </div>
        </div>

        {loading ? (
          <div className="sv-empty-state">Generando consolidado...</div>
        ) : filteredConsolidado.length === 0 ? (
          <div className="sv-empty-state">No se encontraron productos en el consolidado.</div>
        ) : (
          <table style={{ marginBottom: 0 }}>
            <thead>
              <tr style={{ background: '#f8fafc' }}>
                <th style={{ padding: '12px 16px' }}>PRODUCTO</th>
                <th style={{ textAlign: 'center', padding: '12px 16px' }}>CANTIDAD TOTAL</th>
                <th style={{ padding: '12px 16px' }}>UNIDAD</th>
              </tr>
            </thead>
            <tbody>
              {filteredConsolidado.map((item) => (
                <tr key={item.producto_id} style={{ borderBottom: '1px solid rgba(29,37,45,0.05)' }}>
                  <td style={{ fontWeight: 600, padding: '12px 16px' }}>{item.producto}</td>
                  <td style={{ textAlign: 'center', fontSize: '1.05rem', fontWeight: 800, color: 'var(--primary)', padding: '12px 16px' }}>
                    {item.cantidad_total}
                  </td>
                  <td style={{ color: 'var(--muted)', padding: '12px 16px' }}>{item.unidad_medida}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
