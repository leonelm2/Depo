import { useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import PrintButton from './PrintButton'
import ActionIcon from './ui/ActionIcon'
import FilterSortButton from './FilterSortButton'
import { useProductos } from './productos/useProductos'
import ProductosTable from './productos/ProductosTable'
import {
  CreateProductoModal,
  EditProductoModal,
  DeleteProductoModal,
  DetailProductoModal,
  ImportProductoModal,
  ExportProductoModal
} from './productos/ProductoModals'

export default function Productos() {
  const { token, user, hasPermission } = useAuth()
  const printRef = useRef(null)
  const canDeleteProductos = user?.role !== 'master' && (hasPermission('productos.delete') || user?.role === 'admin')
  const showFechaFilter = ['jefe_deposito', 'operador', 'operador_civico'].includes(
    String(user?.role || '').toLowerCase()
  )

  const {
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
  } = useProductos({ token, user })

  const productoFilterCount = [
    searchText.trim(),
    filterCategoria,
    filterEstado,
    ...(showFechaFilter ? [filterFechaDesde, filterFechaHasta] : []),
  ].filter(Boolean).length

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
        <h2 style={{ margin: 0, width: 'auto', paddingBottom: 0, borderBottom: 'none' }}>Gestión de Productos</h2>
        <div className="productos-header-actions" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end', marginLeft: 'auto' }}>
          {hasPermission('productos.create') && (
            <>
              <button
                type="button"
                style={{ width: 'auto', margin: 0, padding: '10px 18px', display: 'inline-flex', alignItems: 'center', gap: 8 }}
                onClick={() => setFormOpen(true)}
              >
                <ActionIcon name="agregar" size={16} />
                Crear producto
              </button>
              <button
                type="button"
                className="secondary"
                style={{ width: 'auto', margin: 0, padding: '10px 18px', background: '#f8fafc', color: '#0f172a', display: 'inline-flex', alignItems: 'center', gap: 8 }}
                onClick={() => setImportModalOpen(true)}
              >
                <ActionIcon name="excel" size={16} />
                Importar Excel
              </button>
            </>
          )}
          <button
            type="button"
            className="secondary"
            style={{ width: 'auto', margin: 0, padding: '10px 18px', background: '#f8fafc', color: '#0f172a', display: 'inline-flex', alignItems: 'center', gap: 8 }}
            onClick={() => setExportModalOpen(true)}
          >
            <ActionIcon name="excel" size={16} />
            Exportar a Excel
          </button>
          <FilterSortButton
            searchValue={searchText}
            searchPlaceholder="Buscar por nombre, SKU, marca, deposito o categoria..."
            onSearchChange={setSearchText}
            filters={[
              {
                key: 'categoria',
                label: 'Categoria',
                value: filterCategoria,
                onChange: setFilterCategoria,
                emptyLabel: 'Todas',
                options: categorias.map((cat) => ({ value: String(cat.nombre), label: cat.nombre })),
              },
              {
                key: 'estado',
                label: 'Estado',
                value: filterEstado,
                onChange: setFilterEstado,
                emptyLabel: 'Todos',
                options: [
                  { value: 'ok', label: 'OK' },
                  { value: 'stock_bajo', label: 'Stock bajo' },
                  { value: 'vence_proximo', label: 'Proximo a vencer' },
                ],
              },
              ...(showFechaFilter
                ? [
                    {
                      key: 'fecha_desde',
                      label: 'Fecha desde',
                      type: 'date',
                      value: filterFechaDesde,
                      max: filterFechaHasta || undefined,
                      onChange: setFilterFechaDesde,
                    },
                    {
                      key: 'fecha_hasta',
                      label: 'Fecha hasta',
                      type: 'date',
                      value: filterFechaHasta,
                      min: filterFechaDesde || undefined,
                      onChange: setFilterFechaHasta,
                    },
                  ]
                : []),
            ]}
            sortValue={sortBy}
            sortOptions={[
              { value: 'nombre_asc', label: 'Nombre (A-Z)' },
              { value: 'categoria_asc', label: 'Categoria' },
              { value: 'deposito_asc', label: 'Deposito' },
              { value: 'stock_desc', label: 'Stock mayor' },
              { value: 'stock_asc', label: 'Stock menor' },
              ...(showFechaFilter
                ? [
                    { value: 'fecha_desc', label: 'Fecha (más reciente)' },
                    { value: 'fecha_asc', label: 'Fecha (más antigua)' },
                  ]
                : []),
            ]}
            onSortChange={setSortBy}
            onClear={() => {
              setSearchText('')
              setFilterCategoria('')
              setFilterEstado('')
              setFilterFechaDesde('')
              setFilterFechaHasta('')
              setSortBy('nombre_asc')
            }}
            activeCount={productoFilterCount}
          />
          <PrintButton targetRef={printRef} title="Inventario de Productos" />
        </div>
      </div>

      {msg.text && (
        <div className={`msg show ${msg.type === 'success' ? 'msg-success' : 'msg-error'}`}>{msg.text}</div>
      )}

      <ProductosTable
        productosVista={productosVista}
        vencimientosProximos={vencimientosProximos}
        isOperadorCivico={isOperadorCivico}
        getProductoStock={getProductoStock}
        loadDetail={loadDetail}
        hasEditPermission={hasPermission('productos.edit')}
        handleEdit={handleEdit}
        canDeleteProductos={canDeleteProductos}
        handleDelete={handleDelete}
        printRef={printRef}
      />

      <CreateProductoModal
        isOpen={formOpen && hasPermission('productos.create')}
        onClose={() => setFormOpen(false)}
        onSubmit={handleCreate}
        form={form}
        setForm={setForm}
        categorias={categorias}
      />

      <EditProductoModal
        isOpen={!!editModal && hasPermission('productos.edit')}
        onClose={() => setEditModal(null)}
        onSubmit={handleEditSave}
        editModal={editModal}
        setEditModal={setEditModal}
        categorias={categorias}
        user={user}
      />

      <DeleteProductoModal
        isOpen={!!deleteModal && canDeleteProductos}
        onClose={() => setDeleteModal(null)}
        deleteModal={deleteModal}
        confirmDelete={confirmDelete}
      />

      <DetailProductoModal
        detailModal={detailModal}
        onClose={() => setDetailModal(null)}
        isOperadorCivico={isOperadorCivico}
      />

      <ImportProductoModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        importLoading={importLoading}
        fileInputRef={fileInputRef}
        handleImportExcel={handleImportExcel}
      />

      <ExportProductoModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        handleExportExcel={handleExportExcel}
      />
    </div>
  )
}
