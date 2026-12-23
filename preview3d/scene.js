// Detailed 3D desktop fibre laser engraving a logo onto a steel bottle.
// buildEngraver(THREE, makeCanvas) -> { scene, makeEnv, update, hold, progress, target, onStage }
(function (root) {
  function buildEngraver(THREE, makeCanvas) {
    const scene = new THREE.Scene();
    const PI = Math.PI;

    // ---------- textures
    function brushed(w, h, base, spread) {
      const c = makeCanvas(w, h), x = c.getContext("2d");
      x.fillStyle = base; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        const v = 128 + (Math.random() - 0.5) * spread;
        x.fillStyle = `rgba(${v},${v},${v},0.18)`;
        x.fillRect(0, Math.random() * h, w, Math.random() * 1.6 + 0.3);
      }
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
    }
    const brushRough = brushed(256, 256, "#7a7a7a", 120);
    // height maps that break up the surfaces: fine brush lines, grain, a few scratches and soft blotches
    function surface(lines, grain, scratches, blotch) {
      const n = 512, c = makeCanvas(n, n), x = c.getContext("2d");
      x.fillStyle = "#808080"; x.fillRect(0, 0, n, n);
      for (let i = 0; i < blotch; i++) {
        const cx = Math.random() * n, cy = Math.random() * n, r = 30 + Math.random() * 90, v = 128 + (Math.random() - 0.5) * 40;
        const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, `rgba(${v},${v},${v},0.35)`); g.addColorStop(1, "rgba(128,128,128,0)");
        x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
      for (let i = 0; i < lines; i++) {
        const v = 128 + (Math.random() - 0.5) * 150, y = Math.random() * n, len = n * (0.3 + Math.random() * 0.9);
        x.fillStyle = `rgba(${v},${v},${v},0.5)`; x.fillRect(Math.random() * n - len / 2, y, len, Math.random() < 0.85 ? 1 : 2);
      }
      const img = x.getImageData(0, 0, n, n), d = img.data;
      for (let i = 0; i < d.length; i += 4) { const q = (Math.random() - 0.5) * grain; d[i] += q; d[i + 1] += q; d[i + 2] += q; }
      x.putImageData(img, 0, 0);
      x.lineCap = "round";
      for (let i = 0; i < scratches; i++) {
        const sx = Math.random() * n, sy = Math.random() * n, a = (Math.random() - 0.5) * 1.2, l = 10 + Math.random() * 60;
        x.strokeStyle = `rgba(${Math.random() < 0.5 ? "60,60,60" : "200,200,200"},0.6)`; x.lineWidth = 0.6 + Math.random();
        x.beginPath(); x.moveTo(sx, sy); x.quadraticCurveTo(sx + Math.cos(a) * l * 0.5, sy + Math.sin(a) * l * 0.5 + (Math.random() - 0.5) * 6, sx + Math.cos(a) * l, sy + Math.sin(a) * l); x.stroke();
      }
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
    }
    const bumpBrushed = surface(2600, 26, 40, 10);   // brushed metal
    const bumpPaint = surface(500, 34, 22, 26);      // painted / cast body
    const bumpRough = surface(80, 60, 30, 18);       // plastic and rubber

    // ---------- materials
    const cream = new THREE.MeshPhysicalMaterial({ color: 0xebdfd3, roughness: 0.84, roughnessMap: bumpPaint, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.35, bumpMap: bumpPaint, bumpScale: 0.07 });
    const creamDark = new THREE.MeshStandardMaterial({ color: 0xd9cabd, roughness: 0.6, bumpMap: bumpPaint, bumpScale: 0.07 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xc9cdd1, roughness: 0.3, roughnessMap: bumpBrushed, metalness: 0.9, bumpMap: bumpBrushed, bumpScale: 0.13 });
    const steelDark = new THREE.MeshStandardMaterial({ color: 0x7d8388, roughness: 0.7, roughnessMap: bumpBrushed, metalness: 0.85, bumpMap: bumpBrushed, bumpScale: 0.13 });
    const chrome = new THREE.MeshStandardMaterial({ color: 0xe8ebee, roughness: 0.12, metalness: 1, bumpMap: bumpBrushed, bumpScale: 0.05 });
    const black = new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.84, roughnessMap: bumpRough, metalness: 0.25, bumpMap: bumpRough, bumpScale: 0.09 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.92, bumpMap: bumpRough, bumpScale: 0.12 });
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x0d2b3a, roughness: 0.05, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02 });
    const glow = new THREE.MeshBasicMaterial({ color: 0x35e4ff });
    const red = new THREE.MeshStandardMaterial({ color: 0xd8261d, roughness: 0.35 });
    const yellow = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.45 });

    const shadowy = m => { m.castShadow = true; m.receiveShadow = true; return m; };
    // texture coordinates from the surface itself, so brush lines keep one size and run the same way on every part
    function boxUV(g, k = 1 / 14) {
      const p = g.attributes.position, nm = g.attributes.normal, uv = new Float32Array(p.count * 2);
      const ox = Math.random() * 9, oy = Math.random() * 9;
      for (let i = 0; i < p.count; i++) {
        const ax = Math.abs(nm.getX(i)), ay = Math.abs(nm.getY(i)), az = Math.abs(nm.getZ(i));
        let u, v;
        if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
        uv[i * 2] = u * k + ox; uv[i * 2 + 1] = v * k + oy;
      }
      g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); return g;
    }
    // small, steady unevenness on edges and corners (same point, same push, so no cracks)
    function hash(x, y, z) { const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return h - Math.floor(h); }
    function rough(g, amp) {
      if (amp <= 0) return g;
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.hypot(x, y, z) || 1;
        const q = (hash(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50)) - 0.5) * 2 * amp;
        p.setXYZ(i, x + x / l * q, y + y / l * q, z + z / l * q);
      }
      p.needsUpdate = true; return g;
    }
    function rbox(w, h, d, r, mat, segs = 5) {
      r = Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01);
      const s = new THREE.Shape(), x = -w / 2 + r, y = -h / 2 + r, W = w - 2 * r, H = h - 2 * r;
      s.moveTo(x, y); s.lineTo(x + W, y); s.lineTo(x + W, y + H); s.lineTo(x, y + H); s.lineTo(x, y);
      const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: segs, curveSegments: 8 });
      g.center(); boxUV(g); rough(g, Math.min(0.18, r * 0.09));
      return shadowy(new THREE.Mesh(g, mat));
    }
    // every box gets a bevel; thin printed plates and textured panels keep their flat face
    const box = (w, h, d, mat) => {
      const m = Math.min(w, h, d);
      if (mat.map || m <= 0.15) return shadowy(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat));
      return rbox(w, h, d, Math.min(0.35, m * 0.2), mat, m < 1 ? 2 : 4);
    };
    // cylinders with rounded top and bottom edges
    function bevelCyl(r1, r2, h, seg) {
      const b = Math.max(0.01, Math.min(0.24, h * 0.25, r1 * 0.3, r2 * 0.3)), pts = [], N = 4;
      pts.push(new THREE.Vector2(0, -h / 2));
      for (let i = 0; i <= N; i++) { const a = -PI / 2 + (i / N) * PI / 2; pts.push(new THREE.Vector2(r2 - b + Math.cos(a) * b, -h / 2 + b + Math.sin(a) * b)); }
      for (let i = 0; i <= N; i++) { const a = (i / N) * PI / 2; pts.push(new THREE.Vector2(r1 - b + Math.cos(a) * b, h / 2 - b + Math.sin(a) * b)); }
      pts.push(new THREE.Vector2(0, h / 2));
      return new THREE.LatheGeometry(pts, seg);
    }
    const cyl = (r1, r2, h, mat, seg = 48) => {
      const g = bevelCyl(r1, r2, h, seg); boxUV(g, 1 / 8); rough(g, Math.min(0.05, Math.min(r1, r2, h) * 0.02));
      return shadowy(new THREE.Mesh(g, mat));
    };
    const torus = (r, t, mat) => shadowy(new THREE.Mesh(new THREE.TorusGeometry(r, t, 12, 48), mat));
    function at(m, x, y, z, parent) { m.position.set(x, y, z); (parent || machine).add(m); return m; }
    // knurled ring: thin ridges around a cylinder axis (y)
    function knurl(r, h, n, mat) {
      const g = new THREE.Group();
      g.add(cyl(r, r, h, mat, 48));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * PI * 2, rib = box(0.22, h * 0.86, 0.3, mat);
        rib.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); rib.rotation.y = -a; g.add(rib);
      }
      return g;
    }

    const machine = new THREE.Group(); scene.add(machine);

    // ---------- base
    at(rbox(40, 1.2, 34, 0.5, black), 0, 1.2, 0);                       // dark plinth
    at(rbox(40, 7.4, 34, 2.4, cream), 0, 5.2, 0);                       // body
    at(rbox(38.6, 0.5, 32.6, 0.25, steelDark), 0, 8.95, 0);             // top trim
    [[-17, -14], [17, -14], [-17, 14], [17, 14]].forEach(([x, z]) => at(cyl(1.5, 1.7, 0.8, rubber, 24), x, 0.4, z));
    for (let i = 0; i < 9; i++) at(rbox(0.5, 3.8, 0.55, 0.2, black), 20.02, 5.2, -7 + i * 1.75);   // side vents
    for (let i = 0; i < 9; i++) at(rbox(0.5, 3.8, 0.55, 0.2, black), -20.02, 5.2, -7 + i * 1.75);

    // front control panel
    const panel = at(rbox(20, 5, 0.7, 0.45, steel), 4, 5, 17.1);
    // LCD with live status
    const lcdC = makeCanvas(320, 120), lcdX = lcdC.getContext("2d");
    const lcdTex = new THREE.CanvasTexture(lcdC);
    at(box(6.4, 2.5, 0.12, new THREE.MeshBasicMaterial({ map: lcdTex })), -1.6, 5.1, 17.5);
    at(rbox(7, 3.1, 0.2, 0.12, black), -1.6, 5.1, 17.44);
    // power button with cyan ring
    const pb = at(cyl(1.0, 1.0, 0.5, black, 32), 4.6, 5, 17.55); pb.rotation.x = PI / 2;
    const pr = at(torus(0.78, 0.13, glow), 4.6, 5, 17.82);
    // emergency stop
    const es1 = at(cyl(1.25, 1.25, 0.3, yellow, 32), 8.3, 5, 17.55); es1.rotation.x = PI / 2;
    const es2 = at(cyl(0.95, 0.85, 0.7, red, 32), 8.3, 5, 17.9); es2.rotation.x = PI / 2;
    // rotary knob
    const kn = knurl(1.1, 1.0, 22, steel); kn.rotation.x = PI / 2; at(kn, 11.8, 5, 17.75);
    // small cyan status leds
    [12.4].forEach(x => at(cyl(0.18, 0.18, 0.2, glow, 12), x + 1.4, 6.6, 17.5).rotation.x = PI / 2);
    // brand plate on the base front (left side)
    const plC = makeCanvas(256, 48), plX = plC.getContext("2d");
    plX.fillStyle = "#cfc2b6"; plX.fillRect(0, 0, 256, 48);
    plX.fillStyle = "#4a3f36"; plX.font = "600 22px Arial, sans-serif"; plX.textBaseline = "middle";
    plX.fillText("FIBER  LASER", 16, 25);
    at(box(7.2, 1.35, 0.1, new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(plC), roughness: 0.5 })), -13, 5.4, 17.48);

    // ---------- perforated table with frame and ruler
    const pc = makeCanvas(512, 512), px = pc.getContext("2d");
    px.fillStyle = "#c3c7cb"; px.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) {
      const cx = 13 + i * 25.6, cy = 13 + j * 25.6;
      const g = px.createRadialGradient(cx - 1, cy - 1, 0, cx, cy, 5.4);
      g.addColorStop(0, "#2a2d31"); g.addColorStop(0.75, "#3b3f44"); g.addColorStop(1, "#9aa0a6");
      px.fillStyle = g; px.beginPath(); px.arc(cx, cy, 5.4, 0, PI * 2); px.fill();
    }
    const plateTex = new THREE.CanvasTexture(pc);
    const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.38, metalness: 0.75 });
    at(box(31, 0.5, 25, plateMat), -2.5, 9.45, 1);
    [[-2.5, 13.7, 32, 1.4], [-2.5, -11.7, 32, 1.4]].forEach(([x, z, w, d]) => at(rbox(w, 0.9, d, 0.25, steel), x, 9.55, z));
    [[-18.3, 1], [13.3, 1]].forEach(([x, z]) => at(rbox(1.4, 0.9, 26.8, 0.25, steel), x, 9.55, z));
    // ruler ticks on the front rail
    const rc = makeCanvas(1024, 64), rx = rc.getContext("2d");
    rx.fillStyle = "#cdd1d5"; rx.fillRect(0, 0, 1024, 64); rx.fillStyle = "#2a2d31";
    for (let i = 0; i <= 100; i++) rx.fillRect(10 + i * 10, 0, 2, i % 10 ? (i % 5 ? 14 : 24) : 36);
    at(box(30, 0.02, 1.0, new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(rc), roughness: 0.4, metalness: 0.6 })), -2.5, 10.01, 13.7);

    // ---------- column with rack, scale, crank and knurled top knob
    const colX = 13, colZ = -9.5;
    at(rbox(11, 1.6, 11, 0.5, steel), colX, 9.95, colZ);                // foot
    for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) at(cyl(0.45, 0.45, 0.3, chrome, 16), colX + dx, 10.85, colZ + dz);
    at(rbox(6, 35, 6, 0.5, steel), colX, 28, colZ);
    for (let i = 0; i < 46; i++) at(box(1.4, 0.28, 0.35, steelDark), colX, 12 + i * 0.66, colZ + 3.1); // rack teeth
    const scC = makeCanvas(64, 1024), scX = scC.getContext("2d");
    scX.fillStyle = "#c9cdd1"; scX.fillRect(0, 0, 64, 1024); scX.fillStyle = "#2a2d31";
    for (let i = 0; i < 60; i++) scX.fillRect(0, 12 + i * 16.5, i % 5 ? 18 : 34, 2);
    const scale = at(box(0.02, 30, 1.6, new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(scC), roughness: 0.35, metalness: 0.7 })), colX - 3.02, 28, colZ + 1.4);
    const topKnob = knurl(3.2, 1.8, 40, steel); at(topKnob, colX, 47.1, colZ);
    at(cyl(2.4, 3.2, 0.5, chrome, 48), colX, 48.25, colZ);
    at(cyl(1.3, 1.3, 2.6, steelDark, 24), colX, 45.3, colZ);
    // side crank: hub, wheel, handle
    const crank = new THREE.Group(); crank.position.set(colX + 3.6, 30, colZ); machine.add(crank);
    const hub = cyl(1.1, 1.1, 1.6, black, 24); hub.rotation.z = PI / 2; hub.position.x = 0.8; crank.add(hub);
    const wheel = torus(1.9, 0.28, chrome); wheel.rotation.y = PI / 2; wheel.position.x = 1.7; crank.add(wheel);
    const spoke = box(0.3, 3.8, 0.3, chrome); spoke.position.x = 1.7; crank.add(spoke);
    const handle = cyl(0.35, 0.35, 1.6, black, 16); handle.rotation.z = PI / 2; handle.position.set(2.5, 1.9, 0); crank.add(handle);

    // ---------- moving head
    const head = new THREE.Group(); machine.add(head);
    at(rbox(26, 9, 11, 2.2, cream), -1, 38, -7.5, head);                // arm
    at(rbox(24.5, 0.6, 10.2, 0.25, steelDark), -1.3, 33.3, -7.5, head);  // bottom trim
    for (let i = 0; i < 8; i++) at(rbox(1.1, 0.25, 6.5, 0.1, black), -9 + i * 2.2, 42.55, -7.5, head); // top vents
    at(rbox(7.6, 8.4, 1.2, 0.4, steel), colX, 33.5, colZ + 3.9, head);  // carriage
    for (const y of [30.4, 36.6]) for (const x of [-2.6, 2.6]) at(cyl(0.38, 0.38, 0.3, chrome, 14), colX + x, y, colZ + 4.6, head).rotation.x = PI / 2;
    // front face of arm: light strip, vents
    at(rbox(0.5, 0.9, 5, 0.25, glow), -14.08, 40.6, -7.5, head);
    for (let i = 0; i < 4; i++) at(rbox(0.5, 0.55, 7.4, 0.2, black), -14.08, 38.6 - i * 1.3, -7.5, head);
    // side recess panel on arm
    at(rbox(10, 4.4, 0.3, 0.3, creamDark), -3, 38.6, -1.95, head);
    // galvo box and f-theta lens
    const lensX = -5, lensZ = 0;
    at(rbox(8.4, 3.6, 8.4, 0.5, steel), lensX, 31.7, -1.6, head);
    at(cyl(3.1, 3.1, 1.2, black), lensX, 29.4, lensZ, head);
    at(torus(3.1, 0.12, chrome), lensX, 29.95, lensZ, head).rotation.x = PI / 2;
    at(cyl(2.6, 2.6, 2.4, black), lensX, 27.6, lensZ, head);
    for (const y of [28.3, 27.4, 26.6]) at(torus(2.62, 0.08, steelDark), lensX, y, lensZ, head).rotation.x = PI / 2;
    at(cyl(2.25, 2.0, 0.9, steelDark), lensX, 25.95, lensZ, head);
    at(cyl(1.75, 1.75, 0.08, glass), lensX, 25.47, lensZ, head);
    const lensGlow = at(new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.12, 10, 40), glow), lensX, 25.5, lensZ, head);
    lensGlow.rotation.x = PI / 2;
    const lensTip = new THREE.Object3D(); lensTip.position.set(lensX, 25.4, lensZ); head.add(lensTip);
    // fibre cable from head back to the base
    const cable = new THREE.CatmullRomCurve3([
      new THREE.Vector3(6, 40, -13.2), new THREE.Vector3(8, 41, -17), new THREE.Vector3(10, 30, -19.5),
      new THREE.Vector3(9, 14, -19), new THREE.Vector3(6, 6, -17.2)]);
    const cableMesh = shadowy(new THREE.Mesh(new THREE.TubeGeometry(cable, 60, 0.55, 10), black)); head.add(cableMesh);

    // ---------- rotary attachment
    at(rbox(22, 0.6, 9, 0.25, steelDark), -4.5, 9.95, 1);
    const rollers = [];
    [-12, 2].forEach(x => {
      at(rbox(4, 2.4, 7.6, 0.4, black), x, 11.4, 1);
      [-1.8, 1.8].forEach(dz => {
        const r = cyl(0.9, 0.9, 3.4, chrome, 28); r.rotation.z = PI / 2; at(r, x, 12.9, 1 + dz); rollers.push(r);
        [-0.9, 0.9].forEach(dx => { const o = torus(0.92, 0.12, rubber); o.rotation.y = PI / 2; at(o, x + dx, 12.9, 1 + dz); });
      });
    });
    at(rbox(3.6, 3.6, 4.4, 0.5, steelDark), 6.4, 11.9, 1);               // motor
    at(cyl(1.2, 1.2, 1.4, black, 24), 8.9, 11.9, 1).rotation.z = PI / 2;

    // ---------- bottle: engravable body + lathe ends + cap
    const TW = 1024, TH = 1024, EW = 512, EH = 512;
    const tc = makeCanvas(TW, TH), tx = tc.getContext("2d");
    const art = makeCanvas(TW, TH), ax = art.getContext("2d");
    const ec = makeCanvas(EW, EH), ex = ec.getContext("2d");
    const bottleTex = new THREE.CanvasTexture(tc), heatTex = new THREE.CanvasTexture(ec);
    if ("colorSpace" in bottleTex) bottleTex.colorSpace = THREE.SRGBColorSpace; else bottleTex.encoding = THREE.sRGBEncoding;
    bottleTex.anisotropy = 8;
    // powder coat with fine spun lines around the bottle, grain and light scuffs
    const bumpBottle = surface(1400, 30, 26, 16);
    const bottleMat = new THREE.MeshPhysicalMaterial({ map: bottleTex, emissiveMap: heatTex, emissive: 0xffffff, emissiveIntensity: 1.6, roughness: 0.8, roughnessMap: bumpBottle, metalness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.25, bumpMap: bumpBottle, bumpScale: 0.07 });
    const paint = new THREE.MeshPhysicalMaterial({ color: 0x0f5960, roughness: 0.8, roughnessMap: bumpBottle, metalness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.25, bumpMap: bumpBottle, bumpScale: 0.07 });
    const R = 3.4, LEN = 18;
    const bottleY = 12.9 + Math.sqrt((R + 0.9) ** 2 - 1.8 ** 2);
    const bottle = new THREE.Group();
    bottle.add(shadowy(new THREE.Mesh(new THREE.CylinderGeometry(R, R, LEN, 96, 1, true), bottleMat)));
    const lathe = (pts, mat) => shadowy(new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 96), mat));
    // rounded bottom (y from -LEN/2 down)
    const bot = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * PI / 2; bot.push([0.01 + (R - 0.8) + Math.cos(a) * 0.8, -LEN / 2 - Math.sin(a) * 0.8]); }
    bot.push([0.01, -LEN / 2 - 0.8]); bot.reverse();
    bottle.add(lathe(bot, paint));
    // shoulder and neck
    const sh = []; for (let i = 0; i <= 12; i++) { const t = i / 12; sh.push([R - (R - 2.35) * (1 - Math.cos(t * PI / 2)), LEN / 2 + t * 2.4]); }
    sh.push([2.35, LEN / 2 + 3.0]);
    bottle.add(lathe(sh, paint));
    const neckRing = cyl(2.45, 2.45, 0.5, chrome, 64); neckRing.position.y = LEN / 2 + 3.2; bottle.add(neckRing);
    const capK = knurl(2.55, 2.6, 44, steel); capK.position.y = LEN / 2 + 4.75; bottle.add(capK);
    const capTop = lathe([[2.55, 0], [2.62, 0.1], [2.6, 0.26], [2.48, 0.42], [2.3, 0.6], [1.6, 0.92], [0.01, 1.0]], chrome); capTop.position.y = LEN / 2 + 6.05; bottle.add(capTop);
    // steel base band (bare steel strip near the bottom)
    const band = cyl(R + 0.05, R + 0.05, 0.5, chrome, 96); band.position.y = -LEN / 2 + 0.6; bottle.add(band);
    bottle.rotation.z = -PI / 2; // lie along x, cap at +x
    const bottleHome = new THREE.Vector3(-4.5, bottleY, 1);
    bottle.position.copy(bottleHome);
    machine.add(bottle);

    const colours = ["#0f5960", "#1b1d22", "#1f3a63", "#6b1f2a"];
    let colourIndex = 0;
    function paintBase() {
      const col = colours[colourIndex];
      tx.globalCompositeOperation = "source-over";
      tx.fillStyle = col; tx.fillRect(0, 0, TW, TH);
      for (let i = 0; i < 400; i++) { tx.fillStyle = `rgba(255,255,255,${Math.random() * 0.03})`; tx.fillRect(Math.random() * TW, Math.random() * TH, 2, 2); }
      paint.color.set(col);
      ex.fillStyle = "#000"; ex.fillRect(0, 0, EW, EH);
      bottleTex.needsUpdate = true; heatTex.needsUpdate = true;
    }
    // the artwork: placeholder logo, rotated to read along the bottle; u = 0.875 faces front-up
    function paintArt() {
      ax.clearRect(0, 0, TW, TH);
      ax.save(); ax.translate(TW * 0.875, TH * 0.5); ax.rotate(-PI / 2);
      ax.strokeStyle = "#e3e7ea"; ax.fillStyle = "#e3e7ea"; ax.lineJoin = "round"; ax.lineCap = "round";
      ax.lineWidth = 8;
      ax.beginPath(); ax.arc(-160, 0, 50, 0, PI * 2); ax.stroke();
      ax.beginPath(); ax.moveTo(-186, 24); ax.lineTo(-160, -28); ax.lineTo(-134, 24); ax.closePath(); ax.stroke();
      ax.font = "700 50px Archivo, Arial, sans-serif"; ax.textBaseline = "middle"; ax.textAlign = "left";
      ax.fillText("YOUR LOGO", -86, -16);
      ax.font = "500 22px Inter, Arial, sans-serif"; ax.fillText("ENGRAVED FOR YOUR TEAM", -84, 30);
      ax.restore();
    }
    const ART_Y0 = TH * 0.5 - 230, ART_Y1 = TH * 0.5 + 230;
    const ART_X0 = TW * 0.875 - 64, ART_X1 = TW * 0.875 + 64;
    const AW = ART_X1 - ART_X0 + 40, AX = ART_X0 - 20;
    function reveal(y0, y1) {
      if (y1 <= y0) return;
      tx.drawImage(art, AX, y0, AW, y1 - y0, AX, y0, AW, y1 - y0);
      // hot glow on the new rows
      ex.save(); ex.globalCompositeOperation = "lighter";
      ex.drawImage(art, AX, y0, AW, y1 - y0, AX / 2, y0 / 2, AW / 2, (y1 - y0) / 2);
      ex.restore();
      bottleTex.needsUpdate = true; heatTex.needsUpdate = true;
    }
    let heatLeft = 0;
    function coolDown(dt) {
      if (heatLeft <= 0) return;
      ex.fillStyle = `rgba(0,0,0,${Math.min(1, dt * 3.2)})`;
      ex.fillRect(AX / 2 - 4, ART_Y0 / 2 - 4, AW / 2 + 8, (ART_Y1 - ART_Y0) / 2 + 8);
      heatTex.needsUpdate = true; heatLeft -= dt;
    }
    // tint the heat map orange
    bottleMat.emissive.set(0xff7a2a);

    // ---------- beam, glow, sparks, fumes
    const add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0x7fe0ff, opacity: 0.95, ...add }));
    const beamHalo = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.12, 1, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0x2a8cff, opacity: 0.22, ...add }));
    scene.add(beam, beamHalo);
    const gc = makeCanvas(128, 128), gx = gc.getContext("2d");
    const rg = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, "rgba(255,255,255,1)"); rg.addColorStop(0.18, "rgba(170,235,255,.9)"); rg.addColorStop(1, "rgba(40,140,255,0)");
    gx.fillStyle = rg; gx.fillRect(0, 0, 128, 128);
    const glowTex = new THREE.CanvasTexture(gc);
    const spot = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, ...add })); spot.scale.set(3, 3, 1); scene.add(spot);
    const spotLight = new THREE.PointLight(0x6fd6ff, 0, 16, 2); scene.add(spotLight);
    const SP = 60, sparkGeo = new THREE.BufferGeometry(), sparkPos = new Float32Array(SP * 3).fill(-999), sparkVel = [], sparkLife = new Float32Array(SP);
    for (let i = 0; i < SP; i++) sparkVel.push(new THREE.Vector3());
    sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
    scene.add(new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffd9a8, size: 0.22, opacity: 0.95, ...add })));
    const sc = makeCanvas(64, 64), sx = sc.getContext("2d");
    const sg = sx.createRadialGradient(32, 32, 0, 32, 32, 32); sg.addColorStop(0, "rgba(235,235,235,.55)"); sg.addColorStop(1, "rgba(235,235,235,0)");
    sx.fillStyle = sg; sx.fillRect(0, 0, 64, 64);
    const smokeTex = new THREE.CanvasTexture(sc), smoke = [];
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0 }));
      s.userData.life = 0; scene.add(s); smoke.push(s);
    }

    // ---------- ground and lights
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.16 }));
    ground.rotation.x = -PI / 2; ground.receiveShadow = true; scene.add(ground);
    scene.add(new THREE.HemisphereLight(0xfffaf4, 0x9c948c, 0.28));
    // big warm key, soft shadow edge
    const key = new THREE.DirectionalLight(0xffeedd, 1.15);
    key.position.set(-32, 72, 46); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -45, right: 45, top: 50, bottom: -45, near: 10, far: 220 });
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
    scene.add(key);
    // big soft spot from high front-left: a pool of light that falls off across the machine
    const softKey = new THREE.SpotLight(0xffe9d6, 2.4, 0, 0.5, 1, 0);
    softKey.position.set(-46, 92, 66); softKey.target.position.set(0, 14, 0);
    softKey.castShadow = true; softKey.shadow.mapSize.set(1024, 1024); softKey.shadow.radius = 5;
    softKey.shadow.bias = -0.0005; softKey.shadow.normalBias = 0.02; softKey.shadow.camera.near = 40; softKey.shadow.camera.far = 260;
    scene.add(softKey); scene.add(softKey.target);
    // cool rim catches the bevels, low warm fill lifts the shadow side
    const rim = new THREE.DirectionalLight(0xd9e7ff, 1.2); rim.position.set(42, 34, -42); scene.add(rim);
    const fill = new THREE.DirectionalLight(0xffe7d2, 0.22); fill.position.set(40, 10, 50); scene.add(fill);

    function makeEnv(renderer) {
      if (renderer.shadowMap) renderer.shadowMap.type = THREE.PCFShadowMap;   // lets the key shadow use its soft radius
      if ("toneMappingExposure" in renderer) renderer.toneMappingExposure = 0.88;
      const pm = new THREE.PMREMGenerator(renderer), env = new THREE.Scene();
      env.add(new THREE.Mesh(new THREE.BoxGeometry(100, 60, 100), new THREE.MeshBasicMaterial({ color: 0x3c3936, side: THREE.BackSide })));
      // one very large softbox above and in front, like a studio key light
      const soft = new THREE.Mesh(new THREE.PlaneGeometry(80, 46), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2e6).multiplyScalar(3.2), side: THREE.DoubleSide }));
      soft.position.set(-22, 26, 34); soft.lookAt(0, 0, 0); env.add(soft);
      const panelAt = (w, h, c, p, r) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(...p); m.rotation.set(...r); env.add(m); };
      panelAt(60, 18, 0xcfc9c3, [0, 29, 0], [PI / 2, 0, 0]);
      panelAt(34, 30, 0x9a948e, [-49, 6, 0], [0, PI / 2, 0]);
      panelAt(44, 22, 0x8c8884, [0, 6, 49], [0, PI, 0]);
      panelAt(20, 40, 0xe8f2ff, [49, 8, -10], [0, -PI / 2, 0]);
      scene.environment = pm.fromScene(env, 0.04).texture; pm.dispose();
    }

    // ---------- LCD
    let lcdText = "", lcdShown = "";
    function drawLcd(title, pct) {
      const s = title + "|" + pct;
      if (s === lcdShown) return; lcdShown = s;
      lcdX.fillStyle = "#06151b"; lcdX.fillRect(0, 0, 320, 120);
      lcdX.fillStyle = "#5ee9ff"; lcdX.font = "600 30px Arial, sans-serif"; lcdX.textBaseline = "top";
      lcdX.fillText(title, 18, 16);
      lcdX.fillStyle = "rgba(94,233,255,.25)"; lcdX.fillRect(18, 74, 284, 16);
      lcdX.fillStyle = "#5ee9ff"; lcdX.fillRect(18, 74, 284 * pct, 16);
      lcdTex.needsUpdate = true;
    }

    // ---------- timeline: 0 load, 1 focus, 2 engrave, 3 done, 4 unload
    const DUR = [1.6, 1.2, 6.5, 2.4, 1.4];
    const NAMES = ["LOADING", "FOCUSING", "ENGRAVING", "COMPLETE", "UNLOADING"];
    const TOTAL = DUR.reduce((a, b) => a + b, 0);
    let T = 0, clock = 0, lastStage = -1, revealed = ART_Y1, held = null, onStage = null;
    paintBase(); paintArt(); drawLcd("READY", 0);

    const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), spotP = new THREE.Vector3();
    function placeBeam(on, target) {
      beam.visible = beamHalo.visible = spot.visible = on;
      spotLight.intensity = on ? 2.2 + Math.random() * 0.9 : 0;
      if (!on) return;
      lensTip.getWorldPosition(tmpA);
      const len = tmpA.distanceTo(target);
      tmpB.copy(target).sub(tmpA).normalize();
      for (const m of [beam, beamHalo]) { m.position.copy(tmpA).add(target).multiplyScalar(0.5); m.scale.set(1, len, 1); m.quaternion.setFromUnitVectors(up, tmpB); }
      spot.position.copy(target); spot.scale.setScalar(2.4 + Math.random() * 1.2);
      spotLight.position.copy(target).add(tmpB.set(0, 1.5, 1));
    }
    function surfacePoint(cx, cy, out) {
      const th = (cx / TW) * PI * 2, along = (0.5 - cy / TH) * LEN;
      out.set(R * Math.sin(th), along, R * Math.cos(th)); bottle.localToWorld(out); return out;
    }
    function emit(p) {
      for (let k = 0; k < 3; k++) {
        const i = Math.floor(Math.random() * SP);
        sparkPos[i * 3] = p.x; sparkPos[i * 3 + 1] = p.y; sparkPos[i * 3 + 2] = p.z;
        sparkVel[i].set((Math.random() - 0.5) * 9, 3 + Math.random() * 7, (Math.random() - 0.2) * 9);
        sparkLife[i] = 0.25 + Math.random() * 0.35;
      }
      if (Math.random() < 0.25) {
        const s = smoke.find(s => s.userData.life <= 0);
        if (s) { s.position.copy(p); s.userData.life = 1.6; s.scale.setScalar(0.8); }
      }
    }
    function stepFx(dt) {
      for (let i = 0; i < SP; i++) if (sparkLife[i] > 0) {
        const v = sparkVel[i]; v.y -= 28 * dt;
        sparkPos[i * 3] += v.x * dt; sparkPos[i * 3 + 1] += v.y * dt; sparkPos[i * 3 + 2] += v.z * dt;
        if ((sparkLife[i] -= dt) <= 0) sparkPos[i * 3 + 1] = -999;
      }
      sparkGeo.attributes.position.needsUpdate = true;
      for (const s of smoke) {
        if (s.userData.life <= 0) { s.material.opacity = 0; continue; }
        s.userData.life -= dt; s.position.y += dt * 3.2; s.position.x += dt * 0.6;
        s.scale.setScalar(s.scale.x + dt * 2.2);
        s.material.opacity = Math.max(0, Math.min(0.35, s.userData.life * 0.3));
      }
    }
    function stageAt(t) {
      let acc = 0;
      for (let i = 0; i < DUR.length; i++) { if (t < acc + DUR[i]) return [i, (t - acc) / DUR[i]]; acc += DUR[i]; }
      return [DUR.length - 1, 1];
    }
    const ease = x => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    const engraveY = p => ART_Y1 - (ART_Y1 - ART_Y0) * p;
    function fullArt() { reveal(ART_Y0, revealed); revealed = ART_Y0; }

    function update(dt) {
      dt = Math.min(dt, 0.05); T += dt;
      if (held === null) clock = (clock + dt) % TOTAL;
      const [st, p] = held === null ? stageAt(clock) : [held, held === 2 ? 0.6 : 1];
      if (st !== lastStage) {
        if (st === 0 && held === null) { if (lastStage !== -1) colourIndex = (colourIndex + 1) % colours.length; paintBase(); revealed = ART_Y1; }
        lastStage = st; if (onStage) onStage(st);
      }
      let slide = 0;
      if (st === 0) slide = (1 - ease(p)) * 36;
      if (st === 4) slide = ease(p) * 36;
      bottle.position.set(bottleHome.x + slide, bottleHome.y, bottleHome.z);
      const rollSpin = (st === 0 || st === 4) ? dt * 6 : 0;
      rollers.forEach(r => r.rotateY(rollSpin));
      // focus: head dips, crank turns
      const dip = st === 1 ? -1.8 * Math.sin(p * PI) : 0;
      head.position.y = dip; crank.rotation.x = st === 1 ? p * PI * 2 : crank.rotation.x;
      if (st === 2) {
        const y = engraveY(p);
        if (y < revealed) { reveal(Math.max(y, ART_Y0), revealed); revealed = Math.max(y, ART_Y0); }
        heatLeft = 1.5;
        const cx = ART_X0 + (ART_X1 - ART_X0) * (0.5 + 0.5 * Math.sin(T * 36));
        surfacePoint(cx, y, spotP); placeBeam(true, spotP);
        if (held === null || Math.random() < 0.5) emit(spotP);
      } else {
        if (st >= 3 && revealed > ART_Y0) fullArt();
        placeBeam(false);
      }
      coolDown(dt); stepFx(dt);
      const [, pp] = [st, p];
      drawLcd(NAMES[st], st === 2 ? Math.round(pp * 20) / 20 : st === 3 || st === 4 ? 1 : 0);
      pr.material.color.setHex(st === 2 ? 0x9af3ff : 0x35e4ff);
    }
    function hold(i) {
      if (i === null) { held = null; return; }
      held = i;
      let acc = 0; for (let k = 0; k < i; k++) acc += DUR[k];
      clock = acc + (i === 2 ? DUR[2] * 0.6 : DUR[i] * 0.99);
      paintBase(); revealed = ART_Y1; lastStage = -2;
      if (i === 2) { const y = engraveY(0.6); reveal(y, ART_Y1); revealed = y; }
      if (i === 3) fullArt();
    }

    return {
      scene, makeEnv, update, hold,
      target: new THREE.Vector3(0, 23.5, 0),
      set onStage(f) { onStage = f; },
      restart() { held = null; clock = 0; lastStage = -3; },
      radius: 38,
      progress() { return held === null ? stageAt(clock) : [held, 1]; },
    };
  }
  root.buildEngraver = buildEngraver;
  if (typeof module !== "undefined") module.exports = buildEngraver;
})(typeof self !== "undefined" ? self : globalThis);
