export function QuestionImage({ item }: { item: { number: number; imageId?: string } }) {
  if (!item.imageId) return null;
  const src = "/api/gambar-soal?id=" + encodeURIComponent(item.imageId);
  return (
    <a href={src} target="_blank" rel="noopener noreferrer" title="Buka gambar ukuran penuh">
      <img src={src} alt={`Gambar soal nomor ${item.number}`}
        style={{ display: "block", maxWidth: "100%", maxHeight: 440, margin: "12px auto", cursor: "zoom-in" }} />
    </a>
  );
}
