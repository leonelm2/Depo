import { Fragment } from 'react'
import ActionIcon from '../ui/ActionIcon'

export default function RecepcionHistorialSection({
  filterDesde,
  setFilterDesde,
  filterHasta,
  setFilterHasta,
  handleFilterApply,
  handleFilterClear,
  historialLoading,
  historialLotes,
  expandedHistorialLoteId,
  setExpandedHistorialLoteId,
  onPrintRemito,
  handleOpenFotoModal,
}) {
  return (
    <>
      {/* Division line */}
      <hr style={{ margin: '36px 0 28px 0', border: 'none', borderTop: '1px solid var(--border)' }} />

      {/* Historial Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <div>
          <h3 style={{ margin: 0 }}>Historial de Recepciones</h3>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: '0.85rem' }}>
            Listado de envíos confirmados y recibidos anteriormente
          </p>
        </div>
      </div>

      {/* Filtros Historial */}
      <div
        className="mov-filters-bar"
        style={{
          padding: 16,
          background: '#f8fafc',
          borderRadius: 10,
          marginBottom: 20,
          border: '1px solid var(--border)'
        }}
      >
        <div className="mov-filter-field">
          <label style={{ fontSize: '0.78rem', textTransform: 'uppercase', color: 'var(--muted)', fontWeight: 600, letterSpacing: 0.3 }}>Desde</label>
          <input type="date" value={filterDesde} onChange={e => setFilterDesde(e.target.value)} style={{ margin: 0 }} />
        </div>
        <div className="mov-filter-field">
          <label style={{ fontSize: '0.78rem', textTransform: 'uppercase', color: 'var(--muted)', fontWeight: 600, letterSpacing: 0.3 }}>Hasta</label>
          <input type="date" value={filterHasta} onChange={e => setFilterHasta(e.target.value)} style={{ margin: 0 }} />
        </div>
        <div className="mov-filter-actions">
          <button type="button" onClick={handleFilterApply} style={{ margin: 0, padding: '10px 16px', width: 'auto' }}>Filtrar</button>
          <button type="button" className="secondary" onClick={handleFilterClear} style={{ margin: 0, padding: '10px 16px', width: 'auto' }}>Limpiar</button>
        </div>
      </div>

      {/* Historial Table / State */}
      {historialLoading ? (
        <div className="sv-empty-state">Buscando historial de recepciones...</div>
      ) : historialLotes.length === 0 ? (
        <div className="sv-empty-state">No se encontraron recepciones en el historial.</div>
      ) : (
        <div className="table-scroll-wrap">
          <table>
            <thead>
              <tr style={{ background: '#f8fafc' }}>
                <th style={{ width: 100 }}>Lote #</th>
                <th>Zona</th>
                <th>Depósito Origen</th>
                <th>Fecha Recepción</th>
                <th>Estado</th>
                <th style={{ textAlign: 'right', width: 280 }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {historialLotes.map((lote) => {
                const isExpanded = expandedHistorialLoteId === lote.lote_id
                const formattedDate = lote.recibido_at
                  ? new Date(lote.recibido_at).toLocaleString('es-AR')
                  : '-'

                let badgeStyle = {
                  background: '#f1f5f9',
                  color: '#475569',
                }
                let estadoLabel = lote.lote_estado || 'recibido'
                if (lote.lote_estado === 'recibido_total') {
                  badgeStyle = { background: '#ecfdf5', color: '#065f46' }
                  estadoLabel = 'Recibido Total'
                } else if (lote.lote_estado === 'con_reclamos') {
                  badgeStyle = { background: '#fef2f2', color: '#b91c1c' }
                  estadoLabel = 'Con Reclamos'
                } else if (lote.lote_estado === 'parcialmente_recibido') {
                  badgeStyle = { background: '#fef3c7', color: '#d97706' }
                  estadoLabel = 'Parcial'
                }

                return (
                  <Fragment key={`hist-lote-${lote.lote_id}`}>
                    <tr>
                      <td style={{ fontWeight: 600 }}>#{lote.lote_id}</td>
                      <td>{lote.zona_nombre || '-'}</td>
                      <td>{lote.deposito_nombre || '-'}</td>
                      <td>{formattedDate}</td>
                      <td>
                        <span className="badge" style={{ ...badgeStyle, fontWeight: 600, padding: '4px 8px', borderRadius: 6, fontSize: '0.8rem' }}>
                          {estadoLabel}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 6, justifyContent: 'flex-end', width: '100%', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="secondary"
                            onClick={() => setExpandedHistorialLoteId(isExpanded ? null : lote.lote_id)}
                            style={{ margin: 0, padding: '6px 12px', fontSize: '0.85rem', width: 'auto', minHeight: 0, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                          >
                            <ActionIcon name="verdetalle" size={15} />
                            {isExpanded ? 'Ocultar Detalle' : 'Ver Detalle'}
                          </button>
                          <button
                            type="button"
                            className="secondary"
                            onClick={() => onPrintRemito(lote, lote.items)}
                            style={{ margin: 0, padding: '6px 12px', fontSize: '0.85rem', width: 'auto', minHeight: 0, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                          >
                            <ActionIcon name="imprimir" size={15} />
                            Reimprimir Remito
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr>
                        <td colSpan="6" style={{ background: '#f8fafc', padding: '16px 20px' }}>
                          <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, background: '#fff', padding: 14 }}>
                            <h4 style={{ margin: '0 0 12px 0', fontSize: '0.95rem', color: 'var(--dark)' }}>
                              Detalle de Productos Recibidos
                            </h4>
                            <div className="table-scroll-wrap">
                            <table style={{ margin: 0, background: '#fff' }}>
                              <thead>
                                <tr style={{ background: '#f1f5f9' }}>
                                  <th>Producto</th>
                                  <th style={{ textAlign: 'center', width: 100 }}>Planificado</th>
                                  <th style={{ textAlign: 'center', width: 100 }}>Recibido</th>
                                  <th style={{ textAlign: 'center', width: 100 }}>Dañado</th>
                                  <th style={{ textAlign: 'center', width: 90 }}>Coincide</th>
                                  <th>Observaciones / Detalle daño / Reclamo</th>
                                  <th>Evidencia (Fotos)</th>
                                </tr>
                              </thead>
                              <tbody>
                                {(lote.items || []).map((item) => {
                                  const itemImages = Array.isArray(item.imagenes) ? item.imagenes : []
                                  return (
                                    <tr key={`hist-item-${lote.lote_id}-${item.id_producto}`}>
                                      <td>
                                        <div style={{ fontWeight: 600 }}>{item.producto_nombre}</div>
                                        <div style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>{item.unidad_medida || '-'}</div>
                                      </td>
                                      <td style={{ textAlign: 'center' }}>{item.cantidad_planificada}</td>
                                      <td style={{ textAlign: 'center', fontWeight: 600, color: '#065f46' }}>{item.cantidad_recibida}</td>
                                      <td style={{ textAlign: 'center', fontWeight: 600, color: item.cantidad_danada > 0 ? '#b91c1c' : 'inherit' }}>
                                        {item.cantidad_danada}
                                      </td>
                                      <td style={{ textAlign: 'center' }}>{item.coincide_esperado ? 'Sí' : 'No'}</td>
                                      <td>
                                        {item.observaciones_directivo && (
                                          <div style={{ fontSize: '0.85rem', marginBottom: 4 }}>
                                            <strong>Obs:</strong> {item.observaciones_directivo}
                                          </div>
                                        )}
                                        {item.detalle_danio && (
                                          <div style={{ fontSize: '0.85rem', color: '#b91c1c', marginBottom: 4 }}>
                                            <strong>Daño:</strong> {item.detalle_danio}
                                          </div>
                                        )}
                                        {item.reclamo_directivo && (
                                          <div style={{ fontSize: '0.85rem', color: '#b91c1c' }}>
                                            <strong>Reclamo:</strong> {item.reclamo_directivo}
                                          </div>
                                        )}
                                        {!item.observaciones_directivo && !item.detalle_danio && !item.reclamo_directivo && '-'}
                                      </td>
                                      <td>
                                        {itemImages.length > 0 ? (
                                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                            {itemImages.map((img, idx) => (
                                              <div key={`hist-img-${img.id}-${idx}`} style={{ position: 'relative' }}>
                                                <img
                                                  alt={img.nombre || `evidencia-${idx}`}
                                                  src={`data:${img.mime_type || 'image/jpeg'};base64,${img.datos}`}
                                                  style={{
                                                    width: 40,
                                                    height: 40,
                                                    objectFit: 'cover',
                                                    borderRadius: 4,
                                                    border: '1px solid #e2e8f0',
                                                    cursor: 'pointer'
                                                  }}
                                                  onClick={() => handleOpenFotoModal(img)}
                                                />
                                              </div>
                                            ))}
                                          </div>
                                        ) : (
                                          <span style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Sin fotos</span>
                                        )}
                                      </td>
                                    </tr>
                                  )
                                })}
                              </tbody>
                            </table>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
