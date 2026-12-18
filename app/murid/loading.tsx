export default function StudentLoading() {
  return (
    <main className="shell stack" aria-busy="true" aria-label="Memuat halaman murid">
      <div style={{ height: 150, borderRadius: 20, background: "linear-gradient(90deg,#edf4fa,#f7fbff,#edf4fa)" }} />
      <div style={{ height: 220, borderRadius: 18, border: "1px solid var(--line)", background: "white" }} />
    </main>
  );
}
