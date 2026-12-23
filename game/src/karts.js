// karts.js — the eight racers and how a kart is drawn from behind:
// chunky wheels, a coloured shell, helmeted driver, exhaust flames,
// drift smoke, a bubble shield and a name plate for rivals.
export const RACERS = [
  { name: 'YOU',   body: '#ffb703', trim: '#7f4f00', helmet: '#fff3d6', skill: 1.0 },
  { name: 'MIO',   body: '#ef476f', trim: '#8d1b3d', helmet: '#ffe5ec', skill: 0.985 },
  { name: 'KENJI', body: '#118ab2', trim: '#073b4c', helmet: '#caf0f8', skill: 0.972 },
  { name: 'PIP',   body: '#06d6a0', trim: '#045c44', helmet: '#d8f3dc', skill: 0.958 },
  { name: 'SORA',  body: '#9b5de5', trim: '#4a1d7a', helmet: '#e0c3fc', skill: 0.946 },
  { name: 'BRAM',  body: '#f15bb5', trim: '#7a1f57', helmet: '#ffd6ff', skill: 0.934 },
  { name: 'YUKI',  body: '#e9edf2', trim: '#5a6b7d', helmet: '#ffffff', skill: 0.922 },
  { name: 'OTTO',  body: '#fb8500', trim: '#7a3c00', helmet: '#ffe8d6', skill: 0.908 },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Draw one kart centred on (x, y) where y is the ground contact line and
// w is the kart's on-screen width. opts: steer -1..1, boost, spin (radians),
// shield, flame (0..1), name (plate above), alpha.
export function drawKart(ctx, x, y, w, racer, opts = {}) {
  const h = w * 0.78;
  const lean = (opts.steer || 0) * w * 0.045;
  ctx.save();
  ctx.globalAlpha = opts.alpha ?? 1;
  ctx.translate(x, y);
  if (opts.spin) ctx.rotate(Math.sin(opts.spin) * 0.5);
  // shadow
  ctx.fillStyle = 'rgba(4,8,24,0.42)';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.02, w * 0.52, h * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(lean, 0);
  // exhaust flames
  if (opts.flame > 0.05) {
    for (const s of [-1, 1]) {
      const fl = w * (0.16 + opts.flame * 0.30) * (0.85 + 0.3 * Math.sin(opts.time * 40 + s));
      const g = ctx.createLinearGradient(0, -h * 0.16, 0, -h * 0.16 + fl);
      g.addColorStop(0, '#fff6c9'); g.addColorStop(0.45, '#ffb703'); g.addColorStop(1, 'rgba(251,85,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(s * w * 0.20 - w * 0.055, -h * 0.16);
      ctx.lineTo(s * w * 0.20 + w * 0.055, -h * 0.16);
      ctx.lineTo(s * w * 0.20, -h * 0.16 + fl);
      ctx.closePath(); ctx.fill();
    }
  }
  // rear wheels
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#14161f';
    roundRect(ctx, s * w * 0.50 - w * 0.11, -h * 0.34, w * 0.22, h * 0.34, w * 0.07); ctx.fill();
    ctx.fillStyle = '#2c3040';
    roundRect(ctx, s * w * 0.50 - w * 0.11, -h * 0.34, w * 0.22, h * 0.10, w * 0.05); ctx.fill();
    ctx.fillStyle = racer.trim;
    ctx.beginPath(); ctx.arc(s * w * 0.50, -h * 0.16, w * 0.055, 0, Math.PI * 2); ctx.fill();
    // front wheels peeking out
    ctx.fillStyle = '#1b1e29';
    roundRect(ctx, s * w * 0.40 - w * 0.07, -h * 0.52, w * 0.14, h * 0.22, w * 0.05); ctx.fill();
  }
  // body shell
  const bodyGrad = ctx.createLinearGradient(0, -h * 0.72, 0, -h * 0.08);
  bodyGrad.addColorStop(0, racer.body); bodyGrad.addColorStop(1, racer.trim);
  ctx.fillStyle = bodyGrad;
  roundRect(ctx, -w * 0.46, -h * 0.68, w * 0.92, h * 0.58, w * 0.16); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  roundRect(ctx, -w * 0.46, -h * 0.68, w * 0.92, h * 0.13, w * 0.10); ctx.fill();
  // rear wing
  ctx.fillStyle = racer.trim;
  roundRect(ctx, -w * 0.40, -h * 0.86, w * 0.80, h * 0.11, w * 0.04); ctx.fill();
  ctx.fillRect(-w * 0.06, -h * 0.78, w * 0.12, h * 0.20);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `700 ${Math.max(6, w * 0.10)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (w > 46) ctx.fillText(racer.name === 'YOU' ? '★' : racer.name[0], 0, -h * 0.80);
  // seat + driver torso
  ctx.fillStyle = '#23263a';
  roundRect(ctx, -w * 0.22, -h * 0.80, w * 0.44, h * 0.30, w * 0.12); ctx.fill();
  ctx.fillStyle = racer.body;
  roundRect(ctx, -w * 0.17, -h * 0.84, w * 0.34, h * 0.28, w * 0.12); ctx.fill();
  // arms to the wheel
  ctx.strokeStyle = racer.trim; ctx.lineWidth = Math.max(2, w * 0.07); ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * w * 0.14, -h * 0.72);
    ctx.lineTo(s * w * 0.27, -h * 0.54);
    ctx.stroke();
  }
  // helmet with visor stripe and a little lantern crest
  ctx.fillStyle = racer.helmet;
  ctx.beginPath(); ctx.arc(0, -h * 0.92, w * 0.145, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = racer.body;
  ctx.beginPath(); ctx.arc(0, -h * 0.92, w * 0.145, Math.PI * 1.08, Math.PI * 1.92); ctx.fill();
  ctx.fillStyle = 'rgba(20,26,48,0.85)';
  roundRect(ctx, -w * 0.115, -h * 0.975, w * 0.23, h * 0.065, w * 0.04); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(0, -h * 1.09, Math.max(2, w * 0.04), 0, Math.PI * 2); ctx.fill();
  // brake lights
  if (opts.braking) {
    ctx.fillStyle = '#ff2e4d';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * w * 0.30, -h * 0.30, w * 0.045, 0, Math.PI * 2); ctx.fill(); }
  }
  // bubble shield
  if (opts.shield) {
    const g = ctx.createRadialGradient(-w * 0.2, -h * 0.85, w * 0.1, 0, -h * 0.55, w * 0.78);
    g.addColorStop(0, 'rgba(160,235,255,0.10)');
    g.addColorStop(0.8, 'rgba(90,200,255,0.16)');
    g.addColorStop(1, 'rgba(140,225,255,0.55)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, -h * 0.52, w * 0.74, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(190,240,255,0.8)'; ctx.lineWidth = Math.max(1.5, w * 0.02); ctx.stroke();
  }
  ctx.restore();
  if (opts.name && w > 30) {
    ctx.save();
    ctx.font = `700 ${Math.min(15, Math.max(9, w * 0.16))}px system-ui, sans-serif`;
    const tw = ctx.measureText(opts.name).width + 14;
    ctx.fillStyle = 'rgba(8,12,32,0.72)';
    roundRect(ctx, x - tw / 2, y - h * 1.42, tw, 18, 9); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(opts.name, x, y - h * 1.42 + 10);
    ctx.restore();
  }
}

export function drawSmoke(ctx, x, y, r, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#cfd6e4';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
