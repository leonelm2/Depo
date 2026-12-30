import { ProgressBar, formatDate } from './MiStockCommon'

export default function MiStockResumenTab({
  kit,
  itemsKit,
  totalPendienteRetirar,
  productosPendientesDeRetiro,
  depositoItems,
  totalStockActual,
  timelineFlujos,
  setActiveTab,
  handleQuickConsumir,
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="responsive-grid-2" style={{ gap: 16 }}>
        {/* Panel Izquierdo: Saldo del Kit */}
        <div style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 10,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
        }}>
          <div style={{
            padding: '14px 18px',
            background: '#f8fafc',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
          }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: '#0f172a' }}>
                Productos por retirar del Kit
              </h3>
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                {kit ? `${kit.nombre}` : 'Kit asignado a la escuela'}
              </span>
            </div>
            {kit && (
              <span style={{
                fontSize: '0.78rem',
                fontWeight: 700,
                padding: '3px 8px',
                borderRadius: 6,
                background: totalPendienteRetirar > 0 ? '#f1f5f9' : '#f0fdf4',
                color: totalPendienteRetirar > 0 ? '#334155' : '#166534',
                border: '1px solid #e2e8f0',
              }}>
                {totalPendienteRetirar > 0 ? `${totalPendienteRetirar} pendientes` : 'Completo'}
              </span>
            )}
          </div>

          <div style={{ padding: '16px 18px', flex: 1, display: 'flex', flexDirection: 'column' }}>
            {!kit ? (
              <div style={{
                textAlign: 'center',
                padding: '32px 16px',
                margin: 'auto 0',
                background: '#f8fafc',
                borderRadius: 8,
                border: '1px solid #e2e8f0',
              }}>
                <h4 style={{ margin: '0 0 6px', fontSize: '1rem', color: '#1e293b', fontWeight: 700 }}>
                  No tiene productos aún asignados
                </h4>
                <p style={{ margin: '0 auto 12px', maxWidth: 360, fontSize: '0.85rem', color: '#64748b', lineHeight: 1.5 }}>
                  Tu institución no cuenta con un kit escolar previamente aprobado o asignado. Cuando tu supervisión escolar cargue la asignación, aquí podrás consultar las cantidades aprobadas.
                </p>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  Contactá a tu supervisor escolar si necesitás gestionar la asignación.
                </span>
              </div>
            ) : productosPendientesDeRetiro.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '32px 16px', margin: 'auto 0' }}>
                <h4 style={{ margin: '0 0 4px', color: '#15803d', fontWeight: 700, fontSize: '0.98rem' }}>
                  Todo el kit ha sido retirado
                </h4>
                <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
                  No quedan unidades pendientes de retiro en el depósito central.
                </p>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
                  {productosPendientesDeRetiro.slice(0, 5).map((it) => {
                    const asignado = Number(it.cantidad_por_kit || 0) + Number(it.pedido_refuerzo || 0)
                    const retirado = Number(it.total_retirado || 0)
                    return (
                      <div key={it.producto_id} style={{
                        padding: '10px 12px',
                        background: '#f8fafc',
                        borderRadius: 6,
                        border: '1px solid #e2e8f0',
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#0f172a' }}>{it.producto_nombre}</span>
                          <span style={{
                            fontWeight: 700,
                            color: '#0f172a',
                            fontSize: '0.82rem',
                          }}>
                            Restan {it.restante} {it.unidad_medida || 'u.'}
                          </span>
                        </div>
                        <ProgressBar value={retirado} total={asignado} showText={false} />
                      </div>
                    )
                  })}
                </div>

                <button
                  type="button"
                  className="secondary"
                  onClick={() => setActiveTab('kit')}
                  style={{ marginTop: 14, width: '100%', fontSize: '0.85rem' }}
                >
                  Ver detalle del kit ({itemsKit.length} rubros)
                </button>
              </>
            )}
          </div>
        </div>

        {/* Panel Derecho: Stock Físico en Escuela */}
        <div style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 10,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
        }}>
          <div style={{
            padding: '14px 18px',
            background: '#f8fafc',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
          }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: '#0f172a' }}>
                Stock disponible en la escuela
              </h3>
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                Existencias físicas listas para usar
              </span>
            </div>
            <span style={{
              fontSize: '0.78rem',
              fontWeight: 700,
              padding: '3px 8px',
              borderRadius: 6,
              background: totalStockActual > 0 ? '#f0fdf4' : '#f8fafc',
              color: totalStockActual > 0 ? '#166534' : '#64748b',
              border: '1px solid #e2e8f0',
            }}>
              {totalStockActual} u. disponibles
            </span>
          </div>

          <div style={{ padding: '16px 18px', flex: 1, display: 'flex', flexDirection: 'column' }}>
            {depositoItems.length === 0 ? (
              <div style={{
                textAlign: 'center',
                padding: '32px 16px',
                margin: 'auto 0',
                background: '#f8fafc',
                borderRadius: 8,
                border: '1px solid #e2e8f0',
              }}>
                <h4 style={{ margin: '0 0 6px', fontSize: '1rem', color: '#1e293b', fontWeight: 700 }}>
                  No hay mercadería recibida aún
                </h4>
                <p style={{ margin: '0 auto', maxWidth: 360, fontSize: '0.85rem', color: '#64748b', lineHeight: 1.5 }}>
                  El stock físico aparecerá cuando confirmes entregas en <strong>Recepción de Mercadería</strong> o retires insumos de tu kit.
                </p>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                  {depositoItems
                    .filter((i) => i.stock_actual > 0)
                    .slice(0, 5)
                    .map((item) => (
                      <div key={item.producto_id} style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 8,
                        padding: '8px 12px',
                        background: '#f8fafc',
                        borderRadius: 6,
                        border: '1px solid #e2e8f0',
                      }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#0f172a' }}>
                            {item.producto_nombre}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                            Recibido: {item.total_recibido} · Consumido: {item.total_consumido}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{
                            fontWeight: 700,
                            fontSize: '0.9rem',
                            color: '#0f172a',
                            background: '#ffffff',
                            border: '1px solid #cbd5e1',
                            padding: '2px 8px',
                            borderRadius: 6,
                          }}>
                            {item.stock_actual} {item.unidad_medida || 'u.'}
                          </span>
                          <button
                            type="button"
                            className="secondary"
                            onClick={() => handleQuickConsumir(item.producto_id)}
                            style={{ padding: '3px 8px', fontSize: '0.75rem' }}
                          >
                            Usar
                          </button>
                        </div>
                      </div>
                    ))}
                </div>

                <button
                  type="button"
                  className="secondary"
                  onClick={() => setActiveTab('stock')}
                  style={{ marginTop: 14, width: '100%', fontSize: '0.85rem' }}
                >
                  Ver inventario completo ({depositoItems.length} rubros)
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Fila Inferior: Actividad Reciente */}
      <div style={{
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: 10,
        padding: '16px 20px',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: '#0f172a' }}>
              Movimientos recientes
            </h3>
            <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
              Últimas operaciones de kit, recepciones y consumos
            </span>
          </div>
          <button
            type="button"
            className="secondary"
            onClick={() => setActiveTab('historial')}
            style={{ fontSize: '0.82rem', padding: '5px 12px' }}
          >
            Ver historial completo
          </button>
        </div>

        {timelineFlujos.length === 0 ? (
          <p style={{ margin: 0, color: '#64748b', fontSize: '0.88rem', textAlign: 'center', padding: '16px 0' }}>
            No hay movimientos registrados.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {timelineFlujos.slice(0, 3).map((f) => (
              <div key={f.id} style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 14px',
                borderRadius: 6,
                border: '1px solid #e2e8f0',
                background: '#f8fafc',
                flexWrap: 'wrap',
                gap: 8,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{
                    background: '#ffffff',
                    border: '1px solid #cbd5e1',
                    color: '#334155',
                    padding: '2px 8px',
                    borderRadius: 4,
                    fontSize: '0.75rem',
                    fontWeight: 700,
                  }}>
                    {f.tipoLabel}
                  </span>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#0f172a' }}>{f.titulo}</div>
                    <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{f.subtitulo}</div>
                  </div>
                </div>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  {formatDate(f.fecha, true)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
