// sat.js — Starlink V2 Mini Direct to Cell
const makeSat = (boxId, api) => {
  'use strict';

  const box = document.getElementById(boxId);
  const view = box.querySelector('div');
  const T = window.THREE;
  const PI = Math.PI;
  const TAU = PI * 2;

  let R, scene, cam, craft, observer, environment;
  let raf = 0, anisotropy = 1;
  let width = 0, height = 0;
  let elapsed = 0, lastTime = 0;
  let bounds = [];

  // Repeatable surface detail and star field.
  let seed = 0x51a7c3;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function picture(w, h, draw, colour = true) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext('2d'), w, h);

    const texture = new T.CanvasTexture(canvas);
    texture.anisotropy = anisotropy;
    texture.generateMipmaps = true;
    texture.minFilter = T.LinearMipmapLinearFilter;
    texture.magFilter = T.LinearFilter;

    if (colour) {
      if ('colorSpace' in texture && T.SRGBColorSpace !== undefined) {
        texture.colorSpace = T.SRGBColorSpace;
      } else if ('encoding' in texture && T.sRGBEncoding !== undefined) {
        texture.encoding = T.sRGBEncoding;
      }
    }

    return texture;
  }

  function background() {
    return picture(2048, 2048, (g, w, h) => {
      g.fillStyle = '#020409';
      g.fillRect(0, 0, w, h);

      // Extremely faint, irregular interstellar dust.
      g.globalCompositeOperation = 'lighter';

      for (let i = 0; i < 115; i++) {
        const x = random() * w;
        const y = h * 0.66 - x * 0.34 +
          Math.sin(x * 0.004) * 110 + (random() - 0.5) * 850;
        const r = 80 + random() * 390;
        const blue = random() > 0.28;
        const gradient = g.createRadialGradient(x, y, 0, x, y, r);

        gradient.addColorStop(0, blue
          ? 'rgba(15,25,45,0.055)'
          : 'rgba(28,19,34,0.04)');
        gradient.addColorStop(1, 'rgba(0,0,0,0)');

        g.fillStyle = gradient;
        g.fillRect(x - r, y - r, 2 * r, 2 * r);
      }

      // Most stars are unresolved. Only the brightest have a soft halo.
      const colours = [
        '192,211,239',
        '219,229,245',
        '244,246,249',
        '255,231,204',
        '170,199,241'
      ];

      for (let i = 0; i < 560; i++) {
        const x = random() * w;
        const y = random() * h;
        const magnitude = Math.pow(random(), 4);
        const r = 0.65 + random() * 0.9 + magnitude * 2.15;
        const colour = colours[Math.floor(random() * colours.length)];
        const alpha = 0.18 + magnitude * 0.75;

        if (magnitude > 0.78) {
          const halo = g.createRadialGradient(x, y, 0, x, y, r * 4.2);
          halo.addColorStop(0, `rgba(${colour},0.19)`);
          halo.addColorStop(0.3, `rgba(${colour},0.055)`);
          halo.addColorStop(1, `rgba(${colour},0)`);
          g.fillStyle = halo;
          g.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
        }

        const point = g.createRadialGradient(x, y, 0, x, y, r);
        point.addColorStop(0, `rgba(${colour},${alpha})`);
        point.addColorStop(0.45, `rgba(${colour},${alpha * 0.85})`);
        point.addColorStop(1, `rgba(${colour},0)`);

        g.fillStyle = point;
        g.fillRect(x - r, y - r, 2 * r, 2 * r);
      }

      g.globalCompositeOperation = 'source-over';
    });
  }

  // A small HDR reflection environment. It is used for lighting only;
  // none of its geometry is visible to the camera.
  function makeEnvironment() {
    const studio = new T.Scene();
    const generator = new T.PMREMGenerator(R);
    const resources = [];

    function luminous(geometry, rgb, intensity, side) {
      const material = new T.MeshBasicMaterial({
        side: side === undefined ? T.FrontSide : side,
        toneMapped: false
      });

      material.color.setRGB(
        rgb[0] * intensity,
        rgb[1] * intensity,
        rgb[2] * intensity
      );

      const mesh = new T.Mesh(geometry, material);
      studio.add(mesh);
      resources.push(geometry, material);
      return mesh;
    }

    luminous(
      new T.SphereGeometry(35, 24, 16),
      [0.24, 0.32, 0.48], 0.035, T.BackSide
    );

    function reflector(x, y, z, w, h, rgb, strength, roll = 0) {
      const surface = luminous(
        new T.PlaneGeometry(w, h), rgb, strength, T.DoubleSide
      );
      surface.position.set(x, y, z);
      surface.lookAt(0, 0, 0);
      surface.rotateZ(roll);
    }

    // Broad reflected skylight and narrow specular strips give polished
    // metal a readable contour without introducing another direct sun.
    reflector(-7, 5, 3, 11, 7, [0.65, 0.78, 1], 0.74, 0.28);
    reflector(3, -8, -4, 10, 5, [0.49, 0.62, 0.88], 0.37, -0.42);
    reflector(8, 1, -5, 2.1, 9, [1, 0.91, 0.79], 1.55, 0.35);
    reflector(-3, -2, 9, 8, 2, [0.74, 0.83, 1], 0.65, -0.48);
    reflector(1, 8, -2, 6, 1.4, [1, 0.96, 0.88], 1.85, 0.15);
    reflector(-8, -3, -5, 1.5, 7, [0.63, 0.76, 1], 0.95);

    const target = generator.fromScene(studio, 0.035, 0.1, 60);

    generator.dispose();
    resources.forEach(resource => resource.dispose());

    return target;
  }

  function solarTexture() {
    return picture(1024, 2048, (g, w, h) => {
      g.fillStyle = '#10151e';
      g.fillRect(0, 0, w, h);

      const cols = 10, rows = 20;
      const cw = w / cols, ch = h / rows;

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const x = col * cw + 2.5;
          const y = row * ch + 2.5;
          const a = cw - 5, b = ch - 5;
          const corner = 5;
          const variation = Math.floor(random() * 8);
          const tint = Math.floor(random() * 7);

          const gradient = g.createLinearGradient(x, y, x + a, y + b);
          gradient.addColorStop(
            0, `rgb(${17 + variation},${32 + variation},${54 + tint})`
          );
          gradient.addColorStop(
            0.53, `rgb(${24 + variation},${43 + variation},${70 + tint})`
          );
          gradient.addColorStop(
            1, `rgb(${13 + variation},${27 + variation},${47 + tint})`
          );

          g.fillStyle = gradient;
          g.beginPath();
          g.moveTo(x + corner, y);
          g.lineTo(x + a - corner, y);
          g.lineTo(x + a, y + corner);
          g.lineTo(x + a, y + b - corner);
          g.lineTo(x + a - corner, y + b);
          g.lineTo(x + corner, y + b);
          g.lineTo(x, y + b - corner);
          g.lineTo(x, y + corner);
          g.closePath();
          g.fill();

          g.save();
          g.clip();

          // Fine metallic collector fingers.
          g.fillStyle = 'rgba(168,186,205,0.22)';
          for (let j = 4; j < b; j += 4.5) {
            g.fillRect(x, y + j, a, 0.8);
          }

          // Paired interconnect busbars.
          for (const f of [0.28, 0.72]) {
            g.fillStyle = 'rgba(186,193,196,0.60)';
            g.fillRect(x + a * f, y, 1.65, b);
            g.fillStyle = 'rgba(233,226,203,0.30)';
            g.fillRect(x + a * f + 1.65, y, 0.75, b);
          }

          g.restore();

          g.fillStyle = 'rgba(189,181,158,0.7)';
          g.fillRect(x + a * 0.28 - 1, y - 3, 4, 6);
          g.fillRect(x + a * 0.72 - 1, y + b - 3, 4, 6);
        }
      }

      for (let i = 1; i < 4; i++) {
        const y = Math.round(h * i / 4);
        g.fillStyle = '#111923';
        g.fillRect(0, y - 4, w, 8);
        g.fillStyle = '#78828a';
        g.fillRect(0, y - 1, w, 2);
      }

      g.strokeStyle = '#818b94';
      g.lineWidth = 5;
      g.strokeRect(3, 3, w - 6, h - 6);
    });
  }

  function solarBackTexture() {
    return picture(1024, 2048, (g, w, h) => {
      g.fillStyle = '#414950';
      g.fillRect(0, 0, w, h);

      for (let i = 0; i < 24000; i++) {
        const c = 65 + Math.floor(random() * 30);
        g.fillStyle = `rgba(${c},${c + 5},${c + 10},0.17)`;
        g.fillRect(random() * w, random() * h, 1 + random() * 8, 1);
      }

      for (let i = 0; i <= 10; i++) {
        const x = i * w / 10;
        g.fillStyle = '#303940';
        g.fillRect(x - 2, 0, 4, h);
        g.fillStyle = '#626c74';
        g.fillRect(x + 2, 0, 1.5, h);
      }

      for (let i = 0; i <= 20; i++) {
        const y = i * h / 20;
        g.fillStyle = '#333c42';
        g.fillRect(0, y - 1.5, w, 3);
      }

      for (const x of [w * 0.08, w * 0.92]) {
        g.fillStyle = '#777a77';
        g.fillRect(x - 5, 0, 10, h);
        g.fillStyle = '#a39b85';
        g.fillRect(x - 1, 0, 2, h);
      }

      for (let i = 1; i < 4; i++) {
        const y = h * i / 4;
        g.fillStyle = '#252e35';
        g.fillRect(0, y - 8, w, 16);
        g.fillStyle = '#80878b';
        g.fillRect(0, y - 5, w, 5);
      }
    });
  }

  function antennaTexture() {
    return picture(1024, 2048, (g, w, h) => {
      g.fillStyle = '#656c6e';
      g.fillRect(0, 0, w, h);

      const cols = 12, rows = 24;
      const cw = w / cols, ch = h / rows;

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const x = col * cw, y = row * ch;
          const shade = 158 + Math.floor(random() * 12);

          g.fillStyle = `rgb(${shade},${shade + 3},${shade + 1})`;
          g.fillRect(x + 1.5, y + 1.5, cw - 3, ch - 3);

          g.fillStyle = 'rgba(76,84,85,0.25)';

          for (let j = 0; j < 6; j++) {
            for (let k = 0; k < 6; k++) {
              g.beginPath();
              g.arc(
                x + (j + 0.5) * cw / 6,
                y + (k + 0.5) * ch / 6,
                2.2, 0, TAU
              );
              g.fill();
            }
          }

          g.fillStyle = 'rgba(224,226,218,0.38)';
          g.fillRect(x + 3, y + 3, cw - 6, 1.5);
        }
      }

      for (let x = 0; x <= w; x += w / 3) {
        g.fillStyle = '#5f686b';
        g.fillRect(x - 3, 0, 6, h);
        g.fillStyle = '#c4c6bd';
        g.fillRect(x + 3, 0, 2, h);
      }

      for (let y = 0; y <= h; y += h / 6) {
        g.fillStyle = '#626a6b';
        g.fillRect(0, y - 3, w, 6);
        g.fillStyle = '#c7c9c0';
        g.fillRect(0, y + 3, w, 2);
      }

      g.strokeStyle = '#4d565a';
      g.lineWidth = 13;
      g.strokeRect(6, 6, w - 12, h - 12);
    });
  }

  // Multi-scale, piecewise planar folds produce sharp foil highlights.
  function foilBump() {
    return picture(1024, 1024, (g, w, h) => {
      const image = g.createImageData(w, h);
      const data = image.data;
      const field = new Float32Array(w * h);

      for (const [count, amplitude] of [
        [8, 43], [19, 31], [43, 19], [91, 9], [181, 3]
      ]) {
        const n = count + 1;
        const lattice = new Float32Array(n * n);

        for (let y = 0; y < count; y++) {
          for (let x = 0; x < count; x++) {
            lattice[y * n + x] = (random() * 2 - 1) * amplitude;
          }
          lattice[y * n + count] = lattice[y * n];
        }

        for (let x = 0; x <= count; x++) {
          lattice[count * n + x] = lattice[x];
        }

        for (let y = 0; y < h; y++) {
          const v = y * count / h;
          const iy = Math.floor(v);
          const fy = v - iy;

          for (let x = 0; x < w; x++) {
            const u = x * count / w;
            const ix = Math.floor(u);
            const fx = u - ix;
            const p = iy * n + ix;
            const a = lattice[p], b = lattice[p + 1];
            const c = lattice[p + n], d = lattice[p + n + 1];
            let value;

            if ((ix + iy) & 1) {
              value = fx + fy < 1
                ? a + (b - a) * fx + (c - a) * fy
                : d + (c - d) * (1 - fx) + (b - d) * (1 - fy);
            } else {
              value = fx > fy
                ? a + (b - a) * fx + (d - b) * fy
                : a + (c - a) * fy + (d - c) * fx;
            }

            field[y * w + x] += value;
          }
        }
      }

      for (let i = 0; i < field.length; i++) {
        const v = 128 + field[i] + (random() - 0.5) * 3;
        const p = i * 4;
        data[p] = data[p + 1] = data[p + 2] = v;
        data[p + 3] = 255;
      }

      g.putImageData(image, 0, 0);

      // Compression creases and seams in the thermal blankets.
      for (let i = 0; i < 350; i++) {
        const x = random() * w, y = random() * h;
        const angle = random() * TAU;
        const len = 12 + random() * 95;

        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(
          x + Math.cos(angle) * len * 0.55 + (random() - 0.5) * 9,
          y + Math.sin(angle) * len * 0.55 + (random() - 0.5) * 9
        );
        g.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
        g.strokeStyle = random() > 0.5
          ? 'rgba(255,255,255,0.16)'
          : 'rgba(0,0,0,0.15)';
        g.lineWidth = 0.7 + random() * 2;
        g.stroke();
      }
    }, false);
  }

  function machinedTexture() {
    return picture(1024, 1024, (g, w, h) => {
      g.fillStyle = '#b8bdc0';
      g.fillRect(0, 0, w, h);

      for (let i = 0; i < 10000; i++) {
        const shade = 115 + Math.floor(random() * 125);
        g.fillStyle = `rgba(${shade},${shade},${shade},0.09)`;
        g.fillRect(random() * w, random() * h, random() * 180, 0.7);
      }

      for (let i = 0; i < 85; i++) {
        g.fillStyle = 'rgba(75,82,89,0.12)';
        g.fillRect(random() * w, random() * h, 1 + random() * 35, 0.8);
      }
    });
  }

  function buildCraft() {
    craft = new T.Group();
    scene.add(craft);

    const standard = (color, metalness, roughness, options = {}) =>
      new T.MeshStandardMaterial({ color, metalness, roughness, ...options });

    const bump = foilBump();
    const metalMap = machinedTexture();

    const aluminium = standard(0xe2e5e6, 0.83, 0.29, { map: metalMap });
    const brightMetal = standard(0xd7dce0, 0.91, 0.21);
    const titanium = standard(0x777f87, 0.82, 0.37);
    const graphite = standard(0x242a30, 0.48, 0.55);
    const black = standard(0x0b0f14, 0.22, 0.66);
    const ceramic = standard(0xc4c6bf, 0.13, 0.65);
    const copper = standard(0xa36938, 0.81, 0.32);
    const wire = standard(0x15191c, 0.18, 0.58);
    const lens = standard(0x101c29, 0.54, 0.09);
    const nozzle = standard(0x49494a, 0.87, 0.33);

    const gold = standard(0xd1a04e, 0.88, 0.31, {
      bumpMap: bump,
      bumpScale: 0.038
    });

    const foil = standard(0xc7c9c8, 0.91, 0.32, {
      bumpMap: bump,
      bumpScale: 0.032
    });

    const cells = standard(0xffffff, 0.38, 0.23, {
      map: solarTexture(),
      envMapIntensity: 0.74
    });

    const cellBack = standard(0xffffff, 0.54, 0.48, {
      map: solarBackTexture()
    });

    const antenna = standard(0xffffff, 0.20, 0.53, {
      map: antennaTexture()
    });

    const dishMetal = standard(0xc8cdd0, 0.77, 0.34, {
      side: T.DoubleSide
    });

    // All components are fixed relative to the spacecraft. Bake their
    // transforms into one indexed geometry per material to limit draw calls.
    const batches = new Map();
    const V = (x, y, z) => new T.Vector3(x, y, z);
    const matrix = new T.Matrix4();
    const normalMatrix = new T.Matrix3();
    const position = new T.Vector3();
    const normal = new T.Vector3();
    const scale = V(1, 1, 1);
    const identity = new T.Quaternion();

    function add(geometry, material, x = 0, y = 0, z = 0, rotation) {
      let batch = batches.get(material);

      if (!batch) {
        batch = { positions: [], normals: [], uvs: [], indices: [] };
        batches.set(material, batch);
      }

      const p = geometry.getAttribute('position');
      const n = geometry.getAttribute('normal');
      const uv = geometry.getAttribute('uv');
      const index = geometry.getIndex();
      const offset = batch.positions.length / 3;

      matrix.compose(V(x, y, z), rotation || identity, scale);
      normalMatrix.getNormalMatrix(matrix);

      for (let i = 0; i < p.count; i++) {
        position.fromBufferAttribute(p, i).applyMatrix4(matrix);
        normal.fromBufferAttribute(n, i).applyMatrix3(normalMatrix).normalize();

        batch.positions.push(position.x, position.y, position.z);
        batch.normals.push(normal.x, normal.y, normal.z);
        batch.uvs.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
      }

      if (index) {
        for (let i = 0; i < index.count; i++) {
          batch.indices.push(offset + index.getX(i));
        }
      } else {
        for (let i = 0; i < p.count; i++) {
          batch.indices.push(offset + i);
        }
      }

      geometry.dispose();
    }

    function block(w, h, d, material, x, y, z, rotation) {
      add(new T.BoxGeometry(w, h, d), material, x, y, z, rotation);
    }

    function plate(w, d, material, x, y, z, underside = false) {
      const q = new T.Quaternion().setFromAxisAngle(
        V(1, 0, 0), underside ? PI / 2 : -PI / 2
      );
      add(new T.PlaneGeometry(w, d), material, x, y, z, q);
    }

    function rod(a, b, radius, material, segments = 8, endRadius = radius) {
      const direction = b.clone().sub(a);
      const length = direction.length();
      if (length < 0.00001) return;

      const centre = a.clone().add(b).multiplyScalar(0.5);
      const q = new T.Quaternion().setFromUnitVectors(
        V(0, 1, 0), direction.normalize()
      );

      add(
        new T.CylinderGeometry(endRadius, radius, length, segments, 1),
        material, centre.x, centre.y, centre.z, q
      );
    }

    function cable(points, radius, material = wire, segments = 12) {
      const curve = new T.CatmullRomCurve3(
        points.map(p => V(p[0], p[1], p[2]))
      );
      add(new T.TubeGeometry(curve, segments, radius, 5, false), material);
    }

    function ring(x, y, z, radius, thickness, material, axis = V(0, 1, 0)) {
      const q = new T.Quaternion().setFromUnitVectors(
        V(0, 0, 1), axis.clone().normalize()
      );

      add(
        new T.TorusGeometry(radius, thickness, 5, 20),
        material, x, y, z, q
      );
    }

    // Thin structural bus, perimeter extrusions and thermal isolation.
    block(2.94, 0.185, 2.27, titanium, 0, 0, 0);
    block(2.87, 0.043, 2.20, graphite, 0, 0.111, 0);
    block(2.91, 0.032, 2.23, aluminium, 0, -0.108, 0);
    block(2.79, 0.025, 2.12, foil, 0, 0.143, 0);

    for (const s of [-1, 1]) {
      block(2.98, 0.085, 0.054, aluminium, 0, 0.055, s * 1.131);
      block(2.96, 0.038, 0.043, brightMetal, 0, -0.086, s * 1.135);
      block(0.052, 0.088, 2.19, aluminium, s * 1.462, 0.048, 0);

      for (let i = 0; i < 10; i++) {
        const x = -1.305 + i * 0.29;
        block(0.243, 0.083, 0.012, graphite, x, -0.014, s * 1.141);
        block(0.21, 0.012, 0.014, titanium, x, 0.008, s * 1.149);
      }

      for (const x of [-1.37, -0.74, 0, 0.74, 1.37]) {
        block(0.046, 0.176, 0.025, brightMetal, x, 0, s * 1.155);
      }

      for (const z of [-0.97, -0.53, 0.53, 0.97]) {
        block(0.024, 0.13, 0.11, graphite, s * 1.49, 0, z);
      }
    }

    // Earth-facing direct-to-cell phased-array apertures.
    for (const s of [-1, 1]) {
      const x = s * 0.709;

      block(1.373, 0.043, 2.106, graphite, x, -0.144, 0);
      block(1.334, 0.025, 2.066, aluminium, x, -0.174, 0);
      plate(1.302, 2.035, antenna, x, -0.1875, 0, true);

      for (const edge of [-1, 1]) {
        block(0.015, 0.016, 2.054, brightMetal,
          x + edge * 0.66, -0.184, 0);
        block(1.335, 0.016, 0.016, brightMetal,
          x, -0.184, edge * 1.028);
      }

      for (const z of [-0.68, 0, 0.68]) {
        block(1.30, 0.004, 0.009, titanium, x, -0.190, z);
      }
    }

    block(0.043, 0.045, 2.17, aluminium, 0, -0.155, 0);

    for (const s of [-1, 1]) {
      for (const z of [-1.085, 1.085]) {
        block(0.22, 0.026, 0.068, gold, s * 1.22, -0.137, z);
      }
    }

    // Top-side electronics, insulated power equipment and radiator panels.
    block(1.12, 0.138, 0.83, gold, -0.66, 0.218, -0.46);
    block(1.05, 0.024, 0.77, foil, -0.66, 0.297, -0.46);
    block(0.67, 0.12, 0.59, foil, 0.41, 0.209, -0.67);
    block(0.54, 0.135, 0.68, gold, 1.015, 0.216, -0.54);
    block(0.74, 0.091, 0.51, graphite, -0.84, 0.193, 0.38);
    block(0.65, 0.06, 0.43, foil, -0.84, 0.266, 0.38);
    block(0.47, 0.073, 0.47, gold, -0.09, 0.187, 0.61);
    block(0.73, 0.047, 0.58, ceramic, 0.83, 0.172, 0.65);

    for (let i = 0; i < 9; i++) {
      block(0.012, 0.012, 0.54, aluminium,
        0.52 + i * 0.077, 0.201, 0.65);
    }

    for (const x of [-1.11, -0.68, -0.25]) {
      block(0.023, 0.016, 0.78, titanium, x, 0.314, -0.46);
    }

    for (const z of [-0.82, -0.11]) {
      block(1.095, 0.016, 0.022, aluminium, -0.66, 0.313, z);
    }

    for (const x of [0.82, 1.19]) {
      block(0.015, 0.013, 0.65, aluminium, x, 0.29, -0.54);
    }

    // Small connectors and cable harnesses.
    for (let i = 0; i < 5; i++) {
      block(0.079, 0.042, 0.072, i % 2 ? titanium : copper,
        -1.04 + i * 0.105, 0.194, 0.765);
    }

    cable([
      [-1.36, 0.155, -0.74], [-1.29, 0.20, -0.15],
      [-1.22, 0.226, 0.02], [-0.65, 0.226, 0.04],
      [-0.45, 0.208, 0.32]
    ], 0.018);

    cable([
      [-1.35, 0.16, -0.82], [-1.32, 0.21, -0.12],
      [-1.21, 0.232, 0.055], [-0.62, 0.232, 0.077],
      [-0.47, 0.21, 0.38]
    ], 0.009, copper);

    cable([
      [1.38, 0.17, -0.73], [1.33, 0.195, 0.03],
      [1.21, 0.206, 0.18], [0.34, 0.204, 0.21],
      [0.18, 0.23, 0.53]
    ], 0.017);

    cable([
      [-0.13, 0.306, -0.52], [0.015, 0.335, -0.47],
      [0.12, 0.30, -0.33], [0.48, 0.278, -0.33],
      [0.78, 0.247, -0.42]
    ], 0.013, graphite);

    // Hall-effect thrusters with recessed discharge chambers.
    function thruster(x, y, z, direction) {
      const axis = direction.clone().normalize();
      const origin = V(x, y, z);
      const at = d => origin.clone().addScaledVector(axis, d);

      rod(at(0), at(0.105), 0.114, titanium, 16, 0.102);
      rod(at(0.105), at(0.147), 0.105, nozzle, 16, 0.126);
      rod(at(0.147), at(0.155), 0.113, black, 16);
      rod(at(0.155), at(0.164), 0.055, titanium, 12);

      const rim = at(0.156);
      ring(rim.x, rim.y, rim.z, 0.115, 0.012, brightMetal, axis);

      const chamber = at(0.16);
      ring(chamber.x, chamber.y, chamber.z, 0.079, 0.009, ceramic, axis);
    }

    for (const s of [-1, 1]) {
      block(0.32, 0.128, 0.22, graphite, s * 1.076, 0.17, -1.015);
      thruster(s * 1.076, 0.187, -1.075, V(s * 0.12, 0.16, -1));
    }

    // Baffled optical star trackers.
    function tracker(x, z, direction) {
      const axis = direction.clone().normalize();
      const base = V(x, 0.218, z);
      const at = d => base.clone().addScaledVector(axis, d);

      block(0.188, 0.125, 0.18, graphite, x, 0.20, z);
      rod(at(0), at(0.102), 0.071, titanium, 12);
      rod(at(0.102), at(0.209), 0.071, black, 12, 0.098);
      rod(at(0.209), at(0.213), 0.081, lens, 12);

      const lip = at(0.213);
      ring(lip.x, lip.y, lip.z, 0.091, 0.006, titanium, axis);
    }

    tracker(-1.24, 0.885, V(-0.48, 1, 0.48));
    tracker(1.264, 0.185, V(0.63, 1, -0.21));

    // Shallow paraboloids with three feed supports.
    function dish(x, y, z, radius, direction) {
      const axis = direction.clone().normalize();
      const orientation = new T.Quaternion().setFromUnitVectors(
        V(0, 1, 0), axis
      );
      const origin = V(x, y, z);

      const local = (a, b, c) =>
        V(a, b, c).applyQuaternion(orientation).add(origin);

      const depth = radius * 0.32;
      const profile = [];

      for (let i = 0; i <= 8; i++) {
        const f = i / 8;
        profile.push(new T.Vector2(radius * f, depth * f * f));
      }

      rod(V(x, 0.154, z), origin, radius * 0.19, graphite, 10);
      rod(local(0, -0.033, 0), local(0, 0.013, 0),
        radius * 0.33, aluminium, 12);

      add(
        new T.LatheGeometry(profile, 28),
        dishMetal, x, y, z, orientation
      );

      const rim = local(0, depth, 0);
      ring(rim.x, rim.y, rim.z, radius, 0.006, brightMetal, axis);

      const focus = radius * radius / (4 * depth);
      const feed = local(0, focus, 0);

      for (let i = 0; i < 3; i++) {
        const a = i * TAU / 3;
        rod(
          local(Math.cos(a) * radius * 0.88, depth * 0.78,
            Math.sin(a) * radius * 0.88),
          feed, 0.0045, titanium, 5
        );
      }

      rod(local(0, focus - 0.016, 0), local(0, focus + 0.015, 0),
        0.022, gold, 8);
    }

    dish(0.43, 0.295, -0.035, 0.267, V(0.28, 1, 0.20));
    dish(-0.30, 0.273, 0.32, 0.174, V(-0.34, 1, 0.26));

    // Two articulated, segmented solar wings.
    const root = 2.025;
    const section = 1.045;
    const gap = 0.027;
    const count = 5;
    const depth = 2.015;
    const wingY = 0.029;
    const tip = root + count * section + (count - 1) * gap;

    for (const s of [-1, 1]) {
      // Root bearing, drive housing and triangulated yoke booms.
      rod(V(s * 1.435, 0, 0), V(s * 1.727, 0, 0),
        0.119, graphite, 16);
      rod(V(s * 1.525, 0, 0), V(s * 1.585, 0, 0),
        0.135, aluminium, 16);
      rod(V(s * 1.685, 0, 0), V(s * 1.765, 0, 0),
        0.115, brightMetal, 16);

      for (const edge of [-1, 1]) {
        rod(
          V(s * 1.69, 0.018, edge * 0.066),
          V(s * (root + 0.025), wingY, edge * 0.716),
          0.028, aluminium
        );

        rod(
          V(s * 1.505, -0.032, edge * 0.42),
          V(s * 1.94, wingY, edge * 0.65),
          0.014, titanium
        );

        rod(
          V(s * 1.79, wingY, edge * 0.258),
          V(s * root, wingY, edge * 0.258),
          0.016, titanium
        );

        block(0.097, 0.092, 0.155, graphite,
          s * (root - 0.02), wingY, edge * 0.72);

        cable([
          [s * 1.46, 0.085, edge * 0.148],
          [s * 1.66, 0.143, edge * 0.18],
          [s * 1.81, 0.087, edge * 0.36],
          [s * 1.97, 0.072, edge * 0.66],
          [s * 2.09, 0.052, edge * 0.72]
        ], 0.012, edge === 1 ? wire : copper, 10);
      }

      block(0.044, 0.06, depth + 0.044, aluminium,
        s * root, wingY, 0);

      for (let i = 0; i < count; i++) {
        const begin = root + i * (section + gap);
        const middle = begin + section * 0.5;
        const x = s * middle;

        // Carbon-composite substrate with distinct front and rear skins.
        block(section, 0.021, depth, graphite, x, wingY, 0);
        plate(section - 0.023, depth - 0.036, cells,
          x, wingY + 0.0115, 0);
        plate(section - 0.023, depth - 0.036, cellBack,
          x, wingY - 0.0115, 0, true);

        for (const edge of [-1, 1]) {
          block(section + 0.009, 0.035, 0.019, aluminium,
            x, wingY, edge * (depth * 0.5 + 0.002));

          block(0.014, 0.034, depth, titanium,
            s * (middle + edge * (section * 0.5 - 0.006)),
            wingY, 0);
        }

        // Rear stiffener and electrical trunk lines.
        block(0.022, 0.016, depth - 0.046, titanium,
          x, wingY - 0.020, 0);

        for (const edge of [-1, 1]) {
          block(section - 0.024, 0.009, 0.012, titanium,
            x, wingY - 0.015, edge * 0.801);
        }

        if (i < count - 1) {
          const hingeX = s * (begin + section + gap * 0.5);

          for (const z of [-0.84, 0, 0.84]) {
            rod(V(hingeX, wingY, z - 0.071),
              V(hingeX, wingY, z + 0.071),
              0.026, brightMetal, 8);

            rod(V(hingeX, wingY, z - 0.022),
              V(hingeX, wingY, z + 0.022),
              0.031, graphite, 8);
          }

          cable([
            [hingeX - 0.045, wingY - 0.016, 0.73],
            [hingeX, wingY - 0.051, 0.73],
            [hingeX + 0.045, wingY - 0.016, 0.73]
          ], 0.007, copper, 5);
        }
      }

      block(0.026, 0.041, depth + 0.03, aluminium,
        s * tip, wingY, 0);
    }

    for (const [material, batch] of batches) {
      const geometry = new T.BufferGeometry();

      geometry.setAttribute('position',
        new T.Float32BufferAttribute(batch.positions, 3));
      geometry.setAttribute('normal',
        new T.Float32BufferAttribute(batch.normals, 3));
      geometry.setAttribute('uv',
        new T.Float32BufferAttribute(batch.uvs, 2));
      geometry.setIndex(batch.indices);
      geometry.computeBoundingSphere();

      const mesh = new T.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      craft.add(mesh);
    }

    // Conservative component bounds for exact perspective framing.
    function envelope(x0, x1, y0, y1, z0, z1) {
      for (const x of [x0, x1]) {
        for (const y of [y0, y1]) {
          for (const z of [z0, z1]) {
            bounds.push(V(x, y, z));
          }
        }
      }
    }

    envelope(-1.57, 1.57, -0.225, 0.64, -1.34, 1.25);
    envelope(-2.10, 2.10, -0.155, 0.175, -1.055, 1.055);
    envelope(-tip - 0.035, -root, -0.065, 0.095, -1.045, 1.045);
    envelope(root, tip + 0.035, -0.065, 0.095, -1.045, 1.045);
  }

  // the other kinds of satellite, each drawn the first time it is wanted
  const models = {};
  let wanted = 'starlink';
  function use(key) {
    wanted = key;
    if (!models.starlink) return;
    if (!models[key]) {
      const group = window.satKinds(T, key);
      scene.add(group);
      group.updateMatrixWorld(true);
      const b = new T.Box3().setFromObject(group), corners = [];
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) corners.push(new T.Vector3(x, y, z));
      models[key] = { group, bounds: corners };
    }
    for (const m of Object.values(models)) m.group.visible = m === models[key];
    craft = models[key].group;
    bounds = models[key].bounds;
  }

  function build() {
    R = new T.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'low-power'
    });

    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    R.setClearColor(0x000000, 0);

    if ('outputColorSpace' in R && T.SRGBColorSpace !== undefined) {
      R.outputColorSpace = T.SRGBColorSpace;
    } else if ('outputEncoding' in R && T.sRGBEncoding !== undefined) {
      R.outputEncoding = T.sRGBEncoding;
    }

    R.toneMapping = T.ACESFilmicToneMapping;
    R.toneMappingExposure = 1.75;

    R.shadowMap.enabled = true;
    R.shadowMap.type = T.PCFShadowMap;

    anisotropy = Math.min(16, R.capabilities.getMaxAnisotropy());

    R.domElement.style.display = 'block';
    R.domElement.style.width = '100%';
    R.domElement.style.height = '100%';
    view.append(R.domElement);

    scene = new T.Scene();
    scene.background = null;   // see-through, so the page's space shows behind the satellite

    environment = makeEnvironment();
    scene.environment = environment.texture;

    cam = new T.PerspectiveCamera(32, 1, 0.1, 90);
    cam.position.set(0, 0, 24);
    cam.lookAt(0, 0, 0);

    // Older revisions apply a different direct-light normalization.
    const legacyLights =
      ('useLegacyLights' in R && R.useLegacyLights === true) ||
      (!('useLegacyLights' in R) &&
        'physicallyCorrectLights' in R && !R.physicallyCorrectLights);

    const lightScale = legacyLights ? 1 / PI : 1;

    const sun = lamp = new T.DirectionalLight(0xfff3e3, 3.65 * lightScale);
    sun.position.set(-5.2, 8.8, 7.4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -8.5;
    sun.shadow.camera.right = 8.5;
    sun.shadow.camera.top = 8.5;
    sun.shadow.camera.bottom = -8.5;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 26;
    sun.shadow.bias = -0.00018;
    sun.shadow.normalBias = 0.009;
    sun.shadow.radius = 1;
    sun.shadow.camera.updateProjectionMatrix();
    scene.add(sun);
    scene.add(sun.target);

    // Broad, cool indirect fill keeps the unlit face legible.
    const fill = new T.HemisphereLight(
      0xc5d9fa, 0x687994, 0.38 * lightScale
    );
    fill.position.set(-0.4, 0.35, 1);
    scene.add(fill);

    buildCraft();
    models.starlink = { group: craft, bounds };
    use(wanted);

    observer = new ResizeObserver(size);
    observer.observe(view);
  }

  function size() {
    if (!R) return;

    const w = view.clientWidth;
    const h = view.clientHeight;
    if (!w || !h) return;

    const ratio = Math.min(window.devicePixelRatio || 1, 2);

    if (R.getPixelRatio() !== ratio) {
      R.setPixelRatio(ratio);
    }

    width = w;
    height = h;

    R.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  }

  const projected = { x: 0, y: 0, z: 0 };

  function frameCraft(t) {
    // Roll around the long axis to reveal both equipment and antenna
    // faces. A restrained yaw preserves the span throughout the turn.
    const roll = 0.94 + t * 0.105;
    const yaw = 0.24 + Math.sin(t * 0.081 + 0.4) * 0.20;
    const tilt = 0.665 + Math.sin(t * 0.055) * 0.105;

    craft.rotation.set(roll, yaw, tilt, 'ZYX');
    craft.updateMatrix();

    const m = craft.matrix.elements;
    const distance = cam.position.z;

    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;

    // Project the corners of each component envelope before selecting
    // the frustum. Perspective extrema occur at these corners.
    for (const p of bounds) {
      projected.x = m[0] * p.x + m[4] * p.y + m[8] * p.z;
      projected.y = m[1] * p.x + m[5] * p.y + m[9] * p.z;
      projected.z = m[2] * p.x + m[6] * p.y + m[10] * p.z;

      const invDepth = 1 / (distance - projected.z);
      const x = projected.x * invDepth;
      const y = projected.y * invDepth;

      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }

    const centreX = (minX + maxX) * 0.5;
    const centreY = (minY + maxY) * 0.5;
    const spanX = (maxX - minX) * 0.5 / cam.aspect;
    const spanY = (maxY - minY) * 0.5;

    // Smooth maximum avoids a visible zoom-rate change when the limiting
    // dimension switches between the width and height of the dashboard.
    const difference = spanX - spanY;
    const half = (
      spanX + spanY + Math.sqrt(difference * difference + 0.000025)
    ) * 0.5 / 0.925;

    cam.fov = 2 * Math.atan(half) * 180 / PI;
    cam.updateProjectionMatrix();

    // Off-axis perspective centres the silhouette without moving the
    // spacecraft, preserving the lighting and shadow coordinates.
    const projection = cam.projectionMatrix.elements;
    projection[8] = centreX / (half * cam.aspect);
    projection[9] = centreY / half;

    if (cam.projectionMatrixInverse) {
      if (typeof cam.projectionMatrixInverse.invert === 'function') {
        cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      } else if (typeof cam.projectionMatrixInverse.getInverse === 'function') {
        cam.projectionMatrixInverse.getInverse(cam.projectionMatrix);
      }
    }
  }

  let lamp;
  function frame(t) {
    if (window.sunSide && lamp) lamp.position.set(window.sunSide.x * 9, -window.sunSide.y * 9, 4);   // lit from where the sun is
    raf = 0;

    if (!document.body.classList.contains('full')) {
      lastTime = 0;
      return;
    }

    if (lastTime) {
      elapsed += Math.min((t - lastTime) / 1000, 0.1);
    }
    lastTime = t;

    if (width && height) {
      frameCraft(elapsed);
      R.render(scene, cam);
    }

    raf = requestAnimationFrame(frame);
  }

  window[api] = {
    show() {
      try {
        if (!R) build();
        size();
        if (!raf) raf = requestAnimationFrame(frame);
      } catch {
        box.style.display = 'none';
      }
    },

    heard(h) {
      try { use(h?.key || 'starlink'); } catch { use('starlink'); }
      box.querySelector('b').textContent =
        h ? h.name : 'Nothing heard yet';

      box.querySelector('small').textContent = h && h.note ? h.note : h && h.at
        ? new Date(h.at).toLocaleTimeString('en-GB', {
            timeZone: 'Europe/London',
            hour: '2-digit',
            minute: '2-digit'
          })
        : '';
    }
  };
};
makeSat('sat', 'satBox');
makeSat('sat2', 'overBox');
