import { useAuth } from '../context/AuthContext'
import SupervisorSolicitudes from './supervisor/SupervisorSolicitudes'
import SolicitudesRetiro from './SolicitudesRetiro'
import DepositoPedidos from './pedidos/DepositoPedidos'
import DirectivoPedidos from './pedidos/DirectivoPedidos'

// ============================================================
// Export: muestra la vista correcta según el rol
// ============================================================
export default function Pedidos() {
  const { user } = useAuth()

  if (user?.role === 'supervisor') {
    return <SupervisorSolicitudes />
  }

  if (user?.role === 'directivo') {
    return <DirectivoPedidos />
  }

  if (user?.role === 'operador') {
    return <SolicitudesRetiro />
  }

  return <DepositoPedidos />
}
