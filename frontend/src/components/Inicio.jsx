import { useAuth } from '../context/AuthContext'
import { useEffect, useRef, useState } from 'react'
import { printMovimiento } from '../utils/printHelpers'
import { motion } from 'framer-motion'
import { apiFetch } from '../api'
import { TOTAL_DEPENDENCIAS_CENTRO_CIVICO } from '../utils/dependenciasCentroCivico'
import ActionIcon from './ui/ActionIcon'
import {
  ROLE_LABELS,
  TIPO_COLORS,
  StatCard,
  MiniCard,
  BoxIcon,
  AlertTriangleIcon,
  XCircleIcon,
  BuildingIcon,
  TruckIcon,
} from './inicio/InicioShared'
import DashboardCharts from './inicio/DashboardCharts'
import InicioModals from './inicio/InicioModals'
import SupervisorInicio from './inicio/SupervisorInicio'
import DirectivoInicio from './inicio/DirectivoInicio'
import DirectorAreaInicio from './inicio/DirectorAreaInicio'
import AreaComprasInicio from './inicio/AreaComprasInicio'

export default function Inicio({ onNavigate }) {
  const { user, token } = useAuth()
  const [stats, setStats] = useState(null)
  const [vencimientos, setVencimientos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [modalType, setModalType] = useState(null)
  const [movimientosModalInfo, setMovimientosModalInfo] = useState(null)
  const [movimientosList, setMovimientosList] = useState([])
  // eslint-disable-next-line no-unused-vars
  const printRef = useRef(null)

  const handleMovimientoClick = async (tipo, titulo) => {
    setMovimientosModalInfo({ tipo, titulo })
    setMovimientosList(null)
    try {
      const res = await apiFetch(`/api/dashboard/movimientos-mes?tipo=${tipo}`, { token })
      if (res.ok) {
        const data = await res.json()
        setMovimientosList(data.movimientos || [])
      } else {
        setMovimientosList([])
      }
    } catch (err) {
      console.error(err)
      setMovimientosList([])
    }
  }

  useEffect(() => {
    if (user?.role === 'supervisor' || user?.role === 'directivo' || user?.role === 'director_area' || user?.role === 'area_compras') {
      setLoading(false)
      return
    }

    const fetchStats = async () => {
      try {
        const [statsRes, vencimientosRes] = await Promise.all([
          apiFetch('/api/dashboard/stats', { token }),
          apiFetch('/api/depositos/vencimientos-proximos?dias=60', { token }),
        ])

        if (!statsRes.ok) {
          throw new Error('Error al obtener datos')
        }

        const data = await statsRes.json()
        setStats(data)

        if (vencimientosRes.ok) {
          const vencimientosData = await vencimientosRes.json()
          setVencimientos(vencimientosData.alertas || [])
        }
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchStats()
  }, [token, user?.role])

  if (loading) {
    return <p className="dashboard-muted-copy">Cargando resumen...</p>
  }

  if (user?.role === 'supervisor') {
    return <SupervisorInicio onNavigate={onNavigate} token={token} user={user} />
  }

  if (user?.role === 'directivo') {
    return <DirectivoInicio onNavigate={onNavigate} token={token} user={user} />
  }

  if (user?.role === 'director_area') {
    return <DirectorAreaInicio onNavigate={onNavigate} user={user} />
  }

  if (user?.role === 'area_compras') {
    return <AreaComprasInicio onNavigate={onNavigate} user={user} />
  }

  if (error) {
    return <p style={{ color: '#b91c1c', margin: 0 }}>Error: {error}</p>
  }

  if (!stats) {
    return null
  }

  const mesActual = new Date().toLocaleDateString('es-AR', { month: 'long', year: 'numeric' })
  const sinStockList = stats.sin_stock_list || []
  const isOperadorCivico = user?.role === 'operador_civico'

  return (
    <div className="dashboard-stack">
      <div className="dashboard-stack">
        <motion.section
          className="dashboard-hero"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        >
          <div className="dashboard-hero-copy">
            <span className="dashboard-hero-chip">
              {isOperadorCivico ? '🏛️ Depósito Centro Cívico' : 'Panel administrativo'}
            </span>
            <h2>Bienvenido, {user?.nombre || 'Usuario'}</h2>
            <p>
              {isOperadorCivico
                ? 'Operador Cívico con acceso y gestión exclusiva del Depósito Centro Cívico.'
                : `${ROLE_LABELS[user?.role] || user?.role || 'Sin rol'} con acceso al estado general del deposito.`}
            </p>
          </div>

          <div className="dashboard-hero-aside">
            <div className="dashboard-status-list">
              <div className="dashboard-status-row">
                <span className="dashboard-status-label">Periodo activo</span>
                <span className="dashboard-status-value">{mesActual}</span>
              </div>
              <div className="dashboard-status-row">
                <span className="dashboard-status-label">Productos sin stock</span>
                <span className="dashboard-status-value">{stats.productos.sin_stock}</span>
              </div>
              <div className="dashboard-status-row">
                <span className="dashboard-status-label">Stock bajo</span>
                <span className="dashboard-status-value">{stats.productos.stock_bajo}</span>
              </div>
            </div>
          </div>
        </motion.section>

        <div className="dashboard-section-grid">
          <section className="dashboard-section-card dashboard-section-card--span-8 dashboard-highlight">
            <div className="dashboard-section-head">
              <div>
                <h3>{isOperadorCivico ? 'Resumen Operativo Centro Cívico' : 'Resumen operativo'}</h3>
                <p>{isOperadorCivico ? 'Accesos rápidos al inventario y dependencias del Centro Cívico.' : 'Accesos rapidos a las areas principales del panel.'}</p>
              </div>
            </div>

            <div className="dashboard-stats-grid">
              <StatCard label="Productos" value={stats.productos.total} icon={<BoxIcon />} onClick={() => onNavigate?.('productos')} />
              <StatCard label="Stock bajo" value={stats.productos.stock_bajo} icon={<AlertTriangleIcon />} accent={stats.productos.stock_bajo > 0 ? '#E03C31' : '#065f46'} onClick={() => setModalType('stock_bajo')} />
              <StatCard label="Sin stock" value={stats.productos.sin_stock} icon={<XCircleIcon />} accent={stats.productos.sin_stock > 0 ? '#b91c1c' : '#065f46'} onClick={() => setModalType('sin_stock')} />
              {isOperadorCivico ? (
                <StatCard
                  label="Dependencias"
                  value={stats.dependencias?.total || TOTAL_DEPENDENCIAS_CENTRO_CIVICO}
                  icon={<BuildingIcon />}
                  onClick={() => onNavigate?.('movimientos')}
                />
              ) : (
                <StatCard label="Instituciones" value={stats.instituciones.total} icon={<BuildingIcon />} onClick={() => onNavigate?.('instituciones')} />
              )}
              <StatCard label="Proveedores" value={stats.proveedores.total} icon={<TruckIcon />} onClick={() => onNavigate?.('proveedores')} />
            </div>
          </section>

          <section className="dashboard-section-card dashboard-section-card--span-4">
            <div className="dashboard-section-head">
              <div>
                <h3>Alertas</h3>
                <p>{isOperadorCivico ? 'Inventario en Centro Cívico.' : 'Lectura rapida del inventario actual.'}</p>
              </div>
            </div>

            <div className="dashboard-status-list">
              <div className="dashboard-status-row">
                <span className="dashboard-status-label">{isOperadorCivico ? 'Productos en depósito' : 'Productos activos'}</span>
                <span className="dashboard-status-value">{stats.productos.total}</span>
              </div>
              <div className="dashboard-status-row">
                <span className="dashboard-status-label">Alertas de vencimiento</span>
                <span className="dashboard-status-value">{vencimientos.length}</span>
              </div>
              <div className="dashboard-status-row">
                <span className="dashboard-status-label">Ultimos movimientos</span>
                <span className="dashboard-status-value">{stats.ultimos_movimientos.length}</span>
              </div>
            </div>
          </section>
        </div>

        {vencimientos.length > 0 && (
          <section className="dashboard-section-card dashboard-table-card">
            <div className="dashboard-section-head">
              <div>
                <h3>Alertas de vencimiento {isOperadorCivico && '- Centro Cívico'}</h3>
                <p>Productos que vencen dentro de los proximos 60 dias{isOperadorCivico ? ' en el Depósito Centro Cívico' : ''}.</p>
              </div>
            </div>

            <div className="dashboard-vencimientos-grid">
              {vencimientos.map((item, index) => (
                <div key={`${item.producto}-${item.fecha_vencimiento}-${index}`} className="dashboard-vencimiento-card">
                  <div>
                    <strong>{item.producto}</strong>
                    <p>Deposito: {item.deposito}</p>
                    <span className="dashboard-vencimiento-date">
                      Vence el {new Date(item.fecha_vencimiento).toLocaleDateString('es-AR')} ({item.dias_para_vencer} dias)
                    </span>
                  </div>
                  <div className="dashboard-vencimiento-stock">
                    <span>{item.stock_actual_deposito}</span>
                    <small>Stock</small>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="dashboard-section-card">
          <div className="dashboard-section-head">
            <div>
              <h3>Movimientos del mes</h3>
              <p>{isOperadorCivico ? 'Indicadores del Centro Cívico en el periodo actual.' : 'Indicadores rapidos del periodo actual.'}</p>
            </div>
          </div>

          <div className="dashboard-mini-grid">
            <MiniCard label="Total" value={stats.movimientos_mes.total} color="var(--dark)" onClick={() => handleMovimientoClick('total', 'Todos los movimientos del mes')} />
            <MiniCard label="Ingresos" value={stats.movimientos_mes.ingresos} color="#065f46" onClick={() => handleMovimientoClick('ingreso', 'Ingresos del mes')} />
            <MiniCard label="Egresos" value={stats.movimientos_mes.egresos} color="#b91c1c" onClick={() => handleMovimientoClick('egreso', 'Egresos del mes')} />
            <MiniCard label="Ajustes" value={stats.movimientos_mes.ajustes} color="#92400e" onClick={() => handleMovimientoClick('ajuste', 'Ajustes del mes')} />
            <MiniCard label="Devoluciones" value={stats.movimientos_mes.devoluciones} color="#1e40af" onClick={() => handleMovimientoClick('devolucion', 'Devoluciones del mes')} />
          </div>
        </section>

        <DashboardCharts stats={stats} />

        {stats.stock_bajo.length > 0 && (
          <section className="dashboard-section-card dashboard-table-card">
            <div className="dashboard-section-head">
              <div>
                <h3>Productos con stock bajo</h3>
                <p>Seguimiento de items cercanos al minimo.</p>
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
                {stats.stock_bajo.map((producto) => (
                  <tr key={producto.id}>
                    <td style={{ fontWeight: 600 }}>{producto.nombre}</td>
                    <td>{producto.categoria || '-'}</td>
                    <td style={{ color: producto.stock_actual === 0 ? '#b91c1c' : '#92400e', fontWeight: 700 }}>
                      {producto.stock_actual}
                    </td>
                    <td>{producto.stock_minimo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {stats.ultimos_movimientos.length > 0 && (
          <section className="dashboard-section-card dashboard-table-card">
            <div className="dashboard-section-head">
              <div>
                <h3>Actividad reciente {isOperadorCivico && '- Centro Cívico'}</h3>
                <p>{isOperadorCivico ? 'Últimos movimientos registrados en el Depósito Centro Cívico.' : 'Ultimos movimientos registrados en el sistema.'}</p>
              </div>
            </div>

            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Tipo</th>
                  <th>Producto</th>
                  <th>Cantidad</th>
                  <th>{isOperadorCivico ? 'Destino / Dependencia' : 'Institucion'}</th>
                  <th>Usuario</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {stats.ultimos_movimientos.map((movimiento) => {
                  const tipoStyle = TIPO_COLORS[movimiento.tipo] || {}
                  const destinoLabel = isOperadorCivico
                    ? (movimiento.dependencia_destino ? `🏛️ ${movimiento.dependencia_destino}` : (movimiento.institucion ? `🏫 ${movimiento.institucion}` : '-'))
                    : (movimiento.institucion || '-')

                  return (
                    <tr key={movimiento.id}>
                      <td>{new Date(movimiento.fecha).toLocaleDateString('es-AR')}</td>
                      <td>
                        <span className="badge" style={{ background: tipoStyle.bg, color: tipoStyle.color }}>
                          {movimiento.tipo}
                        </span>
                      </td>
                      <td>{movimiento.producto || '-'}</td>
                      <td style={{ fontWeight: 600 }}>{movimiento.cantidad}</td>
                      <td>{destinoLabel}</td>
                      <td>{movimiento.usuario || '-'}</td>
                      <td>
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => printMovimiento(movimiento)}
                          style={{ width: 'auto', margin: 0, padding: '4px 10px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        >
                          <ActionIcon name="imprimir" size={14} />
                          Imprimir
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </section>
        )}

        <InicioModals
          modalType={modalType}
          setModalType={setModalType}
          stats={stats}
          sinStockList={sinStockList}
          movimientosModalInfo={movimientosModalInfo}
          setMovimientosModalInfo={setMovimientosModalInfo}
          movimientosList={movimientosList}
          isOperadorCivico={isOperadorCivico}
        />
      </div>
    </div>
  )
}
