import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { apiFetch } from '../../api'
import { StatCard, BuildingIcon, ClipboardIcon, ActivityIcon } from './InicioShared'

export default function SupervisorInicio({ onNavigate, token, user }) {
  const [instituciones, setInstituciones] = useState([])
  const [supervisorMeta, setSupervisorMeta] = useState({
    zona_label: '',
    zona_count: 0,
    nivel_educativo: user?.nivel_educativo || '',
  })

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiFetch('/api/supervisor/instituciones', { token })
        if (res.ok) {
          const data = await res.json()
          setInstituciones(data.instituciones || [])
          setSupervisorMeta({
            zona_label: data?.meta?.zona_label || '',
            zona_count: Number(data?.meta?.zona_count) || 0,
            nivel_educativo: data?.meta?.nivel_educativo || user?.nivel_educativo || '',
          })
        }
      } catch (err) {
        console.error('Error cargando instituciones del supervisor:', err)
      }
    }

    load()
  }, [token, user?.nivel_educativo])

  const totalPendientes = instituciones.reduce((sum, item) => sum + (item.pedidos_pendientes || 0), 0)
  const totalTickets = instituciones.reduce((sum, item) => sum + (item.tickets_patrimonio || 0), 0)
  const zonaLabel = supervisorMeta.zona_label || 'Sin zona asignada'
  const nivelLabel = supervisorMeta.nivel_educativo || '-'
  const zonaTitle = supervisorMeta.zona_count > 1 ? 'Zonas' : 'Zona'

  return (
    <div className="dashboard-stack">
      <motion.section
        className="dashboard-hero"
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
      >
        <div className="dashboard-hero-copy">
          <span className="dashboard-hero-chip">Supervisor</span>
          <h2>Bienvenido, {user?.nombre || 'Usuario'}</h2>
          <p>Seguimiento de escuelas, pedidos pendientes y tickets de patrimonio.</p>
        </div>

        <div className="dashboard-hero-aside">
          <div className="dashboard-status-list">
            <div className="dashboard-status-row">
              <span className="dashboard-status-label">{zonaTitle}</span>
              <span className="dashboard-status-value">{zonaLabel}</span>
            </div>
            <div className="dashboard-status-row">
              <span className="dashboard-status-label">Nivel</span>
              <span className="dashboard-status-value">{nivelLabel}</span>
            </div>
            <div className="dashboard-status-row">
              <span className="dashboard-status-label">Escuelas asignadas</span>
              <span className="dashboard-status-value">{instituciones.length}</span>
            </div>
          </div>
        </div>
      </motion.section>

      <section className="dashboard-section-card">
        <div className="dashboard-stats-grid">
          <StatCard label="Escuelas" value={instituciones.length} icon={<BuildingIcon />} onClick={() => onNavigate?.('mis-escuelas')} />
          <StatCard label="Pedidos pendientes" value={totalPendientes} icon={<ClipboardIcon />} accent={totalPendientes > 0 ? '#E03C31' : '#065f46'} onClick={() => onNavigate?.('pedidos')} />
          <StatCard label="Tickets patrimonio" value={totalTickets} icon={<ActivityIcon />} accent={totalTickets > 0 ? '#2563eb' : '#065f46'} onClick={() => onNavigate?.('supervisor')} />
        </div>
      </section>

      <section className="dashboard-section-card dashboard-table-card">
        <div className="dashboard-section-head">
          <div>
            <h3>Mis escuelas</h3>
            <p>Vista rapida de instituciones asignadas.</p>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Escuela</th>
              <th>CUE</th>
              <th>Pedidos</th>
              <th>Patrimonio</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {instituciones.map((inst) => (
              <tr key={inst.id}>
                <td style={{ fontWeight: 600 }}>{inst.nombre}</td>
                <td>{inst.cue}</td>
                <td style={{ textAlign: 'center' }}>
                  {inst.pedidos_pendientes > 0 ? (
                    <span className="badge badge-estado-pendiente">{inst.pedidos_pendientes}</span>
                  ) : (
                    <span className="badge badge-estado-aprobado">0</span>
                  )}
                </td>
                <td style={{ textAlign: 'center' }}>
                  {inst.tickets_patrimonio > 0 ? (
                    <span className="badge" style={{ background: '#eff6ff', color: '#1e40af' }}>{inst.tickets_patrimonio}</span>
                  ) : (
                    <span className="badge badge-estado-aprobado">0</span>
                  )}
                </td>
                <td>
                  <div className="inline-actions">
                    <button type="button" onClick={() => onNavigate?.('pedidos')}>Pedidos</button>
                    <button type="button" onClick={() => onNavigate?.('supervisor')} style={{ background: '#2563eb' }}>Patrimonio</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}
