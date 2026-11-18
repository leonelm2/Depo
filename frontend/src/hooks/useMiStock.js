import { useEffect, useState, useCallback, useMemo } from 'react'
import { apiFetch } from '../api'

export function useMiStock(token) {
  const [activeTab, setActiveTab] = useState('resumen') // 'resumen' | 'kit' | 'stock' | 'consumo' | 'historial'
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState(null)
  const [msg, setMsg] = useState(null)

  // Datos del Kit
  const [kit, setKit] = useState(null)
  const [itemsKit, setItemsKit] = useState([])

  // Datos de Depósito Físico
  const [institucion, setInstitucion] = useState(null)
  const [depositoItems, setDepositoItems] = useState([])

  // Historiales
  const [historialRetiros, setHistorialRetiros] = useState([])
  const [historialConsumos, setHistorialConsumos] = useState([])
  const [historialDistribuciones, setHistorialDistribuciones] = useState([])
  const [historialFilter, setHistorialFilter] = useState('todos') // 'todos' | 'retiro' | 'distribucion' | 'consumo'

  // Búsqueda y filtros
  const [searchQuery, setSearchQuery] = useState('')
  const [stockStatusFilter, setStockStatusFilter] = useState('todos') // 'todos' | 'con_stock' | 'sin_stock'

  // Formulario de consumo
  const [consumos, setConsumos] = useState({})
  const [savingConsumo, setSavingConsumo] = useState(false)

  // Carga unificada de datos
  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    setError(null)

    try {
      const [stockRes, depoRes, retirosRes, consumosRes, distRes] = await Promise.allSettled([
        apiFetch('/api/directivo/mi-stock', { token }),
        apiFetch('/api/directivo/deposito', { token }),
        apiFetch('/api/directivo/historial-retiros', { token }),
        apiFetch('/api/directivo/deposito/historial?limit=100', { token }),
        apiFetch('/api/directivo/distribuciones/historial', { token }),
      ])

      // 1. Kit
      if (stockRes.status === 'fulfilled' && stockRes.value.ok) {
        const data = await stockRes.value.json()
        setKit(data.kit || null)
        setItemsKit(data.items || [])
      } else {
        setKit(null)
        setItemsKit([])
      }

      // 2. Depósito
      if (depoRes.status === 'fulfilled' && depoRes.value.ok) {
        const data = await depoRes.value.json()
        setInstitucion(data.institucion || null)
        const items = data.items || []
        setDepositoItems(items)

        // Inicializar form de consumo
        setConsumos((prev) => {
          const init = {}
          for (const item of items) {
            init[item.producto_id] = prev[item.producto_id] || { cantidad: '', categoria: '', motivo: '' }
          }
          return init
        })
      } else {
        setDepositoItems([])
      }

      // 3. Retiros
      if (retirosRes.status === 'fulfilled' && retirosRes.value.ok) {
        const data = await retirosRes.value.json()
        setHistorialRetiros(data.historial || [])
      } else {
        setHistorialRetiros([])
      }

      // 4. Consumos
      if (consumosRes.status === 'fulfilled' && consumosRes.value.ok) {
        const data = await consumosRes.value.json()
        setHistorialConsumos(data.historial || [])
      } else {
        setHistorialConsumos([])
      }

      // 5. Distribuciones recibidas
      if (distRes.status === 'fulfilled' && distRes.value.ok) {
        const data = await distRes.value.json()
        setHistorialDistribuciones(data.lotes || [])
      } else {
        setHistorialDistribuciones([])
      }
    } catch {
      setError('Error al comunicar con el servidor.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [token])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Métricas calculadas
  const totalStockActual = useMemo(() => {
    return depositoItems.reduce((acc, item) => acc + Number(item.stock_actual || 0), 0)
  }, [depositoItems])

  const totalConsumido = useMemo(() => {
    return depositoItems.reduce((acc, item) => acc + Number(item.total_consumido || 0), 0)
  }, [depositoItems])

  const totalRecibido = useMemo(() => {
    return depositoItems.reduce((acc, item) => acc + Number(item.total_recibido || 0), 0)
  }, [depositoItems])

  const productosConStock = useMemo(() => {
    return depositoItems.filter((i) => Number(i.stock_actual || 0) > 0).length
  }, [depositoItems])

  const totalPendienteRetirar = useMemo(() => {
    if (!kit || itemsKit.length === 0) return 0
    return itemsKit.reduce((sum, it) => sum + Number(it.restante || 0), 0)
  }, [kit, itemsKit])

  // Desglose del kit
  const anualItems = useMemo(() => {
    return itemsKit.map((it) => ({
      ...it,
      asignado: Number(it.cantidad_por_kit || 0),
      retirado: Number(it.retirado_anual || 0),
      pendiente: Math.max(0, Number(it.cantidad_por_kit || 0) - Number(it.retirado_anual || 0)),
    }))
  }, [itemsKit])

  const refuerzoItems = useMemo(() => {
    return itemsKit
      .filter((it) => Number(it.pedido_refuerzo || 0) > 0 || Number(it.retirado_refuerzo || 0) > 0)
      .map((it) => ({
        ...it,
        asignado: Number(it.pedido_refuerzo || 0),
        retirado: Number(it.retirado_refuerzo || 0),
        pendiente: Math.max(0, Number(it.pedido_refuerzo || 0) - Number(it.retirado_refuerzo || 0)),
      }))
  }, [itemsKit])

  const productosPendientesDeRetiro = useMemo(() => {
    return itemsKit.filter((it) => Number(it.restante || 0) > 0)
  }, [itemsKit])

  // Acción rápida: consumir un producto puntual
  const handleQuickConsumir = (productoId) => {
    setActiveTab('consumo')
    setConsumos((prev) => ({
      ...prev,
      [productoId]: {
        ...(prev[productoId] || { categoria: '', motivo: '' }),
        cantidad: prev[productoId]?.cantidad || '1',
      }
    }))
  }

  // Guardar consumo
  const handleGuardarConsumo = async () => {
    const itemsPayload = Object.entries(consumos)
      .filter(([, v]) => Number(v.cantidad) > 0)
      .map(([pid, v]) => ({
        id_producto: Number(pid),
        cantidad: Number(v.cantidad),
        categoria: v.categoria || null,
        motivo: v.motivo || null,
      }))

    if (itemsPayload.length === 0) {
      setMsg({ type: 'error', text: 'Ingresá al menos una cantidad mayor a 0 para registrar.' })
      return
    }

    setSavingConsumo(true)
    setMsg(null)

    try {
      const res = await apiFetch('/api/directivo/deposito/consumo', {
        token,
        method: 'POST',
        body: JSON.stringify({ items: itemsPayload }),
      })
      const data = await res.json().catch(() => ({}))

      if (res.ok) {
        setMsg({
          type: 'success',
          text: `Consumo registrado para ${data.registrados} producto${data.registrados !== 1 ? 's' : ''}. Stock actualizado.`,
        })
        const reset = {}
        for (const item of depositoItems) {
          reset[item.producto_id] = { cantidad: '', categoria: '', motivo: '' }
        }
        setConsumos(reset)
        await loadData(true)
      } else {
        setMsg({ type: 'error', text: data.error || 'No se pudo registrar el consumo.' })
      }
    } catch {
      setMsg({ type: 'error', text: 'Error de conexión al registrar consumo.' })
    } finally {
      setSavingConsumo(false)
    }
  }

  // Flujo consolidado para Historial
  const timelineFlujos = useMemo(() => {
    const list = []

    for (const r of historialRetiros) {
      list.push({
        id: `retiro-${r.id}`,
        tipo: 'retiro',
        titulo: `Retiro de Kit #${r.id_pedido || r.id}`,
        subtitulo: r.tipo_pedido === 'refuerzo' ? 'Pedido extraordinario (refuerzo)' : 'Kit anual ordinario',
        fecha: r.fecha_entrega || r.fecha_retiro,
        tipoLabel: 'Retiro de Kit',
        items: (r.items || []).map((i) => ({
          nombre: i.producto_nombre,
          cantidad: i.cantidad_entregada || i.cantidad_solicitada,
          unidad: i.unidad_medida || 'u.',
        })),
        detalles: r.cargo_retira ? `Retirado por: ${r.cargo_retira}` : null,
      })
    }

    for (const d of historialDistribuciones) {
      list.push({
        id: `dist-${d.lote_id}`,
        tipo: 'distribucion',
        titulo: `Recepción de Lote #${d.lote_id}`,
        subtitulo: `${d.deposito_nombre || 'Depósito'} · Zona ${d.zona_nombre || '-'}`,
        fecha: d.recibido_at || d.created_at,
        tipoLabel: 'Recepción en Escuela',
        items: (d.items || []).map((i) => ({
          nombre: i.producto_nombre,
          cantidad: i.cantidad_recibida,
          unidad: i.unidad_medida || 'u.',
          danado: i.cantidad_danada,
        })),
        detalles: d.lote_estado === 'con_reclamos' ? 'Recepción con observaciones' : 'Recepción confirmada',
      })
    }

    for (const c of historialConsumos) {
      list.push({
        id: `consumo-${c.id}`,
        tipo: 'consumo',
        titulo: `Consumo: ${c.producto_nombre}`,
        subtitulo: c.categoria ? `Área: ${c.categoria}` : 'Uso interno',
        fecha: c.fecha,
        tipoLabel: 'Consumo Interno',
        items: [
          {
            nombre: c.producto_nombre,
            cantidad: `-${c.cantidad}`,
            unidad: c.unidad_medida || 'u.',
          },
        ],
        detalles: c.motivo ? `"${c.motivo}" (${c.usuario || 'Directivo'})` : (c.usuario || 'Directivo'),
      })
    }

    list.sort((a, b) => new Date(b.fecha || 0).getTime() - new Date(a.fecha || 0).getTime())

    if (historialFilter === 'todos') return list
    return list.filter((item) => item.tipo === historialFilter)
  }, [historialRetiros, historialDistribuciones, historialConsumos, historialFilter])

  // Filtrado de stock
  const filteredStockItems = useMemo(() => {
    return depositoItems.filter((it) => {
      const matchQuery = !searchQuery || it.producto_nombre?.toLowerCase().includes(searchQuery.toLowerCase())
      if (!matchQuery) return false

      if (stockStatusFilter === 'con_stock') return Number(it.stock_actual) > 0
      if (stockStatusFilter === 'sin_stock') return Number(it.stock_actual) <= 0
      return true
    })
  }, [depositoItems, searchQuery, stockStatusFilter])

  return {
    activeTab,
    setActiveTab,
    loading,
    refreshing,
    error,
    msg,
    setMsg,
    kit,
    itemsKit,
    institucion,
    depositoItems,
    historialRetiros,
    historialConsumos,
    historialDistribuciones,
    historialFilter,
    setHistorialFilter,
    searchQuery,
    setSearchQuery,
    stockStatusFilter,
    setStockStatusFilter,
    consumos,
    setConsumos,
    savingConsumo,
    loadData,
    totalStockActual,
    totalConsumido,
    totalRecibido,
    productosConStock,
    totalPendienteRetirar,
    anualItems,
    refuerzoItems,
    productosPendientesDeRetiro,
    handleQuickConsumir,
    handleGuardarConsumo,
    timelineFlujos,
    filteredStockItems,
  }
}
