import { Component } from 'react'

export default class DashboardErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, errorMessage: '' }
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Error inesperado al renderizar este módulo.',
    }
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' })
    }
  }

  componentDidCatch(error) {
    console.error('Error en módulo del panel:', error)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '40px 24px', textAlign: 'center' }}>
          <h3 style={{ marginTop: 0, color: '#b91c1c' }}>No se pudo mostrar esta sección</h3>
          <p style={{ color: '#475569', marginBottom: 20 }}>
            {this.state.errorMessage}
          </p>
          <button
            type="button"
            className="primary"
            style={{ width: 'auto', margin: '0 auto' }}
            onClick={() => {
              this.setState({ hasError: false, errorMessage: '' })
              this.props.onReset?.()
            }}
          >
            Volver al inicio
          </button>
        </div>
      )
    }

    return this.props.children
  }
}
