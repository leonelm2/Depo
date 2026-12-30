import { ProgressBar } from './MiStockCommon'

export default function MiStockKitTab({
  kit,
  itemsKit,
  totalPendienteRetirar,
  anualItems,
  refuerzoItems,
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {!kit ? (
        <div style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 10,
          padding: '40px 20px',
          textAlign: 'center',
        }}>
          <h3 style={{ margin: '0 0 6px', fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
            No tiene productos aún asignados
          </h3>
          <p style={{ margin: '0 auto 14px', maxWidth: 420, fontSize: '0.88rem', color: '#64748b', lineHeight: 1.5 }}>
            Tu institución educativa no cuenta actualmente con un kit escolar previamente aprobado o asignado.
          </p>
          <div style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: 8,
            padding: '12px 16px',
            maxWidth: 460,
            margin: '0 auto',
            fontSize: '0.82rem',
            color: '#475569',
          }}>
            La asignación es coordinada por la Supervisión Escolar. Cuando se registre el kit correspondiente, aparecerá aquí detallado.
          </div>
        </div>
      ) : (
        <>
          {/* Encabezado Kit */}
          <div style={{
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: 10,
            padding: '16px 20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
                {kit.nombre}
              </h3>
              <p style={{ margin: '3px 0 0', color: '#64748b', fontSize: '0.85rem' }}>
                Alumnos asignados: <strong>{kit.cantidad_alumnos || '-'}</strong> · Modalidad: <strong>{kit.tipo_escuela || '-'}</strong>
              </p>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <div style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 8,
                padding: '6px 14px',
                textAlign: 'center',
              }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>Total Asignado</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>
                  {itemsKit.reduce((sum, it) => sum + Number(it.cantidad_por_kit || 0), 0)} u.
                </div>
              </div>
              <div style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 8,
                padding: '6px 14px',
                textAlign: 'center',
              }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>Pendiente Retiro</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: totalPendienteRetirar > 0 ? '#0369a1' : '#15803d' }}>
                  {totalPendienteRetirar} u.
                </div>
              </div>
            </div>
          </div>

          {/* Tablas: Pedido Anual y Refuerzos */}
          <div className="responsive-grid-2" style={{ gap: 16 }}>
            {/* Pedido Anual */}
            <div style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 10,
              overflow: 'hidden',
              minWidth: 0,
            }}>
              <div style={{
                padding: '12px 16px',
                background: '#f8fafc',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}>
                <div>
                  <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 700, color: '#0f172a' }}>
                    Pedido Anual (Base)
                  </h4>
                </div>
                <span style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 6,
                  background: anualItems.some((i) => i.pendiente > 0) ? '#f1f5f9' : '#f0fdf4',
                  color: anualItems.some((i) => i.pendiente > 0) ? '#334155' : '#166534',
                  border: '1px solid #e2e8f0',
                }}>
                  {anualItems.some((i) => i.pendiente > 0) ? 'Con saldo pendiente' : 'Completo'}
                </span>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table>
                  <thead>
                    <tr style={{ background: '#f8fafc' }}>
                      <th>Producto</th>
                      <th style={{ textAlign: 'center', width: 85 }}>Asignado</th>
                      <th style={{ textAlign: 'center', width: 85 }}>Retirado</th>
                      <th style={{ textAlign: 'center', width: 90 }}>Pendiente</th>
                      <th style={{ width: 110 }}>Progreso</th>
                    </tr>
                  </thead>
                  <tbody>
                    {anualItems.map((it) => {
                      const pct = it.asignado > 0 ? Math.round((it.retirado / it.asignado) * 100) : 0
                      return (
                        <tr key={`anual-${it.producto_id}`}>
                          <td>
                            <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.88rem' }}>{it.producto_nombre}</div>
                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{it.unidad_medida || 'u.'}</div>
                          </td>
                          <td style={{ textAlign: 'center', fontWeight: 600 }}>{it.asignado}</td>
                          <td style={{ textAlign: 'center', color: '#64748b' }}>{it.retirado}</td>
                          <td style={{ textAlign: 'center', fontWeight: 700, color: it.pendiente > 0 ? '#0f172a' : '#15803d' }}>
                            {it.pendiente}
                          </td>
                          <td>
                            <ProgressBar value={it.retirado} total={it.asignado} showText={false} />
                            <span style={{ fontSize: '0.7rem', color: '#64748b' }}>{pct}%</span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Refuerzos Aprobados */}
            <div style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 10,
              overflow: 'hidden',
              minWidth: 0,
            }}>
              <div style={{
                padding: '12px 16px',
                background: '#f8fafc',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}>
                <div>
                  <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 700, color: '#0f172a' }}>
                    Refuerzos Extraordinarios
                  </h4>
                </div>
                <span style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 6,
                  background: '#f1f5f9',
                  color: '#334155',
                  border: '1px solid #e2e8f0',
                }}>
                  {refuerzoItems.length === 0 ? 'Sin registros' : refuerzoItems.some((i) => i.pendiente > 0) ? 'Pendiente' : 'Completo'}
                </span>
              </div>

              {refuerzoItems.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '36px 16px', color: '#64748b' }}>
                  <p style={{ margin: 0, fontSize: '0.88rem' }}>No hay refuerzos extraordinarios aprobados para esta escuela.</p>
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table>
                    <thead>
                      <tr style={{ background: '#f8fafc' }}>
                        <th>Producto</th>
                        <th style={{ textAlign: 'center', width: 85 }}>Autorizado</th>
                        <th style={{ textAlign: 'center', width: 85 }}>Retirado</th>
                        <th style={{ textAlign: 'center', width: 90 }}>Pendiente</th>
                        <th style={{ width: 110 }}>Progreso</th>
                      </tr>
                    </thead>
                    <tbody>
                      {refuerzoItems.map((it) => {
                        const pct = it.asignado > 0 ? Math.round((it.retirado / it.asignado) * 100) : 0
                        return (
                          <tr key={`refuerzo-${it.producto_id}`}>
                            <td>
                              <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.88rem' }}>{it.producto_nombre}</div>
                              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{it.unidad_medida || 'u.'}</div>
                            </td>
                            <td style={{ textAlign: 'center', fontWeight: 600 }}>{it.asignado}</td>
                            <td style={{ textAlign: 'center', color: '#64748b' }}>{it.retirado}</td>
                            <td style={{ textAlign: 'center', fontWeight: 700, color: it.pendiente > 0 ? '#0f172a' : '#15803d' }}>
                              {it.pendiente}
                            </td>
                            <td>
                              <ProgressBar value={it.retirado} total={it.asignado} showText={false} />
                              <span style={{ fontSize: '0.7rem', color: '#64748b' }}>{pct}%</span>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
