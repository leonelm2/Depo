import { useEffect, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../api'
import {
  StatCard,
  BuildingIcon,
  AlertTriangleIcon,
  MapIcon,
  ClipboardIcon,
  BoxIcon,
} from './InicioShared'

export default function DirectorAreaInicio({ onNavigate }) {
  const { user, token } = useAuth()
  const [instituciones, setInstituciones] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiFetch('/api/instituciones', { token })
        if (res.ok) {
          const data = await res.json()
          let list = data.instituciones || []
          // Filtrar por nivel educativo del director
          if (user?.nivel_educativo) {
            list = list.filter(inst => inst.nivel === user.nivel_educativo)
          }
          setInstituciones(list)
        }
      } catch (err) {
        console.error('Error cargando instituciones:', err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [token, user?.nivel_educativo])

  const escuelasSinRetiro = instituciones.filter(inst => inst.status === 'no_retiraron')

  if (loading) return <p className="dashboard-muted-copy">Cargando...</p>

  return (
    <div className="dashboard-stack">
      <section className="dashboard-hero">
        <div className="dashboard-hero-copy">
          <span className="dashboard-hero-chip">Director de Área</span>
          <h2>Bienvenido, {user?.nombre || 'Usuario'}</h2>
          <p>Gestión de zonas, supervisores y solicitudes anuales.</p>
        </div>

        <div className="dashboard-hero-aside">
          <div className="dashboard-status-list">
            <div className="dashboard-status-row">
              <span className="dashboard-status-label">Nivel</span>
              <span className="dashboard-status-value">{user?.nivel_educativo || '-'}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="dashboard-section-card">
        <div className="dashboard-stats-grid">
          <StatCard label="Escuelas Totales" value={instituciones.length} icon={<BuildingIcon />} onClick={() => onNavigate?.('instituciones')} />
          <StatCard label="Sin Retiro" value={escuelasSinRetiro.length} icon={<AlertTriangleIcon />} accent={escuelasSinRetiro.length > 0 ? '#E03C31' : '#065f46'} />
          <StatCard label="Zonas" value="📍" icon={<MapIcon />} onClick={() => onNavigate?.('zonas')} />
          <StatCard label="Solicitud Anual" value="📅" icon={<ClipboardIcon />} onClick={() => onNavigate?.('solicitud_anual')} />
          <StatCard label="Kits" value="📦" icon={<BoxIcon />} onClick={() => onNavigate?.('kits')} />
        </div>
      </section>

      {escuelasSinRetiro.length > 0 && (
        <section className="dashboard-section-card dashboard-table-card">
          <div className="dashboard-section-head">
            <div>
              <h3>Escuelas sin retiro</h3>
              <p>Instituciones que aún no han registrado retiros.</p>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Escuela</th>
                <th>CUE</th>
                <th>Departamento</th>
              </tr>
            </thead>
            <tbody>
              {escuelasSinRetiro.map((inst) => (
                <tr key={inst.id}>
                  <td style={{ fontWeight: 600 }}>{inst.nombre}</td>
                  <td>{inst.cue || '-'}</td>
                  <td>{inst.departamento || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}
