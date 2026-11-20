import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../api'
import {
  formatDate,
  todayInputValue,
  ForwardComprobante,
  printSolicitud,
  SolicitudesTable,
  EntregadasHistorialTable,
} from './solicitudes-retiro/ComprobanteAndPrint'
import DirectivoRetiroForm from './solicitudes-retiro/DirectivoRetiroForm'

export default function SolicitudesRetiro({ embedded = false }) {
  const { token, user } = useAuth()
  const [pedidos, setPedidos] = useState([])
  const [solicitudes, setSolicitudes] = useState([])
  const [selectedPedidoId, setSelectedPedidoId] = useState('')
  const [cantidades, setCantidades] = useState({})
  const [fechaRetiro, setFechaRetiro] = useState(todayInputValue())
  const [retiraTipo, setRetiraTipo] = useState('directivo')
  const [retiraNombre, setRetiraNombre] = useState('')
  const [retiraDni, setRetiraDni] = useState('')
  const [solicitarEnvio, setSolicitarEnvio] = useState(false)
  const [observaciones, setObservaciones] = useState('')
  const [msg, setMsg] = useState({ text: '', type: '' })
  const [loading, setLoading] = useState(true)
  const [creando, setCreando] = useState(false)
  const [processingId, setProcessingId] = useState(null)
  const [comprobante, setComprobante] = useState(null)
  const [historialEntregadas, setHistorialEntregadas] = useState([])
  const printRef = useRef(null)
  const [operatorPedidos, setOperatorPedidos] = useState([])
  const [operatorPedidosLoading, setOperatorPedidosLoading] = useState(false)

  const isDirectivo = user?.role === 'directivo'
  const isOperador = user?.role === 'operador' || user?.role === 'admin' || user?.role === 'master'

  const selectedPedido = useMemo(
    () => pedidos.find((pedido) => Number(pedido.id) === Number(selectedPedidoId)) || null,
    [pedidos, selectedPedidoId]
  )

  const loadData = async () => {
    setLoading(true)
    try {
      if (isDirectivo) {
        const [dispRes, misRes] = await Promise.all([
          apiFetch('/api/entregas/solicitudes/productos-disponibles', { token }),
          apiFetch('/api/entregas/solicitudes/mis', { token })
        ])
        if (dispRes.ok) {
          const data = await dispRes.json()
          setPedidos(data.pedidos || [])
        }
        if (misRes.ok) {
          const data = await misRes.json()
          setSolicitudes(data.solicitudes || [])
        }
      } else if (isOperador) {
        const [pendRes, entRes] = await Promise.all([
          apiFetch('/api/entregas/solicitudes/pendientes', { token }),
          apiFetch('/api/entregas/solicitudes/entregadas', { token })
        ])
        if (pendRes.ok) {
          const data = await pendRes.json()
          setSolicitudes(data.solicitudes || [])
        }
        if (entRes.ok) {
          const data = await entRes.json()
          setHistorialEntregadas(data.solicitudes || [])
        }
      }
    } catch {
      setMsg({ text: 'No se pudieron cargar las solicitudes de retiro', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [token, user?.role])

  const handleCantidadChange = (productoId, value) => {
    setCantidades((prev) => ({
      ...prev,
      [productoId]: value
    }))
  }

  const handleCreate = async (event) => {
    event.preventDefault()
    setMsg({ text: '', type: '' })

    const items = Object.entries(cantidades)
      .map(([productoId, cantidad]) => ({
        producto_id: Number(productoId),
        cantidad: Number(cantidad)
      }))
      .filter((item) => item.producto_id > 0 && item.cantidad > 0)

    if (!selectedPedidoId || items.length === 0) {
      setMsg({ text: 'Selecciona un pedido y al menos un producto con cantidad.', type: 'error' })
      return
    }

    if (!token) {
      setMsg({ text: 'Tu sesión expiró. Por favor iniciá sesión nuevamente.', type: 'error' })
      return
    }

    setCreando(true)

    try {
      const res = await apiFetch('/api/entregas/solicitudes', {
        token,
        method: 'POST',
        body: JSON.stringify({
          id_pedido: Number(selectedPedidoId),
          fecha_retiro: fechaRetiro,
          retira_tipo: retiraTipo,
          retira_nombre: retiraTipo === 'otro' ? retiraNombre.trim() : null,
          retira_dni: retiraTipo === 'otro' ? retiraDni.trim() : null,
          solicitar_envio: solicitarEnvio,
          observaciones: observaciones.trim() || null,
          items
        })
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMsg({ text: data.error || 'No se pudo crear la solicitud de retiro', type: 'error' })
        return
      }

      setSelectedPedidoId('')
      setCantidades({})
      setFechaRetiro(todayInputValue())
      setRetiraTipo('directivo')
      setRetiraNombre('')
      setRetiraDni('')
      setSolicitarEnvio(false)
      setObservaciones('')
      setMsg({ text: 'Solicitud de retiro creada correctamente.', type: 'success' })
      loadData()
    } catch (err) {
      setMsg({ text: err.message || 'Error de conexión al crear la solicitud', type: 'error' })
    } finally {
      setCreando(false)
    }
  }

  const handleEntregar = async (solicitudId) => {
    setProcessingId(solicitudId)
    setMsg({ text: '', type: '' })
    try {
      const res = await apiFetch(`/api/entregas/solicitudes/${solicitudId}/entregar`, {
        token,
        method: 'POST'
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMsg({ text: data.error || 'No se pudo confirmar la entrega', type: 'error' })
        return
      }
      setComprobante(data.solicitud)
      setMsg({ text: 'Entrega confirmada. Ya podes imprimir el comprobante.', type: 'success' })
      loadData()
    } finally {
      setProcessingId(null)
    }
  }

  const handleAccept = async (solicitudId) => {
    setProcessingId(solicitudId)
    setMsg({ text: '', type: '' })
    try {
      const res = await apiFetch(`/api/entregas/solicitudes/${solicitudId}/aceptar`, {
        token,
        method: 'PATCH'
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMsg({ text: data.error || 'No se pudo aceptar la solicitud', type: 'error' })
        return
      }
      setSolicitudes(prev => prev.map(s => s.id === solicitudId ? { ...s, estado: 'aceptada', id_usuario_acepta: data.solicitud?.id_usuario_acepta || null } : s))
      setMsg({ text: `Solicitud #${solicitudId} aceptada.`, type: 'success' })
    } catch {
      setMsg({ text: 'Error de conexiÃ³n al aceptar solicitud', type: 'error' })
    } finally {
      setTimeout(() => setMsg({ text: '', type: '' }), 3000)
      setProcessingId(null)
    }
  }

  const printComprobante = () => {
    if (!printRef.current) return
    const printWindow = window.open('', '_blank', 'width=900,height=700')
    if (!printWindow) return

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Comprobante de entrega</title>
          <style>
            * { box-sizing: border-box; font-family: Arial, sans-serif; }
            body { margin: 24px; color: #111827; font-size: 13px; }
            h2 { font-size: 18px; }
            table { page-break-inside: avoid; }
          </style>
        </head>
        <body>${printRef.current.innerHTML}</body>
      </html>
    `)
    printWindow.document.close()
    printWindow.focus()
    setTimeout(() => {
      printWindow.print()
      printWindow.close()
    }, 250)
  }

  if (loading) {
    return <div className="sv-empty-state">Cargando solicitudes de retiro...</div>
  }

  return (
    <div style={{ marginTop: embedded ? 0 : 8 }}>
      {!embedded && <h2>Solicitudes de retiro</h2>}

      {msg.text && (
        <div className={`msg show ${msg.type === 'success' ? 'msg-success' : 'msg-error'}`}>
          {msg.text}
        </div>
      )}

      {isDirectivo && (
        <DirectivoRetiroForm
          pedidos={pedidos}
          selectedPedidoId={selectedPedidoId}
          setSelectedPedidoId={setSelectedPedidoId}
          setCantidades={setCantidades}
          selectedPedido={selectedPedido}
          isDirectivo={isDirectivo}
          cantidades={cantidades}
          handleCantidadChange={handleCantidadChange}
          fechaRetiro={fechaRetiro}
          setFechaRetiro={setFechaRetiro}
          retiraTipo={retiraTipo}
          setRetiraTipo={setRetiraTipo}
          retiraDni={retiraDni}
          setRetiraDni={setRetiraDni}
          retiraNombre={retiraNombre}
          setRetiraNombre={setRetiraNombre}
          solicitarEnvio={solicitarEnvio}
          setSolicitarEnvio={setSolicitarEnvio}
          observaciones={observaciones}
          setObservaciones={setObservaciones}
          creando={creando}
          handleCreate={handleCreate}
          solicitudes={solicitudes}
          setComprobante={setComprobante}
        />
      )}

      {isOperador && (
        <>
          {solicitudes.length === 0 ? (
            <div>
              <div className="sv-empty-state">No hay solicitudes de retiro pendientes.</div>
              <div style={{ marginTop: 12 }}>
                <button type="button" onClick={async () => {
                  setOperatorPedidosLoading(true)
                  try {
                    const res = await apiFetch('/api/entregas/pedidos-disponibles', { token })
                    if (res.ok) {
                      const data = await res.json()
                      setOperatorPedidos(data.pedidos || [])
                    } else {
                      setOperatorPedidos([])
                    }
                  } catch {
                    setOperatorPedidos([])
                  } finally {
                    setOperatorPedidosLoading(false)
                  }
                }}>Ver pedidos con pendientes</button>
              </div>
              {operatorPedidosLoading ? (
                <p style={{ color: 'var(--muted)', marginTop: 12 }}>Cargando pedidos...</p>
              ) : operatorPedidos.length > 0 ? (
                <table style={{ marginTop: 12 }}>
                  <thead><tr><th>Pedido</th><th>InstituciÃ³n</th><th>Fecha</th><th>Items pendientes</th></tr></thead>
                  <tbody>
                    {operatorPedidos.map(p => (
                      <tr key={p.id}>
                        <td>#{p.id}</td>
                        <td>{p.institucion_nombre}</td>
                        <td>{formatDate(p.fecha_creacion)}</td>
                        <td>{p.items.filter(i => i.cantidad_pendiente > 0).length}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
            </div>
          ) : (
            <SolicitudesTable
              solicitudes={solicitudes}
              onEntregar={user?.role === 'master' ? null : handleEntregar}
              onAccept={user?.role === 'master' ? null : handleAccept}
              processingId={processingId}
              onPrintComprobante={printSolicitud}
            />
          )}
        </>
      )}

      {/* Historial de solicitudes entregadas */}
      {!isDirectivo && (
        <EntregadasHistorialTable
          historial={isDirectivo ? solicitudes.filter(s => s.estado === 'entregado') : historialEntregadas}
        />
      )}

      {comprobante && (
        <div style={{ marginTop: 18, border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 12, background: '#f9fafb' }}>
            <strong>Comprobante solicitud #{comprobante.id}</strong>
            <button type="button" className="secondary" onClick={printComprobante} style={{ width: 'auto', margin: 0 }}>
              Imprimir comprobante
            </button>
          </div>
          <ForwardComprobante solicitud={comprobante} forwardedRef={printRef} />
        </div>
      )}
    </div>
  )
}
