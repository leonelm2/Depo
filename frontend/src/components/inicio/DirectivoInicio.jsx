import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { apiFetch } from '../../api'
import { StatCard, ClipboardIcon, TruckIcon, TIPO_COLORS } from './InicioShared'

export default function DirectivoInicio({ onNavigate, token, user }) {
  const [alertas, setAlertas] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiFetch('/api/directivo/alertas', { token })
        if (res.ok) {
          const data = await res.json()
          setAlertas(data)
        } else {
          setError('No se pudieron cargar las alertas')
        }
      } catch (err) {
        console.error('Error cargando alertas:', err)
        setError('Error al cargar alertas')
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [token])

  if (loading) {
    return <p className="dashboard-muted-copy">Cargando informacion...</p>
  }

  const institucion = alertas?.institucion || user?.institucion
  const pedidosAprobados = alertas?.alertas?.pedidosAprobados || {}
  const movimientosPendientes = alertas?.alertas?.movimientosPendientes || {}
  const ultimasTransacciones = alertas?.ultimasTransacciones || []
  const pendientesItems = movimientosPendientes.items || []
  const pendientesPorPedido = Array.from(
    pendientesItems.reduce((map, item) => {
      const key = item.id_pedido || item.id || 'sin-pedido'
      const current = map.get(key) || {
        id_pedido: item.id_pedido,
        tipo_pedido: item.tipo_pedido || 'anual',
        fecha: item.fecha,
        items: [],
        cantidad_total: 0,
      }
      current.items.push(item)
      current.cantidad_total += Number(item.cantidad || 0)
      map.set(key, current)
      return map
    }, new Map()).values()
  )
  const pendientesCantidad = pendientesPorPedido.length

  return (
    <div className="dashboard-stack">
      <motion.section
        className="dashboard-hero"
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
      >
        <div className="dashboard-hero-copy">
          <span className="dashboard-hero-chip">Directivo</span>
          <h2>{institucion?.nombre || 'Tu institucion'}</h2>
          <p>CUE: {institucion?.cue || '-'}.</p>
        </div>

        <div className="dashboard-hero-aside">
          <div className="dashboard-status-list">
            <div className="dashboard-status-row">
              <span className="dashboard-status-label">Pedidos aprobados</span>
              <span className="dashboard-status-value">{pedidosAprobados.cantidad || 0}</span>
            </div>
            <div className="dashboard-status-row">
              <span className="dashboard-status-label">Pendiente retirar</span>
              <span className="dashboard-status-value">{pendientesCantidad}</span>
            </div>
          </div>
        </div>
      </motion.section>

      <section className="dashboard-section-card">
        <div className="dashboard-stats-grid">
          <StatCard label="Pedidos aprobados" value={pedidosAprobados.cantidad || 0} icon={<ClipboardIcon />} accent={pedidosAprobados.cantidad > 0 ? '#FF8200' : '#065f46'} />
          <StatCard label="Pendiente retirar" value={pendientesCantidad} icon={<TruckIcon />} accent={pendientesCantidad > 0 ? '#E03C31' : '#065f46'} onClick={() => onNavigate?.('pedidos')} />
        </div>
      </section>

      {pedidosAprobados.items?.length > 0 && (
        <section className="dashboard-section-card dashboard-table-card">
          <div className="dashboard-section-head">
            <div>
              <h3>Pedidos aprobados para retirar</h3>
              <p>Solicitudes listas para coordinar la entrega.</p>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>ID Pedido</th>
                <th>Fecha</th>
                <th>Cantidad de items</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {pedidosAprobados.items.map((pedido) => (
                <tr key={pedido.id}>
                  <td style={{ fontWeight: 600 }}>#{pedido.id}</td>
                  <td>{new Date(pedido.created_at).toLocaleDateString('es-AR')}</td>
                  <td style={{ textAlign: 'center' }}>{pedido.cantidad_items}</td>
                  <td><span className="badge badge-estado-aprobado">Aprobado</span></td>
                </tr>
              ))}
            </tbody>
          </table>

          <button type="button" onClick={() => onNavigate?.('pedidos')}>
            Ver todos los pedidos
          </button>
        </section>
      )}

      {pendientesPorPedido.length > 0 && (
        <section className="dashboard-section-card dashboard-table-card">
          <div className="dashboard-section-head">
            <div>
              <h3>Productos pendientes de retirar</h3>
              <p>Saldo aprobado que todavia no fue marcado como entregado por deposito.</p>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Productos pendientes</th>
                <th>Total</th>
                <th>Fecha</th>
              </tr>
            </thead>
            <tbody>
              {pendientesPorPedido.map((pedido) => (
                <tr key={pedido.id_pedido || pedido.fecha}>
                  <td style={{ fontWeight: 600 }}>
                    #{pedido.id_pedido || '-'} {pedido.tipo_pedido === 'refuerzo' ? '(Refuerzo)' : '(Anual)'}
                  </td>
                  <td>
                    {pedido.items.map((item) => (
                      <div key={`${pedido.id_pedido}-${item.id_producto}`}>
                        {item.producto_nombre}: {item.cantidad} {item.unidad_medida || 'unidad'}
                      </div>
                    ))}
                  </td>
                  <td style={{ textAlign: 'center' }}>{pedido.cantidad_total}</td>
                  <td>{new Date(pedido.fecha).toLocaleDateString('es-AR')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {ultimasTransacciones.length > 0 && (
        <section className="dashboard-section-card dashboard-table-card">
          <div className="dashboard-section-head">
            <div>
              <h3>Ultimos movimientos</h3>
              <p>Actividad reciente de la institucion.</p>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Tipo</th>
                <th>Producto</th>
                <th>Cantidad</th>
                <th>Usuario</th>
              </tr>
            </thead>
            <tbody>
              {ultimasTransacciones.map((transaccion) => {
                const tipoStyle = TIPO_COLORS[transaccion.tipo] || {}

                return (
                  <tr key={transaccion.id}>
                    <td>{new Date(transaccion.fecha).toLocaleDateString('es-AR')}</td>
                    <td>
                      <span className="badge" style={{ background: tipoStyle.bg, color: tipoStyle.color }}>
                        {transaccion.tipo}
                      </span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{transaccion.producto_nombre}</td>
                    <td style={{ textAlign: 'center' }}>{transaccion.cantidad} {transaccion.unidad_medida || ''}</td>
                    <td>{transaccion.usuario_nombre || '-'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>
      )}

      {!pedidosAprobados.items?.length && !movimientosPendientes.items?.length && !ultimasTransacciones.length && (
        <section className="dashboard-empty-state">
          <p style={{ margin: '0 0 12px', fontWeight: 700 }}>Todo esta al dia</p>
          <p style={{ margin: '0 0 20px' }}>No hay pedidos pendientes de retirar ni movimientos recientes.</p>
          <button type="button" onClick={() => onNavigate?.('pedidos')} style={{ width: 'auto' }}>
            Ir a Pedidos
          </button>
        </section>
      )}

      {error && (
        <div className="msg show msg-error">
          {error}
        </div>
      )}
    </div>
  )
}
