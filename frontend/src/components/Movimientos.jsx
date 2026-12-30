import { useMemo, useState } from 'react'
import ActionIcon from './ui/ActionIcon'
import InstitutionSelectorModal from './ui/InstitutionSelectorModal'
import ProductSelectorModal from './ui/ProductSelectorModal'
import { useMovimientos } from '../hooks/useMovimientos'
import EgresoModal from './movimientos/EgresoModal'
import IngresoModal from './movimientos/IngresoModal'
import DevolucionModal from './movimientos/DevolucionModal'
import MovimientosTimelineTab from './movimientos/MovimientosTimelineTab'
import BajasHistorialTab from './movimientos/BajasHistorialTab'
import EditarMovimientoModal from './movimientos/EditarMovimientoModal'
import {
  FotoBajaModal,
  MovimientoDetalleModal
} from './movimientos/MovimientoExtraModals'
import { getMovimientoGroupId, groupMovimientos } from './movimientos/movimientosHelpers'
import { printHistorialMovimientos } from '../utils/printHelpers'

export default function Movimientos() {
  const m = useMovimientos()
  const [selectedGroupIds, setSelectedGroupIds] = useState([])

  const groupedMovimientos = useMemo(() => groupMovimientos(m.movimientos), [m.movimientos])

  const activeSelectedIds = useMemo(() => {
    if (selectedGroupIds.length === 0) return []
    const validIds = new Set(groupedMovimientos.map((g, idx) => getMovimientoGroupId(g, idx)))
    return selectedGroupIds.filter((id) => validIds.has(id))
  }, [selectedGroupIds, groupedMovimientos])

  const groupsToPrint = useMemo(() => {
    if (activeSelectedIds.length === 0) return groupedMovimientos
    const selectedSet = new Set(activeSelectedIds)
    return groupedMovimientos.filter((g, idx) => selectedSet.has(getMovimientoGroupId(g, idx)))
  }, [groupedMovimientos, activeSelectedIds])

  const handleToggleGroup = (groupId) => {
    setSelectedGroupIds((prev) =>
      prev.includes(groupId) ? prev.filter((id) => id !== groupId) : [...prev, groupId]
    )
  }

  const handleSelectAllGroups = () => {
    setSelectedGroupIds(groupedMovimientos.map((g, idx) => getMovimientoGroupId(g, idx)))
  }

  const handleClearSelectedGroups = () => {
    setSelectedGroupIds([])
  }

  const selectedBajaDepositoNombre = m.filterBajaDeposito
    ? (m.depositos.find((d) => String(d.id) === String(m.filterBajaDeposito))?.nombre || m.filterBajaDeposito)
    : ''

  return (
    <div>
      {m.isLoading && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(255,255,255,0.7)', zIndex: 9999, display: 'flex', justifyContent: 'center', alignItems: 'center', flexDirection: 'column' }}>
          <div className="spinner" style={{ width: 40, height: 40, border: '4px solid var(--blue)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
          <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
          <p style={{ marginTop: 16, fontWeight: 'bold', color: 'var(--blue)' }}>Procesando, por favor espere...</p>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
        <h2 style={{ margin: 0 }}>Registro de Movimientos</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {m.canCreate && (
            <>
              <button
                type="button"
                className="mov-action-btn"
                style={{ width: 'auto', margin: 0, padding: '10px 18px', fontSize: '0.95rem' }}
                onClick={m.openNewIngreso}
              >
                Ingreso
              </button>
              <button
                type="button"
                className="mov-action-btn"
                style={{ width: 'auto', margin: 0, padding: '10px 18px', fontSize: '0.95rem' }}
                onClick={m.openNewEgreso}
              >
                Egreso
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() =>
              printHistorialMovimientos({
                historialTab: m.historialTab,
                groups: groupsToPrint,
                bajas: m.bajas,
                hasSelection: activeSelectedIds.length > 0,
                filters: {
                  desde: m.filterDesde,
                  hasta: m.filterHasta,
                  tipo: m.filterTipo,
                  usuario: m.filterUsuario,
                  proveedor: m.filterProveedor,
                },
                bajaFilters: {
                  desde: m.filterBajaDesde,
                  hasta: m.filterBajaHasta,
                  depositoNombre: selectedBajaDepositoNombre,
                },
                productos: m.productos,
              })
            }
            className="secondary"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              fontSize: '0.78rem',
              width: 'auto',
              margin: '0',
              cursor: 'pointer',
            }}
          >
            <ActionIcon name="imprimir" size={15} />
            Imprimir
          </button>
        </div>
      </div>

      {m.canCreate && (
        <>
          <EgresoModal {...m} />
          <IngresoModal {...m} />
          <DevolucionModal {...m} />
        </>
      )}

      {m.msg.text && (
        <div className={`msg show ${m.msg.type === 'success' ? 'msg-success' : 'msg-error'}`} style={{ marginBottom: 20 }}>
          {m.msg.text}
        </div>
      )}

      <div style={{ marginTop: 20, overflowX: 'auto' }}>
        <h3>Historial de Movimientos</h3>

        {/* ===== TABS ===== */}
        <div style={{ display: 'flex', gap: 0, marginBottom: 16, borderBottom: '2px solid #e5e7eb' }}>
          <button
            type="button"
            onClick={() => { m.setHistorialTab('movimientos'); m.loadMovimientos() }}
            style={{
              padding: '10px 20px',
              border: 'none',
              borderBottom: m.historialTab === 'movimientos' ? '3px solid #2563eb' : '3px solid transparent',
              background: m.historialTab === 'movimientos' ? '#eff6ff' : 'transparent',
              color: m.historialTab === 'movimientos' ? '#1d4ed8' : '#6b7280',
              fontWeight: m.historialTab === 'movimientos' ? 700 : 500,
              cursor: 'pointer',
              fontSize: '0.95rem',
              transition: 'all 0.2s',
              borderRadius: '8px 8px 0 0',
            }}
          >
            Ingresos / Egresos
          </button>
          <button
            type="button"
            onClick={() => { m.setHistorialTab('bajas'); m.loadBajas() }}
            style={{
              padding: '10px 20px',
              border: 'none',
              borderBottom: m.historialTab === 'bajas' ? '3px solid #dc2626' : '3px solid transparent',
              background: m.historialTab === 'bajas' ? '#fef2f2' : 'transparent',
              color: m.historialTab === 'bajas' ? '#dc2626' : '#6b7280',
              fontWeight: m.historialTab === 'bajas' ? 700 : 500,
              cursor: 'pointer',
              fontSize: '0.95rem',
              transition: 'all 0.2s',
              borderRadius: '8px 8px 0 0',
            }}
          >
            Bajas
          </button>
        </div>

        {m.historialTab === 'movimientos' && (
          <MovimientosTimelineTab
            {...m}
            groupedMovimientos={groupedMovimientos}
            selectedGroupIds={activeSelectedIds}
            onToggleGroup={handleToggleGroup}
            onSelectAllGroups={handleSelectAllGroups}
            onClearSelectedGroups={handleClearSelectedGroups}
          />
        )}
        {m.historialTab === 'bajas' && <BajasHistorialTab {...m} />}
      </div>

      <FotoBajaModal fotoModalUrl={m.fotoModalUrl} setFotoModalUrl={m.setFotoModalUrl} />
      <MovimientoDetalleModal
        detalleModalOpen={m.detalleModalOpen}
        setDetalleModalOpen={m.setDetalleModalOpen}
        detalleData={m.detalleData}
        detalleImagenes={m.detalleImagenes}
        setFotoModalUrl={m.setFotoModalUrl}
        instituciones={m.instituciones}
        productos={m.productos}
        user={m.user}
        handleDeleteMovimiento={m.handleDeleteMovimiento}
        canEdit={m.canCreate}
        onEdit={(mov) => m.setEditMovimiento(mov)}
      />

      {m.canCreate && (
        <EditarMovimientoModal
          movimiento={m.editMovimiento}
          onClose={() => m.setEditMovimiento(null)}
          onSaved={m.handleEditSaved}
          token={m.token}
          productos={m.productos}
          proveedores={m.proveedores}
          instituciones={m.instituciones}
        />
      )}

      {/* Floating Selector Modals */}
      <InstitutionSelectorModal
        isOpen={m.egresoInstModalOpen}
        onClose={() => m.setEgresoInstModalOpen(false)}
        instituciones={m.instituciones}
        onSelect={(inst) => {
          m.setEgresoInst(inst.nombre)
          m.setEgresoNivel(inst.nivel_educativo || '')
        }}
        selectedId={m.instituciones.find(i => i.nombre.toLowerCase() === m.egresoInst.trim().toLowerCase())?.id}
      />

      <ProductSelectorModal
        isOpen={m.egresoProdModalOpen}
        onClose={() => m.setEgresoProdModalOpen(false)}
        productos={m.productosParaEgreso}
        onSelect={(prod) => {
          m.setEgresoItem(prev => ({ ...prev, productoNombre: prod.nombre }))
        }}
        selectedId={m.productos.find(p => p.nombre.toLowerCase() === m.egresoItem.productoNombre.trim().toLowerCase())?.id}
        title={m.usaFlujoCivico ? 'Seleccionar Producto (Centro Cívico)' : 'Seleccionar Producto del Catálogo'}
        getStock={(p) => m.getStockDisponibleProducto(p, m.egresoDeposito)}
        stockLabel={m.usaFlujoCivico ? 'Stock Centro Cívico' : 'Stock Depósito'}
      />

      <ProductSelectorModal
        isOpen={m.ingresoProdModalOpen}
        onClose={() => m.setIngresoProdModalOpen(false)}
        productos={m.productos}
        onSelect={(prod) => {
          m.setIngresoItem(prev => ({ ...prev, productoId: String(prod.id) }))
        }}
        selectedId={m.ingresoItem.productoId}
      />

      <InstitutionSelectorModal
        isOpen={m.devolucionInstModalOpen}
        onClose={() => m.setDevolucionInstModalOpen(false)}
        instituciones={m.instituciones}
        onSelect={(inst) => {
          m.setDevolucionInst(inst.nombre)
        }}
        selectedId={m.instituciones.find(i => i.nombre.toLowerCase() === m.devolucionInst.trim().toLowerCase())?.id}
      />

      <ProductSelectorModal
        isOpen={m.devolucionProdModalOpen}
        onClose={() => m.setDevolucionProdModalOpen(false)}
        productos={m.productos}
        onSelect={(prod) => {
          m.setDevolucionItem(prev => ({ ...prev, productoNombre: prod.nombre }))
        }}
        selectedId={m.productos.find(p => p.nombre.toLowerCase() === m.devolucionItem.productoNombre.trim().toLowerCase())?.id}
      />
    </div>
  )
}
