
import { useEffect, useRef } from "react";

const TAU = Math.PI * 2;

export default function NeuralEnergyCore({
  mode = "idle",
}) {
  const canvasRef = useRef(null);
  const modeRef = useRef(mode);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    if (!ctx) return;

    let width = 1;
    let height = 1;
    let radius = 1;
    let frame;

    let rotation = 0;
    let speed = 0.18;
    let scale = 1;
    let stateTime = 0;
    let lastMode = "idle";
    let previous = performance.now();

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    const mobile = window.innerWidth < 700;
    const count = mobile ? 130 : 240;
    const segments = 18;

    // Generate stable three-dimensional neural filaments.
    const filaments = [];

    for (let i = 0; i < count; i++) {
      const y = 1 - (i / (count - 1)) * 2;
      const angle = i * Math.PI * (3 - Math.sqrt(5));
      const horizontal = Math.sqrt(1 - y * y);

      const x = Math.cos(angle) * horizontal;
      const z = Math.sin(angle) * horizontal;

      const phase = Math.random() * TAU;
      const frequency = 2 + Math.random() * 4;
      const bend = 0.06 + Math.random() * 0.09;

      const points = [];

      for (let j = 0; j <= segments; j++) {
        const t = j / segments;

        const wave =
          Math.sin(t * frequency * TAU + phase) *
          bend *
          Math.pow(t, 1.8);

        points.push({
          x: x * t + Math.cos(phase) * wave,
          y: y * t + Math.sin(phase) * wave,
          z: z * t + Math.sin(t * 9 + phase) *
            bend * t * t,
        });
      }

      filaments.push({
        points,
        phase,
        hue: 185 + Math.random() * 65,
        brightness: 0.35 + Math.random() * 0.55,
        pulseSpeed: 0.15 + Math.random() * 0.25,
      });
    }

    function resize() {
      width = Math.max(canvas.clientWidth, 1);
      height = Math.max(canvas.clientHeight, 1);

      const dpr = Math.min(
        window.devicePixelRatio || 1,
        1.5
      );

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      radius = Math.min(width, height) * 0.36;
    }

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    function animate(now) {
      const dt = Math.min(
        (now - previous) / 1000,
        0.05
      );

      previous = now;

      const currentMode = modeRef.current;

      if (currentMode !== lastMode) {
        stateTime = 0;
        lastMode = currentMode;
      }

      stateTime += dt;

      const idleSpeed = 0.18;

      let targetSpeed = idleSpeed;
      let targetScale = 1;
      let energy = 1;

      switch (currentMode) {
        case "listening":
          targetSpeed = idleSpeed * 1.3;
          energy = 1.15;
          break;

        case "thinking": {
          targetSpeed = idleSpeed * 1.6;

          const phase =
            (1 - Math.cos(stateTime * TAU / 5)) / 2;

          const eased =
            phase * phase * (3 - 2 * phase);

          targetScale = 1 - 0.2 * eased;
          energy = 1.25;
          break;
        }

        case "speaking":
          targetSpeed = -idleSpeed * 1.3;
          energy = 1.2;
          break;

        default:
          targetSpeed = idleSpeed;
      }

      if (reducedMotion.matches) {
        targetSpeed = 0;
        targetScale = 1;
        energy = 1;
      }

      speed +=
        (targetSpeed - speed) *
        (1 - Math.exp(-4 * dt));

      scale +=
        (targetScale - scale) *
        (1 - Math.exp(-7 * dt));

      rotation += speed * dt;

      const time = reducedMotion.matches
        ? 0
        : now * 0.001;

      const cx = width / 2;
      const cy = height / 2;
      const r = radius * scale;

      const cos = Math.cos(rotation);
      const sin = Math.sin(rotation);

      ctx.clearRect(0, 0, width, height);

      ctx.globalCompositeOperation = "source-over";

      // Soft atmospheric blue glow.
      const halo = ctx.createRadialGradient(
        cx, cy, r * 0.15,
        cx, cy, r * 1.35
      );

      halo.addColorStop(0, "rgba(0,100,255,0.08)");
      halo.addColorStop(0.65, "rgba(0,55,190,0.06)");
      halo.addColorStop(1, "rgba(0,0,0,0)");

      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, height);

      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Rotate the geometry around its vertical axis.
      function project(p) {
        const rx = p.x * cos + p.z * sin;
        const rz = -p.x * sin + p.z * cos;

        const perspective = 3.5 / (3.5 - rz);

        return {
          x: cx + rx * r * perspective,
          y: cy + p.y * r * perspective,
          z: rz,
        };
      }

      for (const filament of filaments) {
        const tip = project(
          filament.points[segments]
        );

        const depth = (tip.z + 1.2) / 2.4;

        const alpha = Math.min(
          0.9,
          filament.brightness *
            (0.25 + depth * 0.65) *
            energy
        );

        // Curved neural pathways.
        ctx.beginPath();

        for (let j = 0; j <= segments; j++) {
          const p = project(filament.points[j]);

          if (j === 0) {
            ctx.moveTo(p.x, p.y);
          } else {
            ctx.lineTo(p.x, p.y);
          }
        }

        ctx.strokeStyle =
          `hsla(${filament.hue},100%,65%,${alpha})`;

        ctx.lineWidth = 0.55 + depth * 0.65;
        ctx.stroke();

        // Travelling electrical impulses.
        const progress =
          (time * filament.pulseSpeed +
            filament.phase / TAU) % 1;

        const position = progress * segments;
        const index = Math.floor(position);
        const fraction = position - index;

        const a = filament.points[index];
        const b = filament.points[
          Math.min(index + 1, segments)
        ];

        const pulse = project({
          x: a.x + (b.x - a.x) * fraction,
          y: a.y + (b.y - a.y) * fraction,
          z: a.z + (b.z - a.z) * fraction,
        });

        ctx.beginPath();
        ctx.arc(
          pulse.x,
          pulse.y,
          0.7 + depth * 0.7,
          0,
          TAU
        );

        ctx.fillStyle =
          `rgba(145,225,255,${0.4 + depth * 0.5})`;

        ctx.fill();

        // Luminous neural endpoints.
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, 0.8, 0, TAU);

        ctx.fillStyle =
          `rgba(125,175,255,${alpha})`;

        ctx.fill();
      }

      // Bright central energy source.
      const core = ctx.createRadialGradient(
        cx, cy, 0,
        cx, cy, r * 0.23
      );

      core.addColorStop(0, "rgba(255,255,255,1)");
      core.addColorStop(0.06, "rgba(220,255,255,1)");
      core.addColorStop(0.18, "rgba(40,230,255,0.85)");
      core.addColorStop(0.4, "rgba(0,160,255,0.25)");
      core.addColorStop(1, "rgba(0,80,255,0)");

      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.23, 0, TAU);
      ctx.fill();

      ctx.globalCompositeOperation = "source-over";

      frame = requestAnimationFrame(animate);
    }

    frame = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        width: "100%",
        height: "100%",
        display: "block",
        pointerEvents: "none",
      }}
    />
  );
}
