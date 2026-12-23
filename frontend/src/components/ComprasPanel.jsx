import PrintButton from './PrintButton'
import { useAuth } from '../context/AuthContext'
import { useComprasPanel } from '../hooks/useComprasPanel'
import ComprasLicitacionSection from './compras/ComprasLicitacionSection'
import ComprasListadoFinalSection from './compras/ComprasListadoFinalSection'
import ComprasRefuerzosSection from './compras/ComprasRefuerzosSection'
import ComprasAdjudicacionSection from './compras/ComprasAdjudicacionSection'
import ComprasModals from './compras/ComprasModals'

export default function ComprasPanel({ section = 'pedidos', onNavigate }) {
  const { user } = useAuth()
  const isMaster = user?.role === 'master'
  const {
    printRef,
    header,
    msg,
    loading,
    saving,
    estadoDirectores,
    planillas,
    consolidado,
    filteredConsolidado,
    consolidadoSearch,
    setConsolidadoSearch,
    licitacionesAnualesActivas,
    listadoPendienteAnual,
    licitacionesRefuerzoActivas,
    listadoPendienteRefuerzo,
    licitacionesActivas,
    selectedLicitacionId,
    setSelectedLicitacionId,
    selectedLicitacion,
    adjudicacion,
    proveedores,
    formByProduct,
    licitacionesHistoricas,
    historialExpandido,
    editQty,
    showConfirmPublicar,
    setShowConfirmPublicar,
    motivoLicitacion,
    setMotivoLicitacion,
    devolucionModal,
    setDevolucionModal,
    detalle,
    setDetalle,
    detalleSearch,
    setDetalleSearch,
    filteredDetalleItems,
    handleVerDetalle,
    handleConfirmDevolucionModal,
    handleExportCSV,
    handleFormChange,
    handleEditQty,
    toggleHistorialDetalle,
    handlePublicar,
    handleReabrir,
    handleEnviarADeposito,
    handleGuardarAdjudicacion,
  } = useComprasPanel({ section, onNavigate })

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ margin: 0 }}>{header.title}</h2>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: '0.92rem' }}>{header.subtitle}</p>
        </div>
        <PrintButton targetRef={printRef} title={header.title} />
      </div>

      {msg.text && (
        <div className={`msg show ${msg.type === 'success' ? 'msg-success' : 'msg-error'}`}>{msg.text}</div>
      )}

      <div ref={printRef} style={{ marginTop: 18 }}>
        {section === 'licitacion' && (
          <ComprasLicitacionSection
            estadoDirectores={estadoDirectores}
            setDevolucionModal={setDevolucionModal}
            planillas={planillas}
            handleVerDetalle={handleVerDetalle}
            consolidadoSearch={consolidadoSearch}
            setConsolidadoSearch={setConsolidadoSearch}
            handleExportCSV={handleExportCSV}
            consolidado={consolidado}
            loading={loading}
            filteredConsolidado={filteredConsolidado}
            isMaster={isMaster}
          />
        )}

        {section === 'listado-final' && (
          <ComprasListadoFinalSection
            listadoPendienteAnual={listadoPendienteAnual}
            setShowConfirmPublicar={setShowConfirmPublicar}
            licitacionesAnualesActivas={licitacionesAnualesActivas}
            loading={loading}
            editQty={editQty}
            handleEditQty={handleEditQty}
            isMaster={isMaster}
          />
        )}

        {section === 'refuerzos' && (
          <ComprasRefuerzosSection
            listadoPendienteRefuerzo={listadoPendienteRefuerzo}
            setShowConfirmPublicar={setShowConfirmPublicar}
            licitacionesRefuerzoActivas={licitacionesRefuerzoActivas}
            loading={loading}
            editQty={editQty}
            handleEditQty={handleEditQty}
            isMaster={isMaster}
          />
        )}

        {section === 'adjudicacion' && (
          <ComprasAdjudicacionSection
            selectedLicitacion={selectedLicitacion}
            saving={saving}
            handleEnviarADeposito={handleEnviarADeposito}
            handleReabrir={handleReabrir}
            licitacionesActivas={licitacionesActivas}
            selectedLicitacionId={selectedLicitacionId}
            setSelectedLicitacionId={setSelectedLicitacionId}
            loading={loading}
            adjudicacion={adjudicacion}
            formByProduct={formByProduct}
            handleFormChange={handleFormChange}
            proveedores={proveedores}
            handleGuardarAdjudicacion={handleGuardarAdjudicacion}
            licitacionesHistoricas={licitacionesHistoricas}
            historialExpandido={historialExpandido}
            toggleHistorialDetalle={toggleHistorialDetalle}
            isMaster={isMaster}
          />
        )}
      </div>

      <ComprasModals
        section={section}
        showConfirmPublicar={showConfirmPublicar}
        setShowConfirmPublicar={setShowConfirmPublicar}
        motivoLicitacion={motivoLicitacion}
        setMotivoLicitacion={setMotivoLicitacion}
        saving={saving}
        handlePublicar={handlePublicar}
        devolucionModal={devolucionModal}
        setDevolucionModal={setDevolucionModal}
        handleConfirmDevolucionModal={handleConfirmDevolucionModal}
        detalle={detalle}
        setDetalle={setDetalle}
        detalleSearch={detalleSearch}
        setDetalleSearch={setDetalleSearch}
        filteredDetalleItems={filteredDetalleItems}
      />
    </div>
  )
}
