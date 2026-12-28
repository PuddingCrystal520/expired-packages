const W = 1080, H = 1350, SHOWN = 5;
const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';

/** Draws the result as a 1080x1350 picture and resolves to a PNG blob. */
export async function drawReceipt({ t, hits, checked, link }) {
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const c = canvas.getContext('2d');
  const all = [t.receipt, t.total, t.stampBad, t.stampOk, t.none, t.checked(checked), t.days(1234567890), t.more(9)].join('');
  await Promise.allSettled([500, 700, 900].map(w => document.fonts.load(`${w} 40px "Noto Sans TC"`, all)));

  const text = (s, x, y, size, weight, { align = 'left', max = Infinity, color = '#141412' } = {}) => {
    c.textAlign = align; c.fillStyle = color;
    do c.font = `${weight} ${size}px ${FONT}`; while (c.measureText(s).width > max && --size > 20);
    c.fillText(s, x, y);
  };
  const rule = y => { c.setLineDash([18, 12]); c.lineWidth = 5; c.strokeStyle = '#141412'; c.beginPath(); c.moveTo(150, y); c.lineTo(930, y); c.stroke(); c.setLineDash([]); };

  c.fillStyle = '#ffd91a'; c.fillRect(0, 0, W, H);
  const paper = dy => {
    c.beginPath(); c.moveTo(90, 70 + dy); c.lineTo(990, 70 + dy); c.lineTo(990, 1200 + dy);
    for (let i = 0; i < 20; i++) c.lineTo(990 - 45 * (i + 1), (i % 2 ? 1200 : 1228) + dy);
    c.closePath(); c.fill();
  };
  c.fillStyle = '#d9b400'; paper(18);
  c.fillStyle = '#fff'; paper(0);

  text(t.receipt, W / 2, 168, 60, 900, { align: 'center', max: 780 });
  text(t.checked(checked), W / 2, 226, 34, 500, { align: 'center' });
  rule(272);
  if (hits.length) {
    hits.slice(0, SHOWN).forEach((p, i) => {
      text(t.days(p.t), 930, 350 + i * 84, 42, 500, { align: 'right' });
      text(p.n, 150, 350 + i * 84, 46, 700, { max: 500 });
    });
    if (hits.length > SHOWN) text(t.more(hits.length - SHOWN), 150, 350 + SHOWN * 84, 36, 500);
  } else {
    text(t.none, W / 2, 540, 56, 700, { align: 'center', max: 780 });
  }
  rule(822);
  text(t.total, 150, 945, 46, 700, { max: 480 });
  text(String(hits.length), 930, 975, 150, 900, { align: 'right' });

  const label = hits.length ? t.stampBad : t.stampOk, color = hits.length ? '#c8102e' : '#14532d';
  c.save(); c.translate(W / 2, 1090); c.rotate(-0.08);
  c.font = `900 72px ${FONT}`;
  const w = c.measureText(label).width + 80;
  c.strokeStyle = color; c.lineWidth = 11; c.beginPath(); c.roundRect(-w / 2, -62, w, 124, 14); c.stroke();
  text(label, 0, 26, 72, 900, { align: 'center', color });
  c.restore();
  text(link, W / 2, 1302, 34, 700, { align: 'center', max: 960 });

  return new Promise((ok, fail) => canvas.toBlob(b => (b ? ok(b) : fail(new Error('No image'))), 'image/png'));
}
