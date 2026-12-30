import SeguimientoEnviosPanel from './SeguimientoEnviosPanel'

export default function OperadorDirectoView(props) {
  const {
    opDepartamento,
    setOpDepartamento,
    opEscuelaBusqueda,
    setOpEscuelaBusqueda,
    buscarEscuelasOperador,
    todosDepartamentos,
    selectedDeposito,
    setSelectedDeposito,
    depositos,
    opFechaSalida,
    setOpFechaSalida,
    loadingOp,
    opDetalleDepto,
    setOpDetalleDepto,
    opEntregas,
    setOpEntregas,
    savingOp,
    handleConfirmarEnvioOperadorDirecto,
    isMaster,
  } = props

  return (
    <section>
      <div style={{ marginBottom: 16 }}>
        <h3 style={{ marginTop: 0 }}>Armar Envío Directo por Operador</h3>
        <p style={{ color: 'var(--muted)', fontSize: '0.9rem', marginTop: 4 }}>
          Selecciona un Departamento o busca una Escuela para armar el envío directamente respetando el saldo disponible de su asignación anual.
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 16, background: '#f8fafc', padding: 16, borderRadius: 10, border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ flex: '1 1 200px', minWidth: 0 }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 600, display: 'block', marginBottom: 4 }}>Departamento:</label>
            <select
              value={opDepartamento}
              onChange={(e) => {
                const val = e.target.value
                setOpDepartamento(val)
                buscarEscuelasOperador(val, opEscuelaBusqueda)
              }}
              style={{ width: '100%', padding: '8px 12px', borderRadius: 8 }}
            >
              <option value="">-- Todos los Departamentos --</option>
              {todosDepartamentos.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          <div style={{ flex: '1 1 200px', minWidth: 0 }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 600, display: 'block', marginBottom: 4 }}>Buscar Escuela (Nombre o CUE):</label>
            <input
              type="text"
              placeholder="Ej: Escuela Normal, CUE 700..."
              value={opEscuelaBusqueda}
              onChange={(e) => setOpEscuelaBusqueda(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') buscarEscuelasOperador(opDepartamento, opEscuelaBusqueda)
              }}
              style={{ width: '100%', padding: '8px 12px', borderRadius: 8 }}
            />
          </div>

          <button
            type="button"
            className="primary"
            onClick={() => buscarEscuelasOperador(opDepartamento, opEscuelaBusqueda)}
            style={{ alignSelf: 'flex-end', height: 38, width: 'auto', margin: 0 }}
          >
            🔍 Buscar Escuelas
          </button>
        </div>

        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center', paddingTop: 8, borderTop: '1px dashed #cbd5e1' }}>
          <div style={{ flex: '1 1 220px', minWidth: 0 }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 600, display: 'block', marginBottom: 4 }}>Depósito Origen:</label>
            <select
              value={selectedDeposito}
              onChange={(e) => setSelectedDeposito(e.target.value)}
              style={{ padding: '8px 12px', borderRadius: 8, width: '100%', minWidth: 0 }}
            >
              {depositos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
            </select>
          </div>

          <div>
            <label style={{ fontSize: '0.85rem', fontWeight: 600, display: 'block', marginBottom: 4 }}>Fecha Salida del Camión:</label>
            <input
              type="date"
              value={opFechaSalida}
              onChange={(e) => setOpFechaSalida(e.target.value)}
              style={{ padding: '7px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
          </div>
        </div>
      </div>

      {loadingOp ? (
        <div className="sv-empty-state">Buscando escuelas...</div>
      ) : !opDetalleDepto?.solicitudes || opDetalleDepto.solicitudes.length === 0 ? (
        <div className="sv-empty-state">No se encontraron escuelas con asignación anual aprobada disponible.</div>
      ) : (
        <>
          {(opDetalleDepto.solicitudes || []).map((sol) => (
            <div key={sol.id} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 14, marginBottom: 16, background: '#fff' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                <div>
                  <strong style={{ fontSize: '1rem' }}>{sol.institucion_nombre}</strong>
                  <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
                    CUE: {sol.cue || '-'} | Depto: {sol.departamento} | Asignación Anual Aprobada
                  </div>
                </div>
              </div>

              <div className="table-scroll-wrap">
              <table>
                <thead>
                  <tr style={{ background: '#f8fafc' }}>
                    <th>Producto</th>
                    <th style={{ textAlign: 'center' }}>Adjudicado Anual</th>
                    <th style={{ textAlign: 'center' }}>Entregado Previo</th>
                    <th style={{ textAlign: 'center' }}>Saldo Disponible</th>
                    <th style={{ textAlign: 'center', width: 160 }}>Cargar en Palet</th>
                  </tr>
                </thead>
                <tbody>
                  {(sol.productos_pedido_anual || []).map((item) => {
                    const cantAnual = Number(item.cantidad_anual || 0)
                    const entregado = Number(item.cantidad_entregada_total || 0)
                    const saldo = Math.max(0, cantAnual - entregado)
                    const valCurrent = opEntregas[sol.id_institucion]?.[item.producto_id] || ''

                    return (
                      <tr key={`${sol.id_institucion}-${item.producto_id}`}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{item.producto_nombre}</div>
                          <div style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>{item.unidad_medida || '-'}</div>
                        </td>
                        <td style={{ textAlign: 'center' }}>{cantAnual}</td>
                        <td style={{ textAlign: 'center' }}>{entregado}</td>
                        <td style={{ textAlign: 'center', fontWeight: 700, color: saldo > 0 ? '#15803d' : '#991b1b' }}>{saldo}</td>
                        <td style={{ textAlign: 'center' }}>
                          <input
                            type="number"
                            min="0"
                            max={saldo}
                            value={valCurrent}
                            placeholder={`0-${saldo}`}
                            disabled={isMaster || saldo <= 0}
                            onChange={(e) => {
                              const val = e.target.value
                              setOpEntregas(prev => ({
                                ...prev,
                                [sol.id_institucion]: {
                                  ...(prev[sol.id_institucion] || {}),
                                  [item.producto_id]: val
                                }
                              }))
                            }}
                            style={{ width: 110, textAlign: 'center' }}
                          />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              </div>
            </div>
          ))}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16 }}>
            <button className="secondary" onClick={() => setOpDetalleDepto(null)} disabled={savingOp}>
              Limpiar Selección
            </button>
            {!isMaster && (
              <button className="primary" onClick={handleConfirmarEnvioOperadorDirecto} disabled={savingOp}>
                {savingOp ? 'Guardando Palet...' : '📦 Confirmar Armado de Palet'}
              </button>
            )}
          </div>

          <SeguimientoEnviosPanel {...props} />
        </>
      )}
    </section>
  )
}
