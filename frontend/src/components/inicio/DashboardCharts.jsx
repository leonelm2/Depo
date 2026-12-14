import {
  PieChart, Pie, Cell, Tooltip as RechartsTooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts'

export default function DashboardCharts({ stats }) {
  if (!stats) return null

  const stockNormal = stats.productos.total - stats.productos.stock_bajo - stats.productos.sin_stock

  const productData = [
    { name: 'Stock Normal', value: stockNormal > 0 ? stockNormal : 0 },
    { name: 'Stock Bajo', value: stats.productos.stock_bajo || 0 },
    { name: 'Sin Stock', value: stats.productos.sin_stock || 0 }
  ].filter(d => d.value > 0)

  const COLORS = ['#065f46', '#E03C31', '#b91c1c']

  const movData = [
    { name: 'Ingresos', cantidad: stats.movimientos_mes.ingresos || 0, fill: '#065f46' },
    { name: 'Egresos', cantidad: stats.movimientos_mes.egresos || 0, fill: '#b91c1c' },
    { name: 'Ajustes', cantidad: stats.movimientos_mes.ajustes || 0, fill: '#92400e' },
    { name: 'Devoluciones', cantidad: stats.movimientos_mes.devoluciones || 0, fill: '#1e40af' },
  ]

  return (
    <section className="dashboard-section-card">
      <div className="dashboard-section-head">
        <div>
          <h3>Gráficos Estadísticos</h3>
          <p>Visualización del estado del inventario y movimientos mensuales.</p>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px', marginTop: '16px' }}>
        {/* Gráfico de Estado de Stock */}
        <div className="chart-container">
          <h4>Distribución de Stock</h4>
          <div className="chart-wrapper">
            <ResponsiveContainer width="100%" height={260} minWidth={0} minHeight={250}>
              <PieChart>
                <Pie
                  data={productData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {productData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip formatter={(value) => [value, 'Productos']} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Gráfico de Movimientos del Mes */}
        <div className="chart-container">
          <h4>Movimientos del Mes</h4>
          <div className="chart-wrapper">
            <ResponsiveContainer width="100%" height={260} minWidth={0} minHeight={250}>
              <BarChart data={movData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e0e0e0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--muted)' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--muted)' }} />
                <RechartsTooltip cursor={{ fill: 'rgba(0,0,0,0.05)' }} formatter={(value) => [value, 'Cantidad']} />
                <Bar dataKey="cantidad" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  )
}
