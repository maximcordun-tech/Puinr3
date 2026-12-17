/* Pui Corjeuți: the 3D chick beside the farm statement (#ferma).
   A soft chick in three.js, after the Rukh3D chick the farm liked: one round golden body with the head
   melted in, covered in down (shell fur), glossy eyes, a small beak, pinkish legs. It breathes, blinks,
   turns toward the visitor's mouse and hops when the mouse comes onto it or a finger taps it. No WebGL, reduced motion or a failed load: the photograph stays.
   A classic script (not a module) so it also runs when the page is opened straight from the folder. */
(function () {
  const host = document.querySelector('[data-chick3d]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!host || reduce) return;
  import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js').then(build).catch(() => {});

  function build(THREE) {
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    camera.position.set(0, 1.7, 8.6);
    camera.lookAt(0, 1.0, 0);

    // light: warm sky, a low sun with soft shadows, a cool rim from behind
    scene.add(new THREE.HemisphereLight(0xfff3d6, 0x5d7a3e, 1.1));
    const sun = new THREE.DirectionalLight(0xfff0d0, 2.6);
    sun.position.set(3.5, 6, 4); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 6; sun.shadow.bias = -0.0005;
    Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 });
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0xdfe9ff, 1.4); rim.position.set(-3, 3, -4); scene.add(rim);

    // down: strands of different lengths gathered in soft clumps (a texel's value is its strand's length);
    // each shell keeps only the strands long enough to reach it, so they taper to fine tips
    function strandTexture(size) {
      const lo = document.createElement('canvas'); lo.width = lo.height = 48;
      const lg = lo.getContext('2d'), li = lg.createImageData(48, 48);
      for (let i = 0; i < 48 * 48; i++) { const v = 120 + Math.random() * 135; li.data[i * 4] = li.data[i * 4 + 1] = li.data[i * 4 + 2] = v; li.data[i * 4 + 3] = 255; }
      lg.putImageData(li, 0, 0);
      const c = document.createElement('canvas'); c.width = c.height = size;
      const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.drawImage(lo, 0, 0, size, size);
      const img = g.getImageData(0, 0, size, size);
      for (let i = 0; i < size * size; i++) {
        const clump = img.data[i * 4] / 255;
        const v = Math.random() < 0.82 ? clump * (0.55 + Math.random() * 0.45) * 255 : Math.random() * 40;
        img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      }
      g.putImageData(img, 0, 0);
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(12, 12);
      t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
      return t;
    }
    const strands = strandTexture(512);
    const SHELLS = 26;
    // root: darker (the down shades itself), tip: pale cream; the long down droops a little under its weight
    function furry(geo, base, tip, length, droop = 0.5) {
      const group = new THREE.Group();
      const root = new THREE.Color(base).multiplyScalar(0.62);
      const skin = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: root, roughness: 1 }));
      skin.castShadow = true; skin.receiveShadow = true; group.add(skin);
      const cBase = new THREE.Color(base), cTip = new THREE.Color(tip);
      for (let i = 1; i <= SHELLS; i++) {
        const f = i / SHELLS;
        const col = f < 0.35 ? root.clone().lerp(cBase, f / 0.35) : cBase.clone().lerp(cTip, (f - 0.35) / 0.65);
        const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
          color: col, roughness: 1, alphaMap: strands, alphaTest: 0.08 + f * 0.8, side: THREE.FrontSide
        }));
        m.scale.setScalar(1 + f * length);
        m.position.y = -f * f * length * droop;
        m.castShadow = i < 5; m.receiveShadow = i < 10;
        group.add(m);
      }
      return group;
    }

    const chick = new THREE.Group(); scene.add(chick);
    const hopper = new THREE.Group(); chick.add(hopper); chick.scale.setScalar(1.22);   // what lifts off the ground when the chick hops

    // body and head in ONE soft shape (a round egg of a body with the head blended in, no neck seam):
    // a sphere whose every point is pushed out to the surface of the two shapes melted together
    const HC = new THREE.Vector3(0, 0.6, 0.42), HR = 0.4;           // head centre and radius
    const BR = new THREE.Vector3(0.6, 0.54, 0.7);                   // body radii
    function sdf(p) {
      const q = new THREE.Vector3(p.x / BR.x, p.y / BR.y, p.z / BR.z);
      const dB = (q.length() - 1) * Math.min(BR.x, BR.y, BR.z);
      const dH = p.distanceTo(HC) - HR, k = 0.28;
      const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (dH - dB) / k));
      return dH + (dB - dH) * h - k * h * (1 - h);
    }
    const C = new THREE.Vector3(0, 0.22, 0.12);
    function surface(dir) {
      let lo = 0, hi = 1.6; const p = new THREE.Vector3();
      for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; p.copy(dir).multiplyScalar(m).add(C); if (sdf(p) < 0) lo = m; else hi = m; }
      return p.copy(dir).multiplyScalar(lo).add(C);
    }
    const bodyGeo = new THREE.SphereGeometry(1, 96, 72);
    const pos = bodyGeo.attributes.position, colors = [], d = new THREE.Vector3(), cc = new THREE.Color();
    const gold = new THREE.Color(0xffffff), back = new THREE.Color(0xd98b3a), chest = new THREE.Color(0xfff6dc);
    for (let i = 0; i < pos.count; i++) {
      d.set(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize();
      const s = surface(d); pos.setXYZ(i, s.x, s.y, s.z);
      // warmer, more orange on the back and crown, paler on the chest and belly
      const up = Math.max(0, d.y) * Math.max(0, -d.z * 0.6 + 0.5), low = Math.max(0, -d.y * 0.8 + d.z * 0.3);
      cc.copy(gold).lerp(back, Math.min(0.7, up * 0.9)).lerp(chest, Math.min(0.5, low * 0.6));
      colors.push(cc.r, cc.g, cc.b);
    }
    bodyGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    bodyGeo.computeVertexNormals();
    const body = furry(bodyGeo, 0xf0b228, 0xffe07a, 0.14, 0.35);
    body.traverse((o) => { if (o.material) o.material.vertexColors = true; });
    body.position.y = 1.0; hopper.add(body);
    // the head turns on its own: the face parts ride in a group pivoting at the neck, and the down of the
    // head (the top front of the one shape) is bent with it every frame, fading out toward the body
    const NECK = new THREE.Vector3(0, 0.3, 0.3);
    const head = new THREE.Group(); head.position.copy(NECK); body.add(head);
    const base = Float32Array.from(pos.array), wts = new Float32Array(pos.count);
    const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let i = 0; i < pos.count; i++) wts[i] = sstep(-0.05, 0.6, base[i * 3 + 1]) * sstep(-0.6, 0.3, base[i * 3 + 2]);
    const qH = new THREE.Quaternion(), qI = new THREE.Quaternion(), qW = new THREE.Quaternion(), vv = new THREE.Vector3(), headOff = new THREE.Vector3();
    function bendHead() {
      qH.copy(head.quaternion);
      for (let i = 0; i < pos.count; i++) {
        const w = wts[i], k = i * 3;
        if (!w) continue;
        qW.copy(qI).slerp(qH, w);
        vv.set(base[k] - NECK.x, base[k + 1] - NECK.y, base[k + 2] - NECK.z).applyQuaternion(qW).add(NECK).addScaledVector(headOff, w);
        pos.setXYZ(i, vv.x, vv.y, vv.z);
      }
      pos.needsUpdate = true; bodyGeo.computeVertexNormals();
    }
    const face = (m) => { m.position.sub(NECK); head.add(m); };

    // face points sit on the head's surface, a hair outside the down
    function onHead(x, y, z, out) { return HC.clone().add(new THREE.Vector3(x, y, z).normalize().multiplyScalar(HR * out)); }

    // beak: small, upper and lower, pinkish orange
    const beakMat = new THREE.MeshPhysicalMaterial({ color: 0xe9a066, roughness: 0.5, clearcoat: 0.3 });
    const upper = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 24), beakMat);
    upper.rotation.x = Math.PI / 2; upper.scale.set(1.2, 1, 0.75); upper.position.copy(onHead(0, -0.05, 1, 1.3)); face(upper);
    const lower = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 24), beakMat);
    lower.rotation.x = Math.PI / 2 + 0.25; lower.scale.set(1.1, 1, 0.6); lower.position.copy(onHead(0, -0.18, 1, 1.24)); face(lower);

    // eyes: dark and glossy with a thin dark ring, a catchlight; lids for blinking
    const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x0d0f0b, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02 });
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x4a2a10, roughness: 0.9 });
    const lidMat = new THREE.MeshStandardMaterial({ color: 0xe9a93a, roughness: 0.95 });
    const lids = [];
    for (const s of [-1, 1]) {
      const at = onHead(s * 0.5, 0.24, 0.85, 1.23);
      const ring = new THREE.Mesh(new THREE.SphereGeometry(0.066, 24, 16), ringMat); ring.position.copy(at); ring.scale.set(1, 1, 0.5); ring.lookAt(at.clone().sub(HC).multiplyScalar(4).add(HC)); face(ring);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.058, 24, 16), eyeMat); eye.position.copy(at).add(at.clone().sub(HC).normalize().multiplyScalar(0.022)); const eyeAt = eye.position.clone(); face(eye);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      glint.position.copy(eyeAt).add(new THREE.Vector3(s * 0.01 + 0.015, 0.025, 0.045)); face(glint);
      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.064, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lidMat);
      lid.position.copy(eyeAt); lid.rotation.x = -0.2; lid.scale.y = 0.05; lid.visible = false; face(lid); lids.push(lid);
    }

    // wings: small furry paddles pressed to the sides
    const wings = [];
    for (const s of [-1, 1]) {
      const wg = new THREE.SphereGeometry(0.36, 32, 24);
      const pivot = new THREE.Group(); pivot.position.set(s * 0.55, 1.12, 0.02); hopper.add(pivot);
      const wing = furry(wg, 0xe39a2c, 0xfbd77a, 0.14);
      wing.scale.set(0.24, 0.55, 0.85); wing.position.set(s * 0.04, -0.12, -0.05); wing.rotation.x = 0.25;
      pivot.rotation.z = s * 0.18; pivot.add(wing); wings.push(pivot);
    }

    // legs and toes: pinkish orange, with a little forward stride
    const legMat = new THREE.MeshStandardMaterial({ color: 0xec9a78, roughness: 0.5 });
    const feet = [];
    for (const [x, zf] of [[-0.2, 0.12], [0.2, -0.04]]) {
      const foot = new THREE.Group(); foot.position.set(x, 0, zf); foot.userData.z = zf; hopper.add(foot); feet.push(foot);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.62, 14), legMat);
      leg.position.set(0, 0.31, 0); leg.castShadow = true; foot.add(leg);
      const ankle = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), legMat); ankle.position.set(0, 0.035, 0); foot.add(ankle);
      for (const a of [-0.55, 0, 0.55, Math.PI]) {
        const len = a === Math.PI ? 0.12 : 0.24;
        const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, len, 4, 8), legMat);
        toe.rotation.x = Math.PI / 2; toe.rotation.z = -a;
        toe.position.set(Math.sin(a) * len * 0.5, 0.025, Math.cos(a) * len * 0.5);
        toe.castShadow = true; foot.add(toe);
      }
    }

    const fc = document.createElement('canvas'); fc.width = fc.height = 256;
    const fx = fc.getContext('2d'), fg = fx.createRadialGradient(128, 128, 60, 128, 128, 128);
    fg.addColorStop(0, '#fff'); fg.addColorStop(1, '#000'); fx.fillStyle = fg; fx.fillRect(0, 0, 256, 256);
    const fade = new THREE.CanvasTexture(fc);
    // lawn: soil under thousands of single blades, each tapered, bent and in its own green
    const soil = new THREE.Mesh(new THREE.CircleGeometry(2.3, 64), new THREE.MeshStandardMaterial({ color: 0x4a3b26, roughness: 1, alphaMap: fade, transparent: true, depthWrite: false }));
    soil.rotation.x = -Math.PI / 2; soil.receiveShadow = true; scene.add(soil);
    const bladeGeo = new THREE.PlaneGeometry(0.035, 0.3, 1, 4);
    const bp = bladeGeo.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const y = bp.getY(i) + 0.15, f = y / 0.3;
      bp.setX(i, bp.getX(i) * (1 - f * 0.92));
      bp.setZ(i, f * f * 0.07);
      bp.setY(i, y);
    }
    bladeGeo.computeVertexNormals();
    const BLADES = 9000;
    const grass = new THREE.InstancedMesh(bladeGeo, new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }), BLADES);
    grass.receiveShadow = true;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), col = new THREE.Color();
    for (let i = 0; i < BLADES; i++) {
      const r = Math.sqrt(Math.random()) * 2.1, a = Math.random() * Math.PI * 2;
      const edge = Math.max(0, 1 - Math.max(0, (r - 1.1) / 1.0)) ** 1.5;
      v3.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      e3.set((Math.random() - 0.5) * 0.5, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.5);
      q.setFromEuler(e3);
      const h = (0.3 + Math.random() * 0.4) * (0.08 + 0.92 * edge) * (r < 0.55 ? 0.35 : 1);
      s3.set(1, h, 1);
      grass.setMatrixAt(i, m4.compose(v3, q, s3));
      col.setHSL(0.22 + Math.random() * 0.07, 0.45 + Math.random() * 0.25, 0.2 + Math.random() * 0.2);
      grass.setColorAt(i, col);
    }
    scene.add(grass);
    const grains = new THREE.Group(); scene.add(grains);
    const grainMat = new THREE.MeshStandardMaterial({ color: 0xe6a93a, roughness: 0.5 });
    for (let i = 0; i < 14; i++) {
      const g = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), grainMat);
      g.scale.set(1, 0.6, 1.25);
      const r = 0.9 + Math.random() * 0.9, a = Math.random() * Math.PI * 2;
      g.position.set(Math.cos(a) * r, 0.04, Math.sin(a) * r); g.rotation.y = Math.random() * 3;
      grains.add(g);
    }

    function size() {
      const w = host.clientWidth, h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    size(); new ResizeObserver(size).observe(host);

    // the chick stays where it stands and turns toward the visitor's mouse (or finger)
    // where the mouse is in the chick's world: a ray from the camera through the cursor, met on an upright
    // plane just in front of the chick, so the eyes really point at it (also when it is outside the picture)
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), gaze = new THREE.Vector3(0, 1.9, 6), gazePlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -1.6);
    let hasMouse = false, overChick = false, lastMove = 0;
    const cvs = renderer.domElement;
    window.addEventListener('pointermove', (e) => {
      const r = cvs.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      ray.ray.intersectPlane(gazePlane, gaze); hasMouse = true; lastMove = performance.now();
      // a hop only when the mouse comes onto the chick itself (not onto the grass or the empty space)
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      const hit = inside && e.pointerType === 'mouse' && ray.intersectObject(hopper, true).length > 0;
      if (hit && !overChick) hop();
      overChick = hit;
      cvs.style.cursor = hit ? 'pointer' : '';
    }, { passive: true });

    let hopT = -1;
    function hop() { if (hopT < 0) hopT = 0; }
    // on a phone: a tap on the chick
    cvs.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      const r = cvs.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      if (ray.intersectObject(hopper, true).length) hop();
    });

    let visible = true;
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(host);

    const clock = new THREE.Clock();
    let lookT = -1, nextBlink = 1.5, blinkT = -1, yaw = 0, pitch = 0, roll = 0, tYaw = 0, tPitch = 0, tRoll = 0, nextLook = 0, bodyYaw = 0.55, lastBend = '', stepPhase = 0, stepAmp = 0;
    function frame() {
      requestAnimationFrame(frame);
      if (!visible) return;
      const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;

      // breathing
      const breath = Math.sin(t * 3.2) * 0.008;
      body.scale.set(1 + breath, 1 - breath * 0.5, 1 + breath);

      // the hop: crouch, spring up with the wings out, land and settle (0.75 s)
      let lift = 0, squash = 0, flap = 0;
      if (hopT >= 0) {
        hopT += dt; const p = hopT / 0.75;
        if (p < 0.18) squash = Math.sin(p / 0.18 * Math.PI / 2) * 0.12;
        else if (p < 0.72) { const q = (p - 0.18) / 0.54; lift = Math.sin(q * Math.PI) * 0.4; squash = -Math.sin(q * Math.PI) * 0.06; flap = Math.sin(q * Math.PI * 6) * 0.6 + 0.5; }
        else { const q = (p - 0.72) / 0.28; squash = Math.sin(q * Math.PI) * 0.1 * (1 - q); }
        if (p >= 1) hopT = -1;
      }
      hopper.position.y = lift;
      hopper.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
      wings.forEach((w, i) => { const s = i ? 1 : -1; w.rotation.z = s * (0.18 + flap); });

      // the gaze, the way a chick looks: the head moves to a new aim in a short, eased move and holds; now and
      // then it tilts a little. The head turns only so far (about 30 degrees); the body turns for the rest.
      const hw = new THREE.Vector3(); head.getWorldPosition(hw);
      const want = Math.atan2(gaze.x - hw.x, gaze.z - hw.z) - chick.rotation.y;
      const wantP = -Math.atan2(gaze.y - hw.y, Math.hypot(gaze.x - hw.x, gaze.z - hw.z));
      if (t > nextLook) {
        const idle = !hasMouse || performance.now() - lastMove > 4000;
        tYaw = Math.max(-0.55, Math.min(0.55, want + (idle ? (Math.random() - 0.5) * 1.2 : (Math.random() - 0.5) * 0.08)));
        tPitch = Math.max(-0.22, Math.min(0.18, wantP * 0.5 + (idle ? (Math.random() - 0.5) * 0.3 : 0)));
        tRoll = Math.random() < 0.2 ? (Math.random() < 0.5 ? -1 : 1) * (0.06 + Math.random() * 0.06) : 0;
        lookT = t;
        nextLook = t + (idle ? 1.2 + Math.random() * 1.6 : 0.35 + Math.random() * 0.5);
      }
      const snap = Math.min(1, dt * 7);
      yaw += (tYaw - yaw) * snap; pitch += (tPitch - pitch) * snap; roll += (tRoll - roll) * snap;
      head.rotation.set(pitch, yaw, roll, 'YXZ');
      // each new look comes with a small thrust of the head toward what it looks at, then it settles back
      const thrust = lookT >= 0 ? Math.sin(Math.min(1, (t - lookT) / 0.35) * Math.PI) * 0.018 : 0;
      headOff.set(Math.sin(yaw) * thrust, -thrust * 0.3, Math.cos(yaw) * thrust);
      head.position.copy(NECK).add(headOff);
      if (Math.abs(want) > 0.35) bodyYaw += Math.sign(want) * Math.min(Math.abs(want) - 0.35, 1) * dt * 2.2;
      // turning is done in little steps: the feet lift one after the other while it turns, the body
      // turns most while a foot is up, and the weight rocks from one foot to the other
      const turnErr = bodyYaw - chick.rotation.y, turning = Math.abs(turnErr) > 0.03 && hopT < 0;
      stepAmp += ((turning ? 1 : 0) - stepAmp) * Math.min(1, dt * 7);
      if (stepAmp > 0.02) stepPhase += dt * 10; else stepPhase = Math.round(stepPhase / Math.PI) * Math.PI;
      const stepPush = 0.3 + 0.7 * Math.abs(Math.sin(stepPhase));
      chick.rotation.y += turnErr * Math.min(1, dt * 3 * stepPush);
      feet.forEach((f, i) => {
        const up = Math.max(0, Math.sin(stepPhase + i * Math.PI)) * stepAmp;
        f.position.y = up * 0.1;
        f.position.z = f.userData.z + Math.sin(stepPhase + i * Math.PI) * 0.035 * stepAmp;
        f.rotation.x = (lift > 0.05 ? 0.35 : 0) - up * 0.45;
      });
      // the body: rocks over the foot it stands on, dips a little at each step, leans into the turn,
      // and when it stands still it shifts its weight now and then, softly
      const idle = Math.sin(t * 0.9) * 0.012 + Math.sin(t * 2.3) * 0.004;
      hopper.rotation.z = Math.sin(stepPhase) * 0.06 * stepAmp + idle - Math.sign(turnErr) * 0.03 * stepAmp;
      hopper.rotation.x = pitch * 0.18;
      body.position.y = 1.0 - Math.abs(Math.sin(stepPhase)) * 0.03 * stepAmp;
      const key = yaw.toFixed(3) + pitch.toFixed(3) + roll.toFixed(3) + thrust.toFixed(3);
      if (key !== lastBend) { lastBend = key; bendHead(); }

      // blinking: lids close and open
      if (t > nextBlink && blinkT < 0) { blinkT = 0; nextBlink = t + 2 + Math.random() * 3; }
      let lid = 0.05;
      if (blinkT >= 0) { blinkT += dt; lid = 0.05 + Math.sin(Math.min(blinkT / 0.18, 1) * Math.PI) * 1.05; if (blinkT > 0.18) blinkT = -1; }
      lids.forEach((l) => { l.scale.y = lid; l.visible = lid > 0.12; });

      renderer.render(scene, camera);
    }
    frame();
    host.classList.add('is-live');
  }
})();
