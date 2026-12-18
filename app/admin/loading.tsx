export default function AdminLoading() {
  return (
    <main className="shell stack" aria-busy="true" aria-label="Memuat halaman admin">
      <div className="skeleton-head" />
      <div className="skeleton-card" style={{ minHeight: 108 }} />
      <div className="skeleton-grid">
        <div className="skeleton-card" style={{ minHeight: 240 }} />
        <div className="skeleton-card" style={{ minHeight: 240 }} />
      </div>
    </main>
  );
}
