// items.js — the five pickups. What you draw depends on where you run:
// leaders get defence, the back of the pack gets comebacks.
export const ITEMS = {
  pepper:  { label: 'Ember Pepper',   blurb: 'A fiery boost, right now.',        color: '#ef476f' },
  shield:  { label: 'Bubble Shield',  blurb: 'One hit bounces off.',             color: '#4cc9f0' },
  ink:     { label: 'Ink Slick',      blurb: 'Drop it behind you. Sorry, Otto.',  color: '#3a0ca3' },
  seeker:  { label: 'Seeker Lantern', blurb: 'Homes in on the kart ahead.',       color: '#ffd166' },
  triple:  { label: 'Triple Pepper',  blurb: 'Three boosts, chained.',            color: '#fb8500' },
};

// Weighted draw by race position (1 = leading … 8 = last).
export function drawItem(position, rng = Math.random) {
  const table = position <= 2
    ? [['ink', 4], ['shield', 4], ['pepper', 2]]
    : position <= 5
      ? [['pepper', 4], ['seeker', 3], ['shield', 2], ['ink', 2], ['triple', 1]]
      : [['triple', 4], ['seeker', 3], ['pepper', 3], ['shield', 1]];
  const total = table.reduce((s, [, w]) => s + w, 0);
  let roll = rng() * total;
  for (const [id, w] of table) { if ((roll -= w) <= 0) return id; }
  return 'pepper';
}

export function drawItemIcon(ctx, id, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const s = size;
  if (id === 'pepper' || id === 'triple') {
    const peppers = id === 'triple' ? [-0.34, 0, 0.34] : [0];
    for (const off of peppers) {
      ctx.save(); ctx.translate(off * s, 0); ctx.rotate(0.5);
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.42);
      ctx.quadraticCurveTo(s * 0.34, -s * 0.1, s * 0.10, s * 0.42);
      ctx.quadraticCurveTo(-s * 0.05, s * 0.5, -s * 0.12, s * 0.34);
      ctx.quadraticCurveTo(-s * 0.30, -s * 0.05, 0, -s * 0.42);
      ctx.fill();
      ctx.fillStyle = '#2a9d4a';
      ctx.beginPath(); ctx.ellipse(0, -s * 0.44, s * 0.16, s * 0.09, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  } else if (id === 'shield') {
    const g = ctx.createRadialGradient(-s * 0.15, -s * 0.2, s * 0.08, 0, 0, s * 0.52);
    g.addColorStop(0, 'rgba(200,245,255,0.25)'); g.addColorStop(1, 'rgba(76,201,240,0.75)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#caf0f8'; ctx.lineWidth = Math.max(2, s * 0.05); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(-s * 0.18, -s * 0.22, s * 0.10, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'ink') {
    ctx.fillStyle = '#2b2d5c';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.16, s * 0.5, s * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-s * 0.3, -s * 0.05, s * 0.18, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * 0.28, -s * 0.12, s * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8ecae6';
    ctx.beginPath(); ctx.ellipse(-s * 0.12, s * 0.08, s * 0.16, s * 0.07, -0.4, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'seeker') {
    // a glowing paper lantern with a determined face
    const g = ctx.createRadialGradient(0, 0, s * 0.05, 0, 0, s * 0.62);
    g.addColorStop(0, 'rgba(255,214,120,0.95)'); g.addColorStop(1, 'rgba(255,140,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.34, s * 0.44, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e07a1f'; ctx.lineWidth = Math.max(1.5, s * 0.04);
    for (const t of [-0.55, 0, 0.55]) {
      ctx.beginPath(); ctx.ellipse(0, 0, Math.abs(t) * s * 0.34 + 2, s * 0.44, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#7a3c00';
    ctx.fillRect(-s * 0.14, -s * 0.52, s * 0.28, s * 0.09);
    ctx.fillRect(-s * 0.14, s * 0.43, s * 0.28, s * 0.09);
    ctx.fillStyle = '#432818';
    ctx.beginPath(); ctx.arc(-s * 0.12, -s * 0.06, s * 0.05, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * 0.12, -s * 0.06, s * 0.05, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// The floating crate you drive through, drawn in the world.
export function drawItemCrate(ctx, x, y, size, time, seed) {
  const bob = Math.sin(time * 3 + seed) * size * 0.06;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(Math.sin(time * 1.6 + seed) * 0.10);
  const g = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
  g.addColorStop(0, '#ffe29a'); g.addColorStop(0.5, '#ffb703'); g.addColorStop(1, '#fb8500');
  ctx.fillStyle = g;
  const r = size * 0.18;
  ctx.beginPath();
  ctx.moveTo(-size / 2 + r, -size / 2);
  ctx.arcTo(size / 2, -size / 2, size / 2, size / 2, r);
  ctx.arcTo(size / 2, size / 2, -size / 2, size / 2, r);
  ctx.arcTo(-size / 2, size / 2, -size / 2, -size / 2, r);
  ctx.arcTo(-size / 2, -size / 2, size / 2, -size / 2, r);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(1.5, size * 0.045); ctx.stroke();
  ctx.fillStyle = '#7f4f00';
  ctx.font = `900 ${size * 0.62}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, size * 0.03);
  ctx.restore();
}
