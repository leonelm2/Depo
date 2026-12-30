import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../api'
import ActionIcon from './ui/ActionIcon'
import {
  fileToBase64,
  RemitosHistorySection,
  RemitoDetalleModal,
} from './recepcion-licitacion/RemitoModalAndPrint'
import {
  RecepcionListTable,
  RecepcionIngresoTable,
} from './recepcion-licitacion/RecepcionIngresoTable'

export default function RecepcionLicitacion() {
  const { token, user } = useAuth()
  const navigate = useNavigate()
  const [recepciones, setRecepciones] = useState([])
  const [detalle, setDetalle] = useState(null)
  const [depositos, setDepositos] = useState([])
  const [selectedDeposito, setSelectedDeposito] = useState('')
  const [ingresos, setIngresos] = useState({})
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState({ text: '', type: '' })
  const [remitos, setRemitos] = useState([])
  const [remitosLoading, setRemitosLoading] = useState(false)
  const [danioFiles, setDanioFiles] = useState({})
  const [detalleRemito, setDetalleRemito] = useState(null)
  const [showFotos, setShowFotos] = useState(false)
  const [viewingImageIndex, setViewingImageIndex] = useState(0)

  const loadRecepciones = async () => {
    setLoading(true)
    try {
      const res = await apiFetch('/api/depositos/licitacion/recepciones', { token })
      if (res.ok) {
        const data = await res.json()
        setRecepciones(data.licitaciones || [])
      }
    } catch { /* ignore */ }
    setLoading(false)
  }

  const loadDepositos = async () => {
    const res = await apiFetch('/api/depositos', { token })
    if (res.ok) {
      const data = await res.json()
      setDepositos(data.depositos || [])
      if (data.depositos?.length > 0) setSelectedDeposito(data.depositos[0].id)
    }
  }

  useEffect(() => {
    loadRecepciones()
    loadDepositos()
  }, [])

  const verDetalle = async (id) => {
    setLoading(true)
    setRemitos([])
    try {
      const [detalleRes, remitosRes] = await Promise.all([
        apiFetch(`/api/depositos/licitacion/recepciones/${id}`, { token }),
        apiFetch(`/api/depositos/licitacion/recepciones/${id}/remitos`, { token })
      ])
      if (detalleRes.ok) {
        const data = await detalleRes.json()
        setDetalle(data)
        setIngresos({})
        setDanioFiles({})
      }
      if (remitosRes.ok) {
        const data = await remitosRes.json()
        setRemitos(data.remitos || [])
      }
    } catch { /* ignore */ }
    setLoading(false)
  }

  const handleQtyChange = (prodId, val) => {
    setIngresos(prev => ({ 
      ...prev, 
      [prodId]: { ...prev[prodId], cantidad: val } 
    }))
  }

  const handleDamagedQtyChange = (prodId, val) => {
    setIngresos(prev => ({
      ...prev,
      [prodId]: { ...prev[prodId], cantidad_danada: val }
    }))
  }

  const handleDamageObsChange = (prodId, val) => {
    setIngresos(prev => ({
      ...prev,
      [prodId]: { ...prev[prodId], obs_danio: val }
    }))
  }

  const handleDamageFilesChange = (prodId, files) => {
    const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB por archivo
    const validFiles = []
    let oversized = false

    for (const file of files || []) {
      if (file.size > MAX_FILE_SIZE) {
        oversized = true
      } else {
        validFiles.push(file)
      }
    }

    if (oversized) {
      setMsg({ text: 'Algunas imágenes exceden 10MB. Solo se cargaron las imágenes válidas.', type: 'warning' })
    }

    setDanioFiles(prev => ({ ...prev, [prodId]: validFiles }))
  }

  const handleExpiryChange = (prodId, val) => {
    setIngresos(prev => ({ 
      ...prev, 
      [prodId]: { ...prev[prodId], fecha_vencimiento: val } 
    }))
  }

  const openDetalleRemito = (remito) => {
    setDetalleRemito(remito)
    setShowFotos(false)
    setViewingImageIndex(0)
  }

  const closeDetalleRemito = () => {
    setDetalleRemito(null)
    setShowFotos(false)
    setViewingImageIndex(0)
  }

  const nextImage = () => {
    if (detalleRemito && viewingImageIndex < detalleRemito.imagenes.length - 1) {
      setViewingImageIndex(viewingImageIndex + 1)
    }
  }

  const prevImage = () => {
    if (detalleRemito && viewingImageIndex > 0) {
      setViewingImageIndex(viewingImageIndex - 1)
    }
  }

  const handleConfirmarIngreso = async () => {
    if (!selectedDeposito) {
      alert('Seleccione un depósito de destino')
      return
    }

    const payloadIngresos = Object.entries(ingresos)
      .filter(([, data]) => Number(data.cantidad) > 0 || Number(data.cantidad_danada) > 0)
      .map(([id, data]) => ({ 
        producto_id: Number(id), 
        cantidad: Number(data.cantidad),
        cantidad_danada: Number(data.cantidad_danada || 0),
        obs_danio: data.obs_danio || null,
        fecha_vencimiento: data.fecha_vencimiento || null
      }))

    if (payloadIngresos.length === 0) {
      alert('Cargue al menos una cantidad en buen estado o dañada')
      return
    }

    for (const item of payloadIngresos) {
      const det = detalle.items.find(it => Number(it.producto_id) === item.producto_id)
      const yaRecibido = detalle.recibidos?.find(
        r => r.producto?.trim().toLowerCase() === det?.producto?.trim().toLowerCase()
      )?.total_recibida || 0
      const pendiente = Math.max(0, Number(det?.cantidad_total || 0) - Number(yaRecibido))
      if (Number(item.cantidad) + Number(item.cantidad_danada) > pendiente) {
        alert(`La suma recibida + dañada supera el pendiente de ${det?.producto}`)
        return
      }
    }

    setSaving(true)
    try {
      const res = await apiFetch('/api/depositos/licitacion/registrar-ingreso', {
        token,
        method: 'POST',
        body: JSON.stringify({
          licitacion_id: detalle.id,
          id_deposito: Number(selectedDeposito),
          ingresos: payloadIngresos,
          observaciones: 'Ingreso desde Recepción de Licitación'
        })
      })

      if (res.ok) {
        const data = await res.json()

        // Subir imágenes de daños luego de crear remito
        if (data.remito_id) {
          for (const [prodId, files] of Object.entries(danioFiles)) {
            const cantDanada = Number(ingresos[prodId]?.cantidad_danada || 0)
            if (cantDanada <= 0 || !files?.length) continue
            for (const file of files) {
              try {
                const b64 = await fileToBase64(file)
                await apiFetch('/api/depositos/licitacion/danio/imagen', {
                  token,
                  method: 'POST',
                  body: JSON.stringify({
                    remito_id: data.remito_id,
                    producto_id: Number(prodId),
                    nombre: file.name,
                    mime_type: file.type,
                    datos: b64
                  })
                })
              } catch {
                // Si falla una imagen, no se revierte el remito.
              }
            }
          }
        }

        setMsg({ text: `Mercadería ingresada al stock correctamente — ${data.numero_remito}`, type: 'success' })
        setIngresos({})
        setDanioFiles({})
        // Recargar detalle y remitos
        setRemitosLoading(true)
        const [detalleRes, remitosRes] = await Promise.all([
          apiFetch(`/api/depositos/licitacion/recepciones/${detalle.id}`, { token }),
          apiFetch(`/api/depositos/licitacion/recepciones/${detalle.id}/remitos`, { token })
        ])
        if (detalleRes.ok) setDetalle(await detalleRes.json())
        if (remitosRes.ok) { const rd = await remitosRes.json(); setRemitos(rd.remitos || []) }
        setRemitosLoading(false)
        loadRecepciones()
      } else {
        const data = await res.json()
        setMsg({ text: data.error || 'Error al procesar ingreso', type: 'error' })
      }
    } catch {
      setMsg({ text: 'Error de conexión', type: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const handlePrintRemitoGeneral = async () => {
    navigate(`/print/remito-general/${detalle.id}`)
  }

  const handleCerrarYRemitoGeneral = async () => {
    if (!window.confirm('¿Cerrar esta licitación y generar el Remito General? Esta acción no se puede deshacer.')) return
    try {
      const res = await apiFetch(`/api/depositos/licitacion/cerrar/${detalle.id}`, { token, method: 'POST' })
      if (!res.ok) {
        const d = await res.json()
        setMsg({ text: d.error || 'No se pudo cerrar la licitación', type: 'error' })
        return
      }
      setDetalle(prev => ({ ...prev, estado: 'completada' }))
      navigate(`/print/remito-general/${detalle.id}`)
    } catch {
      setMsg({ text: 'Error de conexión', type: 'error' })
    }
  }

  const todoCompleto = detalle
    ? detalle.items.every(item => {
        const yaRecibido = detalle.recibidos?.find(
          r => r.producto?.trim().toLowerCase() === item.producto?.trim().toLowerCase()
        )?.total_recibida || 0
        return Number(yaRecibido) >= Number(item.cantidad_total)
      })
    : false

  return (
    <div className="card recepcion-card">
      <h2 style={{ marginTop: 0 }}>Recepción de Licitación</h2>
      <p style={{ color: 'var(--muted)', marginTop: 0 }}>
        Módulo de control de ingreso de mercadería al depósito central.
      </p>

      {msg.text && (
        <div className={`msg show ${msg.type === 'success' ? 'msg-success' : 'msg-error'}`} style={{ marginBottom: 20 }}>
          {msg.text}
        </div>
      )}

      {!detalle ? (
        <RecepcionListTable
          loading={loading}
          recepciones={recepciones}
          verDetalle={verDetalle}
        />
      ) : (
        <section>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 20, gap: 16, flexWrap: 'wrap' }}>
            <button className="secondary" onClick={() => setDetalle(null)}>⬅ Volver al listado</button>
            <div style={{ textAlign: 'right', minWidth: 0, maxWidth: '100%' }}>
              <label style={{ display: 'block', fontSize: '0.85rem' }}>Depósito de destino:</label>
              <select 
                value={selectedDeposito} 
                onChange={e => setSelectedDeposito(e.target.value)}
                style={{ padding: '8px 12px', borderRadius: 8, minWidth: 0, width: 'min(260px, 100%)' }}
                disabled
              >
                {depositos
                  .filter(d => (d.tipo || d.tipo_deposito) === 'central' || String(d.id) === '1' || String(d.nombre || '').toLowerCase().includes('central'))
                  .map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)
                }
              </select>
            </div>
          </div>

          <h3 style={{ borderBottom: '2px solid var(--primary)', paddingBottom: 10 }}>
            Carga de Ingreso — {detalle.titulo_display || `Licitación #${detalle.id} (${detalle.anio})`}
          </h3>

          <RecepcionIngresoTable
            detalle={detalle}
            ingresos={ingresos}
            danioFiles={danioFiles}
            handleQtyChange={handleQtyChange}
            handleDamagedQtyChange={handleDamagedQtyChange}
            handleDamageObsChange={handleDamageObsChange}
            handleDamageFilesChange={handleDamageFilesChange}
            handleExpiryChange={handleExpiryChange}
            isMaster={user?.role === 'master'}
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, marginTop: 8 }}>
            <div>
              {detalle.estado === 'completada' && (
                <button className="secondary" onClick={handlePrintRemitoGeneral} style={{ gap: 6 }}>
                  📄 Remito General
                </button>
              )}
            </div>
            <div style={{ display: 'flex', gap: 14 }}>
              <button className="secondary" onClick={() => setDetalle(null)} disabled={saving} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <ActionIcon name="cancelar" size={14} /> Cancelar
              </button>
              {user?.role !== 'master' && (
                detalle.estado === 'completada' ? null : todoCompleto ? (
                  <button className="primary" onClick={handleCerrarYRemitoGeneral} disabled={saving}
                    style={{ background: '#16a34a', borderColor: '#16a34a', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <ActionIcon name="aprobar" size={16} /> Cerrar Licitación y Generar Remito General
                  </button>
                ) : (
                  <button className="primary" onClick={handleConfirmarIngreso} disabled={saving} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <ActionIcon name="guardar" size={16} />
                    {saving ? 'Registrando...' : 'Confirmar Ingreso a Stock'}
                  </button>
                )
              )}
            </div>
          </div>

          <RemitosHistorySection
            remitosLoading={remitosLoading}
            remitos={remitos}
            openDetalleRemito={openDetalleRemito}
          />
        </section>
      )}
      
      <RemitoDetalleModal
        detalleRemito={detalleRemito}
        closeDetalleRemito={closeDetalleRemito}
        showFotos={showFotos}
        setShowFotos={setShowFotos}
        viewingImageIndex={viewingImageIndex}
        setViewingImageIndex={setViewingImageIndex}
        prevImage={prevImage}
        nextImage={nextImage}
        detalle={detalle}
      />
    </div>
  )
}
