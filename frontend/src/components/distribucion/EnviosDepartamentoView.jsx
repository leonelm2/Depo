import SeguimientoEnviosPanel from './SeguimientoEnviosPanel'

export default function EnviosDepartamentoView(props) {
  const {
    detalleDepartamento,
    setDetalleDepartamento,
    loadingEnvio,
    departamentosEnvio,
    verDetalleDepartamento,
    savingEnvio,
    selectedDeposito,
    setSelectedDeposito,
    depositos,
    tipoEnvio,
    setTipoEnvio,
    selectedSede,
    setSelectedSede,
    escuelasSede,
    totalSolicitudesConCarga,
    anioActual,
    resumenEgresos,
    expandedSols,
    toggleSolicitudDetalle,
    handleConfirmarEgresoDepartamento,
    isMaster,
  } = props

  if (!detalleDepartamento) {
    if (loadingEnvio) return <div className="sv-empty-state">Buscando departamentos con envíos pendientes...</div>
    if (departamentosEnvio.length === 0) return <div className="sv-empty-state">No hay solicitudes con envío pendientes.</div>

    return (
      <>
        <table>
          <thead>
            <tr style={{ background: '#f8fafc' }}>
              <th>DEPARTAMENTO</th>
              <th style={{ textAlign: 'center' }}>SOLICITUDES</th>
              <th style={{ textAlign: 'center' }}>ESCUELAS</th>
              <th style={{ textAlign: 'center' }}>PRODUCTOS</th>
              <th style={{ textAlign: 'center' }}>CANTIDAD TOTAL PENDIENTE</th>
              <th style={{ textAlign: 'right' }}>ACCIONES</th>
            </tr>
          </thead>
          <tbody>
            {departamentosEnvio.map((d) => (
              <tr key={d.departamento}>
                <td style={{ fontWeight: 700 }}>{d.departamento}</td>
                <td style={{ textAlign: 'center' }}>{d.cantidad_solicitudes}</td>
                <td style={{ textAlign: 'center' }}>{d.cantidad_escuelas}</td>
                <td style={{ textAlign: 'center' }}>{d.cantidad_productos}</td>
                <td style={{ textAlign: 'center' }}>{d.cantidad_total_pendiente}</td>
                <td style={{ textAlign: 'right' }}>
                  <button onClick={() => verDetalleDepartamento(d.departamento)}>{isMaster ? 'Ver Detalle' : 'Ver Detalle y Armar Egreso'}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <p style={{ marginTop: 10, color: 'var(--muted)', fontSize: '0.88rem' }}>
          Para ver qué solicitó cada escuela y las instituciones faltantes por solicitar retiro, entrá al detalle del departamento.
        </p>

        <SeguimientoEnviosPanel {...props} />
      </>
    )
  }

  return (
    <section>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <button className="secondary" onClick={() => setDetalleDepartamento(null)} disabled={savingEnvio}>Volver a departamentos</button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', maxWidth: '100%' }}>
          <label style={{ fontSize: '0.85rem' }}>Depósito de origen:</label>
          <select
            value={selectedDeposito}
            onChange={(e) => setSelectedDeposito(e.target.value)}
            style={{ padding: '8px 12px', borderRadius: 8, minWidth: 0, width: 'min(260px, 100%)' }}
          >
            {depositos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
          </select>
        </div>
      </div>

      <div style={{ background: '#f8fafc', padding: '12px 16px', borderRadius: 8, border: '1px solid #e2e8f0', marginBottom: 16, display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
        <div>
          <label style={{ fontSize: '0.9rem', fontWeight: 600, display: 'block', marginBottom: 6 }}>Metodología de Envío</label>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
              <input type="radio" name="tipoEnvio" value="directo" checked={tipoEnvio === 'directo'} onChange={(e) => setTipoEnvio(e.target.value)} />
              <span>Envío Directo a Escuelas</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
              <input type="radio" name="tipoEnvio" value="escuela_sede" checked={tipoEnvio === 'escuela_sede'} onChange={(e) => setTipoEnvio(e.target.value)} />
              <span>Agrupado en Escuela Sede</span>
            </label>
          </div>
        </div>
        {tipoEnvio === 'escuela_sede' && (
          <div style={{ flex: '1 1 220px', minWidth: 0 }}>
            <label style={{ fontSize: '0.9rem', fontWeight: 600, display: 'block', marginBottom: 6 }}>Seleccionar Escuela Sede (Cabecera)</label>
            <select value={selectedSede} onChange={(e) => setSelectedSede(e.target.value)} style={{ padding: '8px 12px', borderRadius: 8, width: '100%', borderColor: '#cbd5e1' }}>
              <option value="">-- Seleccionar Institución Sede --</option>
              {(escuelasSede || []).map((inst) => (
                <option key={inst.id_institucion} value={inst.id_institucion}>
                  {inst.nombre} {inst.cue ? `(CUE: ${inst.cue})` : ''}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <h3 style={{ borderBottom: '2px solid var(--primary)', paddingBottom: 10, marginBottom: 10 }}>
        Departamento: {detalleDepartamento.departamento}
      </h3>
      <p style={{ marginTop: 0, color: 'var(--muted)' }}>
        Solicitudes con carga actual: {totalSolicitudesConCarga}. Año operativo: {detalleDepartamento.anio || anioActual}.
      </p>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <div className="badge" style={{ background: '#eff6ff', color: '#1d4ed8' }}>
          Solicitudes: {detalleDepartamento.resumen?.total_solicitudes || 0}
        </div>
        <div className="badge" style={{ background: '#f0fdf4', color: '#166534' }}>
          Escuelas con solicitud: {detalleDepartamento.resumen?.total_escuelas || 0}
        </div>
        <div className="badge" style={{ background: '#fff7ed', color: '#9a3412' }}>
          Cantidad solicitada pendiente: {detalleDepartamento.resumen?.total_cantidad || 0}
        </div>
      </div>

      {resumenEgresos.length > 0 && (
        <div style={{ background: '#fff7ed', border: '2px solid #fb923c', borderRadius: 10, padding: 14, marginBottom: 20 }}>
          <h4 style={{ margin: '0 0 10px 0', color: '#9a3412', display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>📦</span> Resumen consolidado de productos a egresar
          </h4>
          <table style={{ marginBottom: 0 }}>
            <thead>
              <tr style={{ background: '#ffedd5' }}>
                <th style={{ textAlign: 'left' }}>Producto</th>
                <th style={{ textAlign: 'center', width: 120 }}>Total a enviar</th>
                <th style={{ textAlign: 'center', width: 120 }}>Unidad</th>
              </tr>
            </thead>
            <tbody>
              {resumenEgresos.map(p => (
                <tr key={p.producto_id}>
                  <td style={{ fontWeight: 600 }}>{p.producto_nombre}</td>
                  <td style={{ textAlign: 'center', fontWeight: 700, fontSize: '1.05rem', color: '#c2410c' }}>{p.cantidad}</td>
                  <td style={{ textAlign: 'center', color: 'var(--muted)' }}>{p.unidad_medida}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(detalleDepartamento.solicitudes || []).map((solicitud) => {
        const isExpanded = !!expandedSols[solicitud.id]
        const productosSolicitados = (solicitud.productos_pedido_anual || []).filter(p => p.en_solicitud && Number(p.cantidad_solicitada_solicitud) > 0)
        const totalASolicitar = productosSolicitados.reduce((acc, p) => acc + Number(p.cantidad_solicitada_solicitud), 0)
        return (
          <div key={solicitud.id} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 14, marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: '1rem' }}>{solicitud.institucion_nombre}</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: 2 }}>
                  Solicitud #{solicitud.id} | CUE: {solicitud.cue || '-'} | Estado: {solicitud.estado}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                  <span className="badge" style={{ background: '#dcfce7', color: '#166534' }}>
                    A enviar: {totalASolicitar}
                  </span>
                  <span className="badge" style={{ background: '#f8fafc', color: '#334155' }}>
                    {productosSolicitados.length} producto{productosSolicitados.length !== 1 ? 's' : ''}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="secondary"
                style={{ width: 'auto', margin: 0, fontSize: '0.85rem', padding: '5px 12px' }}
                onClick={() => toggleSolicitudDetalle(solicitud.id)}
              >
                {isExpanded ? '▲ Ocultar detalle' : '▼ Ver detalle de productos'}
              </button>
            </div>

            {isExpanded && (
              productosSolicitados.length === 0 ? (
                <div style={{ color: 'var(--muted)', fontSize: '0.85rem', fontStyle: 'italic', padding: '8px 0' }}>
                  No hay productos solicitados en esta solicitud.
                </div>
              ) : (
                <table style={{ marginBottom: 0 }}>
                  <thead>
                    <tr style={{ background: '#f0fdf4' }}>
                      <th>Producto</th>
                      <th style={{ textAlign: 'center' }}>Unidad</th>
                      <th style={{ textAlign: 'center', width: 140 }}>Cantidad a enviar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {productosSolicitados.map((item) => (
                      <tr key={solicitud.id + '-' + item.producto_id}>
                        <td style={{ fontWeight: 600 }}>{item.producto_nombre}</td>
                        <td style={{ textAlign: 'center', color: 'var(--muted)' }}>{item.unidad_medida || '-'}</td>
                        <td style={{ textAlign: 'center' }}>
                          <span style={{
                            display: 'inline-block',
                            background: '#dcfce7',
                            color: '#166534',
                            fontWeight: 700,
                            fontSize: '1rem',
                            borderRadius: 6,
                            padding: '4px 16px',
                            minWidth: 60
                          }}>
                            {item.cantidad_solicitada_solicitud}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            )}

            {!isExpanded && (
              <div style={{ color: 'var(--muted)', fontSize: '0.82rem', fontStyle: 'italic' }}>
                {productosSolicitados.length} producto{productosSolicitados.length !== 1 ? 's' : ''} — expandí para ver el detalle
              </div>
            )}
          </div>
        )
      })}

      <div style={{ marginTop: 18, borderTop: '1px solid #e2e8f0', paddingTop: 16 }}>
        <h4 style={{ margin: '0 0 8px 0' }}>Instituciones del departamento sin solicitud de retiro</h4>
        <p style={{ marginTop: 0, color: 'var(--muted)' }}>
          Información para gestión preventiva: escuelas con pedido anual aprobado y saldo pendiente que aún no iniciaron solicitud de retiro este año.
        </p>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
          <div className="badge" style={{ background: '#fef2f2', color: '#991b1b' }}>
            Instituciones faltantes: {detalleDepartamento.resumen_faltantes?.total_instituciones || 0}
          </div>
          <div className="badge" style={{ background: '#fffbeb', color: '#92400e' }}>
            Productos pendientes: {detalleDepartamento.resumen_faltantes?.total_productos_pendientes || 0}
          </div>
          <div className="badge" style={{ background: '#fff7ed', color: '#9a3412' }}>
            Cantidad pendiente total: {detalleDepartamento.resumen_faltantes?.total_cantidad_pendiente || 0}
          </div>
        </div>

        {(detalleDepartamento.faltantes_solicitud || []).length === 0 ? (
          <div className="sv-empty-state" style={{ marginTop: 8 }}>
            No hay instituciones faltantes por solicitar retiro en este departamento.
          </div>
        ) : (
          <table>
            <thead>
              <tr style={{ background: '#f8fafc' }}>
                <th>Institución</th>
                <th>CUE</th>
                <th style={{ textAlign: 'center' }}>Productos pendientes</th>
                <th style={{ textAlign: 'center' }}>Cantidad pendiente total</th>
              </tr>
            </thead>
            <tbody>
              {(detalleDepartamento.faltantes_solicitud || []).map((inst) => (
                <tr key={inst.id_institucion}>
                  <td style={{ fontWeight: 600 }}>{inst.institucion_nombre}</td>
                  <td>{inst.cue || '-'}</td>
                  <td style={{ textAlign: 'center' }}>{inst.productos_pendientes}</td>
                  <td style={{ textAlign: 'center' }}>{inst.cantidad_pendiente_total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
        <button className="secondary" onClick={() => setDetalleDepartamento(null)} disabled={savingEnvio}>{isMaster ? 'Volver' : 'Cancelar'}</button>
        {!isMaster && (
          <button className="primary" onClick={handleConfirmarEgresoDepartamento} disabled={savingEnvio}>
            {savingEnvio ? 'Registrando...' : 'Confirmar Egreso por Departamento'}
          </button>
        )}
      </div>

      <SeguimientoEnviosPanel {...props} />
    </section>
  )
}
