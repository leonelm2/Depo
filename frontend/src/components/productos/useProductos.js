import { useState, useEffect, useMemo, useRef } from 'react'
import { apiFetch } from '../../api'

const INITIAL_PRODUCTO_FORM = {
  codigo_sku: '',
  nombre: '',
  marca: '',
  unidad_medida: 'unidad',
  ubicacion_estante: '',
  stock_minimo: 0,
  id_categoria: '',
  descripcion: '',
  es_perecedero: false,
  requiere_autorizacion: false
}

export function useProductos({ token, user }) {
  const isOperadorCivico = user?.role === 'operador_civico'
  const [productos, setProductos] = useState([])
  const [categorias, setCategorias] = useState([])
  const [msg, setMsg] = useState({ text: '', type: '' })
  const [formOpen, setFormOpen] = useState(false)
  const [importModalOpen, setImportModalOpen] = useState(false)
  const [importLoading, setImportLoading] = useState(false)
  const fileInputRef = useRef(null)
  const [editModal, setEditModal] = useState(null)
  const [deleteModal, setDeleteModal] = useState(null)
  const [detailModal, setDetailModal] = useState(null)
  const [exportModalOpen, setExportModalOpen] = useState(false)
  const [searchText, setSearchText] = useState('')
  const [filterCategoria, setFilterCategoria] = useState('')
  const [filterEstado, setFilterEstado] = useState('')
  const [filterFechaDesde, setFilterFechaDesde] = useState('')
  const [filterFechaHasta, setFilterFechaHasta] = useState('')
  const [sortBy, setSortBy] = useState('nombre_asc')
  const [form, setForm] = useState(INITIAL_PRODUCTO_FORM)
  const [vencimientosProximos, setVencimientosProximos] = useState(new Set())
  const [, setStockPorDeposito] = useState([])

  const loadCategorias = async () => {
    try {
      const res = await apiFetch('/api/productos/categorias', { token })
      if (res.ok) {
        const data = await res.json()
        setCategorias(data.categorias || [])
      }
    } catch { /* ignore */ }
  }

  const loadProductos = async () => {
    try {
      const res = await apiFetch('/api/productos', { token })
      if (res.ok) {
        const data = await res.json()
        setProductos(data.productos || [])
      }
    } catch { /* ignore */ }
  }

  const loadStockPorDeposito = async () => {
    try {
      const res = await apiFetch('/api/depositos/stock-por-producto', { token })
      if (res.ok) {
        const data = await res.json()
        setStockPorDeposito(data.productos || [])
      }
    } catch { /* ignore */ }
  }

  const loadDetail = async (id) => {
    try {
      const res = await apiFetch(`/api/productos/${id}/stock-detalle`, { token })
      if (res.ok) {
        const data = await res.json()
        const prod = productos.find(p => p.id === id)
        setDetailModal({ ...data, producto: prod })
      }
    } catch { /* ignore */ }
  }

  const loadVencimientos = async () => {
    try {
      const res = await apiFetch('/api/depositos/vencimientos-proximos?dias=60', { token })
      if (res.ok) {
        const data = await res.json()
        const ids = new Set((data.alertas || []).map(a => Number(a.id_producto)))
        setVencimientosProximos(ids)
      }
    } catch { /* ignore */ }
  }

  const barcodeBuffer = useRef('')
  const lastKeyTime = useRef(0)

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
      const currentTime = new Date().getTime()
      if (currentTime - lastKeyTime.current > 50) {
        barcodeBuffer.current = ''
      }
      lastKeyTime.current = currentTime
      if (e.key === 'Enter') {
        if (barcodeBuffer.current.length > 0) {
          const scannedCode = barcodeBuffer.current
          barcodeBuffer.current = ''
          const producto = productos.find(p => String(p.codigo_sku) === String(scannedCode))
          if (producto) {
            loadDetail(producto.id)
            setMsg({ text: `Producto escaneado: ${producto.nombre}`, type: 'success' })
          } else {
            setMsg({ text: `Producto no encontrado (Código: ${scannedCode})`, type: 'error' })
          }
        }
      } else if (e.key.length === 1) {
        barcodeBuffer.current += e.key
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [productos])

  useEffect(() => {
    Promise.all([
      loadCategorias(),
      loadProductos(),
      loadStockPorDeposito(),
      loadVencimientos()
    ])
  }, [])

  const handleCreate = async (e) => {
    e.preventDefault()
    setMsg({ text: '', type: '' })

    const payload = {
      codigo_sku: form.codigo_sku.trim() || '',
      nombre: form.nombre.trim(),
      marca: form.marca.trim() || '',
      unidad_medida: form.unidad_medida.trim() || 'unidad',
      ubicacion_estante: form.ubicacion_estante.trim() || '',
      stock_minimo: parseInt(form.stock_minimo) || 0,
      id_categoria: form.id_categoria || null,
      descripcion: form.descripcion.trim() || '',
      es_perecedero: Boolean(form.es_perecedero)
    }

    const res = await apiFetch('/api/productos', {
      token,
      method: 'POST',
      body: JSON.stringify(payload)
    })

    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      setMsg({ text: data.error || 'Error al crear producto', type: 'error' })
      return
    }

    setForm({ ...INITIAL_PRODUCTO_FORM })
    setFormOpen(false)
    setMsg({ text: 'Producto creado exitosamente', type: 'success' })
    loadProductos()
  }

  const handleImportExcel = async (e) => {
    const file = e.target.files[0]
    if (!file) return

    setImportLoading(true)
    try {
      const reader = new FileReader()
      reader.onload = async (evt) => {
        try {
          const XLSX = await import('xlsx')
          const data = new Uint8Array(evt.target.result)
          const wb = XLSX.read(data, { type: 'array' })
          const ws = wb.Sheets[wb.SheetNames[0]]
          const jsonData = XLSX.utils.sheet_to_json(ws)

          const parsedProducts = jsonData.map(row => {
            const findCol = (names) => {
              const key = Object.keys(row).find(k => names.includes(k.toLowerCase().trim()))
              return key ? row[key] : null
            }
            return {
              nombre: findCol(['nombre', 'producto', 'name', 'descripción']),
              codigo_sku: findCol(['sku', 'código', 'codigo', 'codigo sku']),
              marca: findCol(['marca', 'fabricante']),
              stock_actual: parseInt(findCol(['stock', 'stock actual', 'cantidad', 'cantidad actual'])) || 0,
              stock_minimo: parseInt(findCol(['minimo', 'stock minimo', 'alerta'])) || 0,
              precio_unitario: parseFloat(findCol(['precio', 'costo'])) || 0,
              unidad_medida: findCol(['unidad', 'medida', 'uom']) || 'unidad',
              ubicacion_estante: findCol(['ubicacion', 'estante', 'pasillo', 'deposito']),
              descripcion: findCol(['detalle', 'observaciones']),
              es_perecedero: ['si', 'sí', 'true', '1'].includes(String(findCol(['perecedero', 'vence'])).toLowerCase())
            }
          }).filter(p => p.nombre)

          if (parsedProducts.length === 0) {
            setMsg({ text: 'No se encontraron productos válidos o falta la columna "Nombre" en el archivo.', type: 'error' })
            setImportLoading(false)
            return
          }

          const res = await apiFetch('/api/productos/bulk', {
            token,
            method: 'POST',
            body: JSON.stringify(parsedProducts)
          })

          const result = await res.json()
          if (!res.ok) {
            setMsg({ text: result.error || 'Error en la importación masiva', type: 'error' })
          } else {
            setMsg({ text: `Se importaron ${result.importados} productos correctamente. ${result.errores?.length > 0 ? `Hubo ${result.errores.length} errores (filas ignoradas).` : ''}`, type: 'success' })
            setImportModalOpen(false)
            loadProductos()
          }
        } catch (err) {
          console.error(err)
          setMsg({ text: 'Error procesando el archivo Excel', type: 'error' })
        }
        setImportLoading(false)
        if (fileInputRef.current) fileInputRef.current.value = ''
      }
      reader.readAsArrayBuffer(file)
    } catch {
      setImportLoading(false)
      setMsg({ text: 'Error al leer el archivo', type: 'error' })
    }
  }

  const getProductoStock = (producto) => {
    if (isOperadorCivico) {
      return Number(producto.stock_centro_civico ?? producto.stock_total ?? 0)
    }
    return Number(producto.stock_total ?? producto.stock_actual ?? 0)
  }

  const getProductoEstado = (producto) => {
    const stock = getProductoStock(producto)
    const minimo = producto.stock_minimo ?? 0
    if (stock <= 0 || (minimo > 0 && stock <= minimo)) return 'stock_bajo'
    if (vencimientosProximos.has(Number(producto.id))) return 'vence_proximo'
    return 'ok'
  }

  const getProductoFechaLocal = (producto) => {
    const raw = producto?.created_at || producto?.updated_at
    if (!raw) return ''
    if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
      return raw.trim()
    }
    const date = new Date(raw)
    if (Number.isNaN(date.getTime())) return ''
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }

  const getProductoFechaTime = (producto) => {
    const raw = producto?.created_at || producto?.updated_at
    if (!raw) return 0
    const time = new Date(raw).getTime()
    return Number.isNaN(time) ? 0 : time
  }

  const productosVista = useMemo(() => {
    const search = searchText.trim().toLowerCase()

    return [...productos]
      .filter((producto) => {
        const matchesSearch = !search || [
          producto.nombre,
          producto.codigo_sku,
          producto.marca,
          producto.unidad_medida,
          producto.ubicacion_estante,
          isOperadorCivico ? 'Centro Cívico' : producto.deposito,
          producto.categoria_nombre,
        ].some((value) => String(value || '').toLowerCase().includes(search))

        const matchesFecha = (!filterFechaDesde && !filterFechaHasta) || (() => {
          const fechaProd = getProductoFechaLocal(producto)
          if (!fechaProd) return false
          if (filterFechaDesde && fechaProd < filterFechaDesde) return false
          if (filterFechaHasta && fechaProd > filterFechaHasta) return false
          return true
        })()

        return matchesSearch &&
          (!filterCategoria || String(producto.categoria_nombre || '') === filterCategoria) &&
          (!filterEstado || getProductoEstado(producto) === filterEstado) &&
          matchesFecha
      })
      .sort((a, b) => {
        if (sortBy === 'stock_desc') return getProductoStock(b) - getProductoStock(a)
        if (sortBy === 'stock_asc') return getProductoStock(a) - getProductoStock(b)
        if (sortBy === 'categoria_asc') return String(a.categoria_nombre || '').localeCompare(String(b.categoria_nombre || ''), 'es', { sensitivity: 'base' })
        if (sortBy === 'deposito_asc') return String(a.deposito || '').localeCompare(String(b.deposito || ''), 'es', { sensitivity: 'base' })
        if (sortBy === 'fecha_desc') return getProductoFechaTime(b) - getProductoFechaTime(a)
        if (sortBy === 'fecha_asc') return getProductoFechaTime(a) - getProductoFechaTime(b)
        return String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es', { sensitivity: 'base' })
      })
  }, [productos, searchText, filterCategoria, filterEstado, filterFechaDesde, filterFechaHasta, sortBy, vencimientosProximos, isOperadorCivico])

  const handleExportExcel = async (onlyWithStock) => {
    const XLSX = await import('xlsx')
    let dataToExport = productosVista
    if (onlyWithStock) {
      dataToExport = dataToExport.filter(p => (p.stock_total ?? p.stock_actual ?? 0) > 0)
    }

    const wsData = dataToExport.map(p => ({
      'SKU / Código': p.codigo_sku || `#${p.id}`,
      'Nombre': p.nombre,
      'Marca': p.marca || '',
      'Categoría': p.categoria_nombre || '',
      'Ubicación': p.ubicacion_estante || '',
      'Stock Total': p.stock_total ?? p.stock_actual ?? 0,
      'Unidad de medida': p.unidad_medida || 'unidad',
      'Stock Mínimo': p.stock_minimo ?? 0,
      'Perecedero': p.es_perecedero ? 'Sí' : 'No',
      'Cápsula': p.requiere_autorizacion ? 'Sí' : 'No',
      'Descripción': p.descripcion || ''
    }))

    const ws = XLSX.utils.json_to_sheet(wsData)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Productos')
    XLSX.writeFile(wb, `Inventario_Productos_${onlyWithStock ? 'Con_Stock' : 'Todos'}_${new Date().toISOString().split('T')[0]}.xlsx`)
    setExportModalOpen(false)
  }

  const handleEdit = (id) => {
    const producto = productos.find(p => p.id === id)
    if (!producto) return

    setEditModal({
      id: producto.id,
      codigo_sku: producto.codigo_sku || '',
      nombre: producto.nombre || '',
      marca: producto.marca || '',
      unidad_medida: producto.unidad_medida || 'unidad',
      ubicacion_estante: producto.ubicacion_estante || '',
      stock_minimo: producto.stock_minimo ?? 0,
      stock_actual: producto.stock_total ?? producto.stock_actual ?? 0,
      id_categoria: producto.id_categoria || '',
      descripcion: producto.descripcion || '',
      es_perecedero: Boolean(producto.es_perecedero),
      requiere_autorizacion: Boolean(producto.requiere_autorizacion)
    })
  }

  const handleEditSave = async (e) => {
    e.preventDefault()
    if (!editModal) return

    const payload = {
      codigo_sku: String(editModal.codigo_sku || '').trim() || '',
      nombre: String(editModal.nombre || '').trim(),
      marca: String(editModal.marca || '').trim() || '',
      unidad_medida: String(editModal.unidad_medida || '').trim() || 'unidad',
      ubicacion_estante: String(editModal.ubicacion_estante || '').trim() || '',
      stock_minimo: parseInt(editModal.stock_minimo, 10) || 0,
      id_categoria: editModal.id_categoria || null,
      descripcion: String(editModal.descripcion || '').trim() || '',
      es_perecedero: Boolean(editModal.es_perecedero),
      requiere_autorizacion: Boolean(editModal.requiere_autorizacion)
    }

    if (!payload.nombre) {
      setMsg({ text: 'El nombre es obligatorio', type: 'error' })
      return
    }

    const res = await apiFetch(`/api/productos/${editModal.id}`, {
      token,
      method: 'PATCH',
      body: JSON.stringify(payload)
    })

    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      setMsg({ text: data.error || 'No se pudo editar el producto', type: 'error' })
      return
    }

    setEditModal(null)
    setMsg({ text: 'Producto actualizado', type: 'success' })
    loadProductos()
  }

  const handleDelete = async (id) => {
    const producto = productos.find(p => p.id === id)
    if (!producto) return
    setDeleteModal({ id, nombre: producto.nombre })
  }

  const confirmDelete = async () => {
    if (!deleteModal) return

    const res = await apiFetch(`/api/productos/${deleteModal.id}`, {
      token,
      method: 'DELETE'
    })

    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      setMsg({ text: data.error || 'No se pudo eliminar el producto', type: 'error' })
      return
    }

    setDeleteModal(null)
    setMsg({ text: 'Producto eliminado', type: 'success' })
    loadProductos()
  }

  return {
    categorias,
    msg,
    formOpen,
    setFormOpen,
    importModalOpen,
    setImportModalOpen,
    importLoading,
    fileInputRef,
    editModal,
    setEditModal,
    deleteModal,
    setDeleteModal,
    detailModal,
    setDetailModal,
    exportModalOpen,
    setExportModalOpen,
    searchText,
    setSearchText,
    filterCategoria,
    setFilterCategoria,
    filterEstado,
    setFilterEstado,
    filterFechaDesde,
    setFilterFechaDesde,
    filterFechaHasta,
    setFilterFechaHasta,
    sortBy,
    setSortBy,
    form,
    setForm,
    vencimientosProximos,
    productosVista,
    isOperadorCivico,
    getProductoStock,
    loadDetail,
    handleCreate,
    handleImportExcel,
    handleExportExcel,
    handleEdit,
    handleEditSave,
    handleDelete,
    confirmDelete
  }
}
