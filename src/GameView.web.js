// Web: game dimuat di iframe dari HTML yang sudah digabung (src/game-html.js).
// Dokumen srcdoc memakai origin halaman induk, jadi localStorage (simpanan karier)
// tetap tersimpan di browser seperti versi web sebelumnya.
import html from './game-html';

export default function GameView() {
  return (
    <iframe
      title="Tangga Juara"
      srcDoc={html}
      allow="autoplay; fullscreen"
      style={{ flex: 1, width: '100%', height: '100%', border: 0, display: 'block', background: '#070B14' }}
    />
  );
}
