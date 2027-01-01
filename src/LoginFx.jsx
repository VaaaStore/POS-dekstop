import { useEffect, useRef } from 'react';

// Cahaya lembut dan titik-titik yang mengikuti kursor / sentuhan.
export default function LoginFx() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current, ctx = canvas.getContext('2d'), box = canvas.parentElement;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dots = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), depth: .2 + Math.random() * .8 }));
    let w = 0, h = 0, frame, tx = .5, ty = .5, x = .5, y = .5, t = 0;
    const size = () => { w = canvas.width = box.clientWidth; h = canvas.height = box.clientHeight; };
    const move = (e) => { const r = box.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width; ty = (e.clientY - r.top) / r.height; };
    const draw = () => {
      x += (tx - x) * .06; y += (ty - y) * .06; t += .004;
      ctx.clearRect(0, 0, w, h);
      const glow = ctx.createRadialGradient(x * w, y * h, 0, x * w, y * h, 320);
      glow.addColorStop(0, 'rgba(67,217,163,.28)'); glow.addColorStop(.5, 'rgba(255,216,77,.08)'); glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
      dots.forEach((d, i) => {
        const px = d.x * w + (x - .5) * 90 * d.depth + Math.sin(t * 2 + i) * 8, py = d.y * h + (y - .5) * 90 * d.depth + Math.cos(t * 2 + i) * 8;
        ctx.beginPath(); ctx.arc(px, py, 1 + d.depth * 2, 0, 7); ctx.fillStyle = `rgba(167,243,208,${.15 + d.depth * .4})`; ctx.fill();
      });
      if (!still) frame = requestAnimationFrame(draw);
    };
    size(); draw();
    window.addEventListener('resize', size); window.addEventListener('pointermove', move);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', size); window.removeEventListener('pointermove', move); };
  }, []);
  return <canvas ref={ref} className="login-fx" aria-hidden="true" />;
}
