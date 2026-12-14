import { printMovimiento } from '../../utils/printHelpers'
import ActionIcon from '../ui/ActionIcon'
import { TIPO_COLORS } from './InicioShared'

export default function InicioModals({
  modalType,
  setModalType,
  stats,
  sinStockList,
  movimientosModalInfo,
  setMovimientosModalInfo,
  movimientosList,
  isOperadorCivico,
}) {
  return (
    <>
      {modalType && (
        <div
          className="dashboard-modal-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) setModalType(null)
          }}
        >
          <div className="dashboard-modal-panel">
            <div className="dashboard-section-head">
              <div>
                <h3>{modalType === 'stock_bajo' ? 'Productos con stock bajo' : 'Productos sin stock'}</h3>
                <p>Detalle del inventario filtrado.</p>
              </div>
            </div>

            <table>
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Categoria</th>
                  <th>Stock actual</th>
                  <th>Minimo</th>
                </tr>
              </thead>
              <tbody>
                {(modalType === 'stock_bajo' ? stats.stock_bajo : sinStockList).length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', color: 'var(--muted)' }}>
                      No hay productos para mostrar
                    </td>
                  </tr>
                ) : (
                  (modalType === 'stock_bajo' ? stats.stock_bajo : sinStockList).map((producto) => (
                    <tr key={producto.id}>
                      <td style={{ fontWeight: 600 }}>{producto.nombre}</td>
                      <td>{producto.categoria || '-'}</td>
                      <td style={{ color: producto.stock_actual === 0 ? '#b91c1c' : '#92400e', fontWeight: 700 }}>
                        {producto.stock_actual}
                      </td>
                      <td>{producto.stock_minimo}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
              <button type="button" className="secondary" onClick={() => setModalType(null)}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {movimientosModalInfo && (
        <div
          className="dashboard-modal-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) setMovimientosModalInfo(null)
          }}
        >
          <div className="dashboard-modal-panel">
            <div className="dashboard-section-head">
              <div>
                <h3>{movimientosModalInfo.titulo}</h3>
                <p>Detalle de los movimientos registrados.</p>
              </div>
            </div>

            {movimientosList === null ? (
              <p style={{ textAlign: 'center', color: 'var(--muted)', padding: '20px' }}>Cargando movimientos...</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Tipo</th>
                    <th>Producto</th>
                    <th>Cantidad</th>
                    <th>{isOperadorCivico ? 'Destino / Dependencia' : 'Institución / Destino'}</th>
                    <th>Usuario</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {movimientosList.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', color: 'var(--muted)' }}>
                        No hay movimientos para mostrar en esta categoría
                      </td>
                    </tr>
                  ) : (
                    movimientosList.map((mov) => {
                      const tipoStyle = TIPO_COLORS[mov.tipo] || {}
                      const destinoLabel = isOperadorCivico
                        ? (mov.dependencia_destino ? `🏛️ ${mov.dependencia_destino}` : (mov.institucion ? `🏫 ${mov.institucion}` : '-'))
                        : (mov.institucion || '-')
                      return (
                        <tr key={mov.id}>
                          <td>{new Date(mov.fecha).toLocaleDateString('es-AR')}</td>
                          <td>
                            <span className="badge" style={{ background: tipoStyle.bg, color: tipoStyle.color }}>
                              {mov.tipo}
                            </span>
                          </td>
                          <td style={{ fontWeight: 600 }}>{mov.producto || '-'}</td>
                          <td style={{ textAlign: 'center' }}>{mov.cantidad}</td>
                          <td>{destinoLabel}</td>
                          <td>{mov.usuario || '-'}</td>
                          <td>
                            <button
                              type="button"
                              className="secondary"
                              onClick={() => printMovimiento(mov)}
                              style={{ width: 'auto', margin: 0, padding: '4px 10px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                            >
                              <ActionIcon name="imprimir" size={14} />
                              Imprimir
                            </button>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
              <button type="button" className="secondary" onClick={() => setMovimientosModalInfo(null)}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
