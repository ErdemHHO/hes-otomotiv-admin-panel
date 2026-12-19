import React from "react";

export default class ErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Panel hatası:", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="notice notice-danger" role="alert">
        <strong>Bu sayfa yüklenirken bir sorun oluştu.</strong>
        <p className="mb-2">Sayfayı yenileyin. Sorun sürerse yöneticiye bildirin.</p>
        <button className="btn btn-sm btn-outline-secondary" onClick={() => window.location.reload()}>
          Sayfayı yenile
        </button>
      </div>
    );
  }
}
