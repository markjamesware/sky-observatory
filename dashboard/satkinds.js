// satkinds.js
(function () {
  "use strict";

  const libraries = new WeakMap();

  function library(T) {
    if (libraries.has(T)) return libraries.get(T);

    let seed = 173921;
    function rnd() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    const textures = {};
    const materials = {};

    function canvas(name, w, h, draw, data) {
      if (textures[name]) return textures[name];

      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      draw(c.getContext("2d"), w, h);

      const t = new T.CanvasTexture(c);
      t.anisotropy = 8;
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.magFilter = T.LinearFilter;
      t.minFilter = T.LinearMipmapLinearFilter;
      t.generateMipmaps = true;

      if (!data) {
        if (T.SRGBColorSpace !== undefined) t.colorSpace = T.SRGBColorSpace;
        else if (T.sRGBEncoding !== undefined) t.encoding = T.sRGBEncoding;
      }

      textures[name] = t;
      return t;
    }

    function material(name, color, metalness, roughness, options) {
      if (!materials[name]) {
        materials[name] = new T.MeshStandardMaterial(
          Object.assign({ color, metalness, roughness }, options || {})
        );
      }
      return materials[name];
    }

    function solarTexture(name, palette, nx, ny) {
      return canvas(name, 1024, 1024, (c, w, h) => {
        c.fillStyle = palette[0];
        c.fillRect(0, 0, w, h);

        const dx = w / nx;
        const dy = h / ny;

        for (let j = 0; j < ny; j++) {
          for (let i = 0; i < nx; i++) {
            const x = i * dx;
            const y = j * dy;
            const g = c.createLinearGradient(x, y, x + dx, y + dy);

            g.addColorStop(0, palette[1]);
            g.addColorStop(0.48, palette[2]);
            g.addColorStop(1, palette[3]);

            c.fillStyle = g;
            c.fillRect(x + 1.8, y + 1.7, dx - 3.6, dy - 3.4);

            c.fillStyle = `rgba(150,175,220,${rnd() * 0.075})`;
            c.fillRect(x + 2, y + 2, dx - 4, dy - 4);

            c.fillStyle = "rgba(198,205,213,.23)";
            for (let k = 1; k < 12; k++) {
              c.fillRect(x + dx * k / 12, y + 2, 0.65, dy - 4);
            }

            c.fillStyle = "rgba(211,207,180,.62)";
            c.fillRect(x + 2, y + dy * 0.24, dx - 4, 1.1);
            c.fillRect(x + 2, y + dy * 0.76, dx - 4, 1.1);

            c.fillStyle = "rgba(236,219,176,.76)";
            c.fillRect(x + dx * 0.46, y, dx * 0.08, 4);
            c.fillRect(x + dx * 0.46, y + dy - 4, dx * 0.08, 4);
          }
        }

        c.fillStyle = "rgba(185,185,173,.72)";
        for (let i = 0; i <= nx; i += 4) {
          c.fillRect(i * dx - 1.5, 0, 3, h);
        }
        for (let j = 0; j <= ny; j += 6) {
          c.fillRect(0, j * dy - 1.5, w, 3);
        }
      });
    }

    const blueCells = solarTexture(
      "blueCells",
      ["#080e1c", "#172e55", "#223b6b", "#102343"],
      12, 18
    );

    const violetCells = solarTexture(
      "violetCells",
      ["#090e19", "#202546", "#303960", "#141d38"],
      12, 18
    );

    const brownCells = solarTexture(
      "brownCells",
      ["#25160e", "#78401d", "#a8672c", "#633818"],
      12, 24
    );

    const drumCells = solarTexture(
      "drumCells",
      ["#080f17", "#132639", "#203c52", "#101e33"],
      48, 16
    );

    const foilBump = canvas("foilBump", 1024, 1024, (c, w, h) => {
      c.fillStyle = "#808080";
      c.fillRect(0, 0, w, h);

      for (let pass = 0; pass < 3; pass++) {
        const size = [95, 39, 14][pass];
        const cols = Math.ceil(w / size) + 2;
        const rows = Math.ceil(h / size) + 2;
        const points = [];

        for (let j = 0; j <= rows; j++) {
          points[j] = [];
          for (let i = 0; i <= cols; i++) {
            points[j][i] = [
              (i - 1 + rnd() * 0.82) * size,
              (j - 1 + rnd() * 0.82) * size
            ];
          }
        }

        function facet(a, b, d) {
          const v = Math.floor(35 + rnd() * 185);
          c.fillStyle = `rgba(${v},${v},${v},${[0.62, 0.35, 0.19][pass]})`;
          c.beginPath();
          c.moveTo(a[0], a[1]);
          c.lineTo(b[0], b[1]);
          c.lineTo(d[0], d[1]);
          c.closePath();
          c.fill();

          c.strokeStyle = `rgba(255,255,255,${rnd() * 0.22})`;
          c.lineWidth = 0.8 + rnd() * 1.4;
          c.stroke();
        }

        for (let j = 0; j < rows; j++) {
          for (let i = 0; i < cols; i++) {
            const a = points[j][i];
            const b = points[j][i + 1];
            const d = points[j + 1][i];
            const e = points[j + 1][i + 1];
            facet(a, b, e);
            facet(a, e, d);
          }
        }
      }

      for (let i = 0; i < 850; i++) {
        const x = rnd() * w;
        const y = rnd() * h;
        c.strokeStyle = rnd() > 0.5
          ? "rgba(255,255,255,.19)"
          : "rgba(0,0,0,.21)";
        c.lineWidth = 0.5 + rnd() * 1.4;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + (rnd() - 0.5) * 48, y + (rnd() - 0.5) * 48);
        c.stroke();
      }
    }, true);

    const tiles = canvas("antennaTiles", 1024, 1024, (c, w, h) => {
      c.fillStyle = "#34383c";
      c.fillRect(0, 0, w, h);

      const n = 16;
      const d = w / n;

      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const x = i * d;
          const y = j * d;
          const v = Math.floor(157 + rnd() * 23);

          c.fillStyle = `rgb(${v + 7},${v + 5},${v})`;
          c.fillRect(x + 1.5, y + 1.5, d - 3, d - 3);

          c.strokeStyle = "rgba(70,72,72,.47)";
          c.lineWidth = 1.1;
          c.strokeRect(x + 6, y + 6, d - 12, d - 12);

          for (let b = 0; b < 4; b++) {
            for (let a = 0; a < 4; a++) {
              const px = x + 12 + a * 13;
              const py = y + 12 + b * 13;
              c.fillStyle = "rgba(98,96,85,.62)";
              c.fillRect(px, py, 3.2, 3.2);
              c.fillStyle = "rgba(239,230,196,.65)";
              c.fillRect(px, py, 2, 1);
            }
          }
        }
      }
    });

    const radiatorMap = canvas("radiator", 512, 1024, (c, w, h) => {
      c.fillStyle = "#c6c9c9";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 32; i++) {
        c.fillStyle = i % 2 ? "#b8bec0" : "#d0d2d0";
        c.fillRect(i * 16, 0, 14, h);
        c.fillStyle = "#878e90";
        c.fillRect(i * 16, 0, 1, h);
      }
      for (let j = 0; j <= 8; j++) {
        c.fillStyle = "#878d8e";
        c.fillRect(0, j * 128 - 2, w, 4);
      }
    });

    const meshMap = canvas("reflectorMesh", 1024, 1024, (c, w, h) => {
      c.fillStyle = "#000";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "#fff";
      c.lineWidth = 2.7;
      for (let i = -h; i <= w + h; i += 13) {
        c.beginPath();
        c.moveTo(i, 0);
        c.lineTo(i + h * 0.56, h);
        c.moveTo(i, 0);
        c.lineTo(i - h * 0.56, h);
        c.stroke();
      }
    }, true);

    const M = {
      gold: material("gold", 0xc68a32, 0.78, 0.37, {
        bumpMap: foilBump, bumpScale: 0.046
      }),
      amber: material("amber", 0x9e5b20, 0.72, 0.42, {
        bumpMap: foilBump, bumpScale: 0.043
      }),
      paleGold: material("paleGold", 0xd4aa5b, 0.79, 0.35, {
        bumpMap: foilBump, bumpScale: 0.035
      }),
      silverFoil: material("silverFoil", 0xadb1b3, 0.8, 0.39, {
        bumpMap: foilBump, bumpScale: 0.04
      }),
      blackFoil: material("blackFoil", 0x24272c, 0.43, 0.56, {
        bumpMap: foilBump, bumpScale: 0.035
      }),
      white: material("white", 0xd1d2cd, 0.15, 0.55),
      ceramic: material("ceramic", 0xd9d6c9, 0.12, 0.45),
      gray: material("gray", 0x878d90, 0.49, 0.44),
      dark: material("dark", 0x252a31, 0.53, 0.41),
      black: material("black", 0x101419, 0.25, 0.52),
      frame: material("frame", 0x92999d, 0.82, 0.31),
      silver: material("silver", 0xb4babd, 0.82, 0.27),
      brass: material("brass", 0xc59c52, 0.83, 0.29),
      copper: material("copper", 0xa65d32, 0.79, 0.36),
      lens: material("lens", 0x0b2538, 0.72, 0.16),
      blue: material("blue", 0xffffff, 0.36, 0.34, {
        map: blueCells
      }),
      violet: material("violet", 0xffffff, 0.39, 0.36, {
        map: violetCells
      }),
      brown: material("brown", 0xffffff, 0.47, 0.38, {
        map: brownCells
      }),
      drum: material("drum", 0xffffff, 0.46, 0.34, {
        map: drumCells
      }),
      tile: material("tile", 0xffffff, 0.39, 0.46, {
        map: tiles
      }),
      darkTile: material("darkTile", 0x6c737c, 0.48, 0.45, {
        map: tiles
      }),
      radiator: material("radiator", 0xffffff, 0.41, 0.5, {
        map: radiatorMap
      }),
      mesh: material("mesh", 0xb48a45, 0.76, 0.48, {
        alphaMap: meshMap,
        alphaTest: 0.28,
        side: T.DoubleSide
      }),
      dish: material("dish", 0xbfc2bc, 0.42, 0.43, {
        side: T.DoubleSide
      }),
      dishGold: material("dishGold", 0xbb8b43, 0.7, 0.42, {
        side: T.DoubleSide,
        bumpMap: foilBump,
        bumpScale: 0.014
      })
    };

    const geometries = new Map();

    function geometry(id, create) {
      if (!geometries.has(id)) geometries.set(id, create());
      return geometries.get(id);
    }

    const lib = { M, geometry };
    libraries.set(T, lib);
    return lib;
  }

  window.satKinds = function (T, key) {
    const { M, geometry } = library(T);
    const root = new T.Group();
    const craft = new T.Group();
    root.add(craft);

    const PI = Math.PI;
    const TAU = PI * 2;
    const V = (x, y, z) => new T.Vector3(x, y, z);
    const Y = V(0, 1, 0);
    const Z = V(0, 0, 1);

    function group(parent, x = 0, y = 0, z = 0) {
      const o = new T.Group();
      o.position.set(x, y, z);
      parent.add(o);
      return o;
    }

    function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
      const o = new T.Mesh(geo, mat);
      o.position.set(x, y, z);
      o.castShadow = true;
      o.receiveShadow = true;
      parent.add(o);
      return o;
    }

    const unitBox = geometry("box", () => new T.BoxGeometry(1, 1, 1));

    function box(p, x, y, z, w, h, d, m) {
      const o = mesh(p, unitBox, m, x, y, z);
      o.scale.set(w, h, d);
      return o;
    }

    function cylinder(p, x, y, z, r, h, m, axis = "z", n = 20, rt = r) {
      const ratio = rt / r;
      const geo = geometry(
        "cyl:" + n + ":" + ratio,
        () => new T.CylinderGeometry(ratio, 1, 1, n, 1, false)
      );
      const o = mesh(p, geo, m, x, y, z);
      o.scale.set(r, h, r);
      if (axis === "z") o.rotation.x = PI / 2;
      else if (axis === "x") o.rotation.z = -PI / 2;
      return o;
    }

    function rod(p, a, b, r, m, n = 6) {
      const A = V(...a);
      const B = V(...b);
      const dir = B.clone().sub(A);
      const len = dir.length();
      if (len < 0.00001) return null;
      const center = A.add(B).multiplyScalar(0.5);

      const geo = geometry(
        "rod:" + n,
        () => new T.CylinderGeometry(1, 1, 1, n, 1, true)
      );
      const o = mesh(p, geo, m, center.x, center.y, center.z);
      o.scale.set(r, len, r);
      o.quaternion.setFromUnitVectors(Y, dir.normalize());
      return o;
    }

    function beam(p, a, b, width, m) {
      const A = V(...a);
      const B = V(...b);
      const dir = B.clone().sub(A);
      const len = dir.length();
      if (len < 0.00001) return null;
      const center = A.add(B).multiplyScalar(0.5);
      const o = box(p, center.x, center.y, center.z, width, len, width, m);
      o.quaternion.setFromUnitVectors(Y, dir.normalize());
      return o;
    }

    function ring(p, x, y, z, r, tube, m, axis = "z", n = 32) {
      const ratio = tube / r;
      const geo = geometry(
        "ring:" + ratio + ":" + n,
        () => new T.TorusGeometry(1, ratio, 5, n)
      );
      const o = mesh(p, geo, m, x, y, z);
      o.scale.setScalar(r);
      if (axis === "x") o.rotation.y = PI / 2;
      if (axis === "y") o.rotation.x = PI / 2;
      return o;
    }

    function sphere(p, x, y, z, r, m, n = 12) {
      const geo = geometry(
        "sphere:" + n,
        () => new T.SphereGeometry(1, n, 7)
      );
      const o = mesh(p, geo, m, x, y, z);
      o.scale.setScalar(r);
      return o;
    }

    function panel(p, x, y, z, w, h, surface = M.blue, options = {}) {
      const g = group(p, x, y, z);
      const t = options.thickness || 0.038;
      const border = options.border || Math.min(w, h) * 0.018;
      const edge = options.edge || M.frame;
      const back = options.back || M.dark;

      box(g, 0, 0, 0, w, h, t, edge);
      box(
        g, 0, 0, t * 0.53,
        w - border * 2, h - border * 2, t * 0.12, surface
      );
      box(
        g, 0, 0, -t * 0.53,
        w - border * 2, h - border * 2, t * 0.12, back
      );

      if (options.divisions) {
        for (let i = 1; i < options.divisions; i++) {
          box(
            g, 0, h * (i / options.divisions - 0.5), t * 0.63,
            w, border * 0.55, t * 0.18, edge
          );
        }
      }

      if (options.spar) {
        box(g, 0, 0, -t * 0.8, w, border * 1.8, t * 0.65, edge);
      }
      return g;
    }

    function wing(p, side, start, y, z, count, width, height, options = {}) {
      const g = group(p, 0, y, z);
      const gap = options.gap === undefined ? 0.055 : options.gap;
      const surface = options.surface || M.blue;
      const rootX = options.root === undefined ? start - 0.52 : options.root;

      cylinder(
        g, side * (start + rootX) / 2, 0, 0,
        0.054, start - rootX + 0.07, M.silver, "x", 12
      );
      cylinder(g, side * rootX, 0, 0, 0.115, 0.18, M.dark, "x", 16);
      cylinder(g, side * (rootX + 0.1), 0, 0, 0.085, 0.09, M.brass, "x", 12);

      for (const s of [-1, 1]) {
        rod(
          g,
          [side * (rootX + 0.08), 0, 0],
          [side * start, s * height * 0.32, -0.015],
          0.019, M.frame
        );
      }

      for (let i = 0; i < count; i++) {
        const x = side * (start + width / 2 + i * (width + gap));
        panel(g, x, 0, 0, width, height, surface, {
          edge: options.edge || M.frame,
          back: options.back || M.dark,
          divisions: options.divisions || 2,
          spar: true,
          thickness: options.thickness || 0.036
        });

        if (i > 0) {
          const hingeX = side * (start + i * (width + gap) - gap / 2);
          for (const s of [-1, 1]) {
            cylinder(
              g, hingeX, height * 0.32 * s, 0,
              0.031, 0.145, M.silver, "y", 8
            );
          }
        }
      }

      g.rotation.x = options.tilt || 0;
      return g;
    }

    function wings(p, start, y, z, count, width, height, options) {
      for (const s of [-1, 1]) {
        wing(p, s, start, y, z, count, width, height, options);
      }
    }

    function bus(p, w, h, d, foil, options = {}) {
      const g = group(p);
      box(g, 0, 0, 0, w, h, d, foil);

      const frame = options.frame || M.frame;
      const rail = Math.min(w, h, d) * 0.025;

      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          box(g, sx * w / 2, sy * h / 2, 0, rail, rail, d + rail, frame);
        }
      }

      for (const sz of [-1, 1]) {
        for (const sy of [-1, 1]) {
          box(g, 0, sy * h / 2, sz * d / 2, w, rail, rail, frame);
        }
        for (const sx of [-1, 1]) {
          box(g, sx * w / 2, 0, sz * d / 2, rail, h, rail, frame);
        }
      }

      if (options.seams !== false) {
        for (const sx of [-1, 1]) {
          box(g, sx * (w / 2 + 0.004), 0, 0, 0.012, h, 0.018, M.brass);
          box(g, sx * (w / 2 + 0.005), 0, 0, 0.012, 0.018, d, M.brass);
        }
        for (const sy of [-1, 1]) {
          box(g, 0, sy * (h / 2 + 0.005), 0, 0.018, 0.012, d, M.brass);
        }
      }
      return g;
    }

    function thrusters(p, w, h, z, r = 0.08) {
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          const x = sx * w / 2;
          const y = sy * h / 2;
          cylinder(p, x, y, z, r * 0.62, r * 1.5, M.gray, "z", 10, r);
          cylinder(p, x, y, z + r * 0.78, r * 0.8, r * 0.08, M.black, "z", 10);
        }
      }
    }

    function instrument(p, x, y, z, r, depth, direction) {
      const g = group(p, x, y, z);

      cylinder(g, 0, 0, depth * 0.4, r, depth * 0.8, M.dark, "z", 24);
      cylinder(g, 0, 0, depth * 0.82, r * 1.04, depth * 0.14, M.silver, "z", 24);
      cylinder(g, 0, 0, depth * 0.91, r * 0.89, depth * 0.05, M.black, "z", 24);
      cylinder(g, 0, 0, depth * 0.94, r * 0.73, depth * 0.03, M.lens, "z", 24);
      ring(g, 0, 0, depth * 0.95, r * 0.79, r * 0.022, M.gray, "z", 24);

      if (direction) {
        g.quaternion.setFromUnitVectors(Z, V(...direction).normalize());
      }
      return g;
    }

    function helix(p, x, y, z, r, height, turns = 2.5, wire = 0.009) {
      const g = group(p, x, y, z);
      const ident = ["helix", r, height, turns, wire].join(":");

      const geo = geometry(ident, () => {
        const points = [];
        const steps = Math.ceil(turns * 13);

        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const a = TAU * turns * t;
          points.push(V(Math.cos(a) * r, Math.sin(a) * r, height * t));
        }

        const path = new T.CatmullRomCurve3(points);
        return new T.TubeGeometry(path, steps, wire, 4, false);
      });

      cylinder(g, 0, 0, 0.015, r * 1.34, 0.03, M.gray, "z", 12);
      cylinder(g, 0, 0, 0.035, r * 1.12, 0.022, M.ceramic, "z", 12);
      cylinder(g, 0, 0, height * 0.5 + 0.04, r * 0.19, height, M.ceramic, "z", 6);
      mesh(g, geo, M.brass, 0, 0, 0.048);

      return g;
    }

    function helixCircle(p, count, radius, z, r, height, offset = 0) {
      for (let i = 0; i < count; i++) {
        const a = i * TAU / count + offset;
        helix(p, Math.cos(a) * radius, Math.sin(a) * radius, z, r, height);
      }
    }

    function patchCircle(p, count, radius, z, r, h, mat = M.ceramic, offset = 0) {
      for (let i = 0; i < count; i++) {
        const a = i * TAU / count + offset;
        const x = Math.cos(a) * radius;
        const y = Math.sin(a) * radius;
        cylinder(p, x, y, z, r, h, M.gray, "z", 12);
        cylinder(p, x, y, z + h * 0.54, r * 0.89, h * 0.12, mat, "z", 12);
      }
    }

    function paraboloid(p, x, y, z, radius, depth, mat, n = 32, rows = 6) {
      const g = group(p, x, y, z);
      const ratio = depth / radius;

      const geo = geometry(["dish", ratio, n, rows].join(":"), () => {
        const pos = [];
        const uv = [];
        const index = [];

        for (let j = 0; j <= rows; j++) {
          const r = j / rows;
          for (let i = 0; i <= n; i++) {
            const a = TAU * i / n;
            const x = r * Math.cos(a);
            const y = r * Math.sin(a);
            pos.push(x, y, ratio * r * r);
            uv.push(x * 0.5 + 0.5, y * 0.5 + 0.5);
          }
        }

        for (let j = 0; j < rows; j++) {
          for (let i = 0; i < n; i++) {
            const a = j * (n + 1) + i;
            const b = a + n + 1;
            index.push(a, b, b + 1, a, b + 1, a + 1);
          }
        }

        const geo = new T.BufferGeometry();
        geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
        geo.setIndex(index);
        geo.computeVertexNormals();
        return geo;
      });

      mesh(g, geo, mat).scale.setScalar(radius);
      return g;
    }

    function dish(p, x, y, z, r, depth, mat = M.dish, direction) {
      const g = paraboloid(p, x, y, z, r, depth, mat, 28, 5);
      ring(g, 0, 0, depth, r, r * 0.016, M.frame, "z", 28);
      cylinder(g, 0, 0, -r * 0.085, r * 0.17, r * 0.19, M.dark, "z", 12);

      const focus = Math.min(r * 1.15, r * r / (4 * depth));
      for (let i = 0; i < 3; i++) {
        const a = i * TAU / 3;
        rod(
          g,
          [Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82, depth * 0.68],
          [0, 0, focus],
          r * 0.015, M.frame
        );
      }

      cylinder(g, 0, 0, focus, r * 0.086, r * 0.16, M.brass, "z", 10);
      if (direction) {
        g.quaternion.setFromUnitVectors(Z, V(...direction).normalize());
      }
      return g;
    }

    function gps() {
      const p = craft;

      bus(p, 1.66, 1.68, 1.52, M.gold);
      box(p, 0, 0, -0.79, 1.58, 1.59, 0.1, M.amber);
      cylinder(p, 0, 0, -0.92, 0.54, 0.19, M.dark, "z", 32);
      cylinder(p, 0, 0, -1.04, 0.47, 0.08, M.silver, "z", 32);

      for (const s of [-1, 1]) {
        box(p, 0, s * 0.852, -0.08, 1.22, 0.035, 0.87, M.radiator);
        box(p, s * 0.836, 0.29, 0.35, 0.042, 0.5, 0.52, M.amber);
        box(p, s * 0.836, -0.34, -0.29, 0.042, 0.43, 0.63, M.blackFoil);
      }

      wings(p, 1.32, 0, -0.21, 3, 1.25, 1.55, {
        root: 0.86, surface: M.blue, divisions: 3, tilt: -0.09
      });

      cylinder(p, 0, 0, 0.79, 0.805, 0.15, M.paleGold, "z", 12);
      cylinder(p, 0, 0, 0.882, 0.756, 0.065, M.ceramic, "z", 24);
      ring(p, 0, 0, 0.92, 0.722, 0.017, M.brass);

      helixCircle(p, 8, 0.54, 0.922, 0.103, 0.295, PI / 8);
      helixCircle(p, 4, 0.23, 0.922, 0.104, 0.34, PI / 4);

      cylinder(p, 0, 0, 0.99, 0.083, 0.14, M.gray, "z", 12);
      cylinder(p, 0, 0, 1.07, 0.065, 0.03, M.ceramic, "z", 12);

      for (const s of [-1, 1]) {
        box(p, s * 0.677, 0.675, 0.8, 0.21, 0.2, 0.105, M.dark);
        cylinder(p, s * 0.677, 0.675, 0.865, 0.071, 0.04, M.ceramic, "z", 12);
        cylinder(p, s * 0.682, -0.672, 0.87, 0.073, 0.22, M.brass, "z", 12);
      }

      thrusters(p, 1.42, 1.42, -0.84, 0.068);
    }

    function glonass() {
      const p = craft;

      cylinder(p, 0, 0, -0.12, 0.91, 2.14, M.silverFoil, "z", 32);
      cylinder(p, 0, 0, -0.89, 0.94, 0.52, M.white, "z", 32);
      cylinder(p, 0, 0, -1.21, 0.81, 0.19, M.gray, "z", 32);
      cylinder(p, 0, 0, -1.34, 0.55, 0.17, M.dark, "z", 24);

      for (const z of [-1.13, -0.63, 0.24, 0.88]) {
        ring(p, 0, 0, z, 0.914, 0.028, M.frame, "z", 32);
      }

      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12;
        const o = box(
          p, Math.cos(a) * 0.91, Math.sin(a) * 0.91, -0.19,
          0.035, 0.055, 1.62, M.frame
        );
        o.rotation.z = a;
      }

      wings(p, 1.42, 0, -0.37, 3, 1.23, 1.61, {
        root: 0.93, surface: M.violet, divisions: 3, tilt: 0.075
      });

      cylinder(p, 0, 0, 0.99, 0.85, 0.19, M.gold, "z", 24);
      cylinder(p, 0, 0, 1.115, 0.782, 0.076, M.white, "z", 24);
      cylinder(p, 0, 0, 1.205, 0.44, 0.13, M.ceramic, "z", 20);

      helixCircle(p, 8, 0.604, 1.158, 0.083, 0.26, PI / 8);
      helixCircle(p, 4, 0.262, 1.275, 0.094, 0.3, PI / 4);

      cylinder(p, 0, 0, 1.36, 0.115, 0.2, M.white, "z", 16);

      for (const s of [-1, 1]) {
        box(p, 0, s * 0.94, 0.07, 0.59, 0.16, 0.77, M.white);
        box(p, 0, s * 1.035, 0.07, 0.48, 0.035, 0.64, M.radiator);
        rod(p, [0, s * 0.85, -0.79], [0, s * 1.38, -1.12], 0.025, M.silver);
        sphere(p, 0, s * 1.38, -1.12, 0.07, M.white);
      }
    }

    function galileo() {
      const p = craft;

      bus(p, 1.56, 1.37, 1.57, M.blackFoil, { frame: M.silver });
      box(p, 0, 0, 0.808, 1.53, 1.34, 0.085, M.gold);
      box(p, 0, 0, -0.81, 1.48, 1.29, 0.075, M.silverFoil);

      for (const s of [-1, 1]) {
        box(p, s * 0.79, 0, 0, 0.04, 1.21, 1.25, M.gold);
        box(p, 0, s * 0.704, -0.06, 1.31, 0.045, 1.18, M.radiator);
        box(p, s * 0.61, 0.53, 0.867, 0.21, 0.2, 0.085, M.dark);
      }

      wings(p, 1.23, 0, -0.24, 2, 1.91, 1.44, {
        root: 0.82, surface: M.blue, divisions: 3, tilt: -0.12
      });

      const a = group(p, -0.087, 0.01, 0.88);
      cylinder(a, 0, 0, 0.052, 0.563, 0.104, M.gray, "z", 12);
      cylinder(a, 0, 0, 0.127, 0.526, 0.069, M.ceramic, "z", 12);
      patchCircle(a, 8, 0.369, 0.185, 0.107, 0.065, M.white, PI / 8);
      patchCircle(a, 4, 0.157, 0.198, 0.096, 0.08, M.white, PI / 4);

      cylinder(p, 0.57, -0.35, 0.955, 0.143, 0.18, M.gray, "z", 16);
      cylinder(p, 0.57, -0.35, 1.06, 0.13, 0.043, M.ceramic, "z", 16);

      box(p, -0.59, -0.49, 0.93, 0.25, 0.22, 0.14, M.black);
      box(p, -0.59, -0.49, 1.008, 0.214, 0.185, 0.024, M.tile);

      cylinder(p, 0.54, 0.335, 0.96, 0.08, 0.19, M.brass, "z", 12);
      sphere(p, 0.54, 0.335, 1.07, 0.075, M.white);
      thrusters(p, 1.23, 1.06, -0.88, 0.062);
    }

    function beidou() {
      const p = craft;

      bus(p, 1.6, 1.7, 1.46, M.gold);
      box(p, 0, 0, 0.765, 1.55, 1.65, 0.085, M.paleGold);
      box(p, 0, 0, -0.775, 1.5, 1.57, 0.12, M.blackFoil);

      for (const s of [-1, 1]) {
        box(p, 0, s * 0.87, -0.09, 1.24, 0.06, 1.04, M.radiator);
        box(p, s * 0.81, 0.33, -0.06, 0.05, 0.48, 0.85, M.amber);
      }

      wings(p, 1.27, 0, -0.18, 3, 1.27, 1.76, {
        root: 0.83, surface: M.violet, divisions: 3, tilt: 0.09
      });

      const a = group(p, 0, 0.055, 0.82);
      cylinder(a, 0, 0, 0.043, 0.648, 0.086, M.gray, "z", 16);
      cylinder(a, 0, 0, 0.109, 0.603, 0.065, M.ceramic, "z", 16);
      patchCircle(a, 10, 0.458, 0.167, 0.103, 0.065, M.paleGold, PI / 10);
      patchCircle(a, 5, 0.228, 0.189, 0.106, 0.103, M.ceramic);
      cylinder(a, 0, 0, 0.207, 0.098, 0.129, M.white, "z", 12);

      for (const s of [-1, 1]) {
        box(p, s * 0.6, -0.624, 0.867, 0.27, 0.22, 0.117, M.dark);
        box(p, s * 0.6, -0.624, 0.934, 0.23, 0.19, 0.023, M.tile);
        cylinder(p, s * 0.634, 0.651, 0.91, 0.097, 0.196, M.silver, "z", 12);
        cylinder(p, s * 0.634, 0.651, 1.03, 0.077, 0.06, M.ceramic, "z", 12);
      }

      for (let i = 0; i < 3; i++) {
        box(p, (i - 1) * 0.2, -0.71, 0.866, 0.153, 0.11, 0.085, M.black);
      }

      cylinder(p, 0, 0, -0.92, 0.42, 0.21, M.gray, "z", 24);
      cylinder(p, 0, 0, -1.06, 0.29, 0.14, M.dark, "z", 20, 0.37);
    }

    function qzss() {
      const p = craft;

      bus(p, 1.57, 1.95, 1.7, M.gold);
      box(p, 0, 0, -0.91, 1.48, 1.83, 0.16, M.amber);

      for (const s of [-1, 1]) {
        box(p, s * 0.805, 0, -0.06, 0.055, 1.65, 1.32, M.radiator);
        box(p, 0, s * 0.996, -0.13, 1.34, 0.055, 1.17, M.blackFoil);
      }

      wings(p, 1.36, 0, -0.31, 4, 1.5, 1.75, {
        root: 0.82, surface: M.blue, divisions: 3, tilt: -0.1
      });

      cylinder(p, 0, 0.09, 0.91, 0.896, 0.18, M.brass, "z", 16);
      cylinder(p, 0, 0.09, 1.038, 0.854, 0.099, M.ceramic, "z", 24);
      ring(p, 0, 0.09, 1.094, 0.83, 0.024, M.frame);

      const a = group(p, 0, 0.09, 1.09);
      patchCircle(a, 12, 0.665, 0.048, 0.115, 0.096, M.white, PI / 12);
      patchCircle(a, 6, 0.37, 0.092, 0.139, 0.177, M.ceramic);
      cylinder(a, 0, 0, 0.119, 0.176, 0.233, M.white, "z", 20);

      for (const s of [-1, 1]) {
        box(p, s * 0.57, -0.812, 0.936, 0.3, 0.223, 0.16, M.dark);
        box(p, s * 0.57, -0.812, 1.027, 0.264, 0.188, 0.028, M.tile);
        cylinder(p, s * 0.68, 0.863, 0.965, 0.087, 0.21, M.brass, "z", 12);
      }

      cylinder(p, 0, 0, -1.07, 0.56, 0.2, M.gray, "z", 24);
      cylinder(p, 0, 0, -1.24, 0.29, 0.26, M.dark, "z", 20, 0.47);
    }

    function sxm() {
      const p = craft;
      const b = group(p, 0, -0.91, -0.25);

      bus(b, 1.38, 2.02, 1.33, M.gold);
      box(b, 0, 0, 0.69, 1.32, 1.96, 0.095, M.blackFoil);

      for (const s of [-1, 1]) {
        box(b, s * 0.707, 0, -0.025, 0.05, 1.8, 1.09, M.radiator);
        box(b, s * 0.35, -0.63, 0.779, 0.55, 0.56, 0.12, M.gold);
      }

      wings(b, 1.16, -0.24, -0.22, 4, 1.09, 1.46, {
        root: 0.72, surface: M.violet, divisions: 3, tilt: 0.13
      });

      cylinder(b, 0, -1.1, 0, 0.49, 0.26, M.gray, "y", 24);
      cylinder(b, 0, -1.31, 0, 0.33, 0.21, M.dark, "y", 20, 0.48);

      const reflector = group(p, 0.46, 1.88, 0.03);
      reflector.rotation.x = 0.16;
      reflector.rotation.y = -0.21;

      const r = 2.48;
      const d = 0.62;
      const segments = 32;

      paraboloid(reflector, 0, 0, 0, r, d, M.mesh, 64, 12);

      cylinder(reflector, 0, 0, -0.041, 0.185, 0.16, M.brass, "z", 20);
      cylinder(reflector, 0, 0, 0.052, 0.125, 0.085, M.gray, "z", 16);

      for (let i = 0; i < segments; i++) {
        const a = i * TAU / segments;
        const b = (i + 1) * TAU / segments;
        const x = Math.cos(a);
        const y = Math.sin(a);
        const bx = Math.cos(b);
        const by = Math.sin(b);

        rod(
          reflector,
          [x * r, y * r, d],
          [bx * r, by * r, d],
          0.022, M.brass
        );
        rod(
          reflector,
          [x * r, y * r, d - 0.115],
          [bx * r, by * r, d - 0.115],
          0.012, M.brass
        );
        rod(
          reflector,
          [x * r, y * r, d - 0.115],
          [bx * r, by * r, d],
          0.009, M.brass, 5
        );

        for (let j = 0; j < 5; j++) {
          const u = j / 5;
          const v = (j + 1) / 5;
          rod(
            reflector,
            [x * r * u, y * r * u, d * u * u + 0.006],
            [x * r * v, y * r * v, d * v * v + 0.006],
            i % 2 ? 0.006 : 0.012,
            M.brass, 5
          );
        }

        if (i % 4 === 0) {
          rod(
            reflector,
            [0, 0, -0.18],
            [x * r, y * r, d - 0.115],
            0.009, M.gray
          );
        }
      }

      for (const s of [-1, 1]) {
        rod(p, [s * 0.55, -0.13, -0.62], [0.46, 1.88, -0.18], 0.043, M.frame);
        rod(p, [s * 0.57, -0.23, 0.32], [0.46, 1.88, -0.18], 0.027, M.brass);
      }

      const feed = group(b, -0.16, 0.55, 0.8);
      feed.rotation.x = -0.81;
      cylinder(feed, 0, 0, 0.17, 0.17, 0.34, M.dark, "z", 16);
      cylinder(feed, 0, 0, 0.41, 0.14, 0.26, M.brass, "z", 16, 0.29);
      cylinder(feed, 0, 0, 0.55, 0.26, 0.024, M.black, "z", 16);

      dish(b, 0.42, 0.12, 0.84, 0.38, 0.11, M.dish, [0.38, 0.1, 1]);
    }

    function stationModule(p, x, y, z, r, length, axis = "y", mat = M.white) {
      const g = group(p, x, y, z);

      if (axis === "x") g.rotation.z = -PI / 2;
      else if (axis === "z") g.rotation.x = PI / 2;

      const end = length / 2;
      cylinder(g, 0, 0, 0, r, length * 0.78, mat, "y", 16);

      for (const s of [-1, 1]) {
        const cone = cylinder(
          g, 0, s * length * 0.435, 0,
          r, length * 0.09, M.silverFoil, "y", 16, r * 0.74
        );
        if (s < 0) cone.rotation.x = PI;

        cylinder(g, 0, s * (end - length * 0.025), 0, r * 0.73, length * 0.05, M.gray, "y", 16);
        cylinder(g, 0, s * end, 0, r * 0.53, length * 0.04, M.dark, "y", 12);
        cylinder(g, 0, s * length * 0.35, 0, r * 1.022, 0.025, M.frame, "y", 16);
      }

      for (const s of [-1, 1]) {
        box(g, s * r * 0.72, 0, r * 0.725, r * 0.085, length * 0.66, r * 0.07, M.gray);
      }

      return g;
    }

    function truss(p, x1, x2, y, z, width, bays) {
      const a = width / 2;

      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          beam(p, [x1, y + sy * a, z + sz * a], [x2, y + sy * a, z + sz * a], 0.032, M.frame);
        }
      }

      for (let i = 0; i <= bays; i++) {
        const x = x1 + (x2 - x1) * i / bays;

        for (const s of [-1, 1]) {
          beam(p, [x, y - a, z + s * a], [x, y + a, z + s * a], 0.021, M.silver);
          beam(p, [x, y + s * a, z - a], [x, y + s * a, z + a], 0.021, M.frame);
        }

        if (i < bays) {
          const nx = x1 + (x2 - x1) * (i + 1) / bays;
          const flip = i % 2 ? 1 : -1;

          for (const s of [-1, 1]) {
            beam(
              p, [x, y - flip * a, z + s * a],
              [nx, y + flip * a, z + s * a], 0.02, M.frame
            );
          }
        }
      }
    }

    function iss() {
      const p = craft;
      truss(p, -4.72, 4.72, 0, 0, 0.275, 24);

      for (const side of [-1, 1]) {
        for (const pos of [2.92, 4.28]) {
          const x = side * pos;

          box(p, x, 0, 0.016, 0.39, 0.48, 0.41, M.gray);
          cylinder(p, x, 0, 0, 0.217, 0.43, M.frame, "x", 16);
          cylinder(p, x, 0, 0, 0.177, 0.64, M.dark, "y", 12);

          for (const sy of [-1, 1]) {
            const a = group(p, x, 0, 0);
            a.rotation.y = side * 0.135;
            const center = sy * 1.86;

            box(a, 0, center, -0.024, 0.034, 3.19, 0.058, M.silver);

            for (const sx of [-1, 1]) {
              panel(a, sx * 0.246, center, 0, 0.458, 3.02, M.brown, {
                thickness: 0.018,
                border: 0.009,
                edge: M.brass,
                back: M.brown,
                divisions: 8
              });
            }

            for (const k of [0.36, 3.36]) {
              box(a, 0, sy * k, 0.014, 1.015, 0.043, 0.032, M.brass);
            }

            box(a, 0, sy * 0.29, 0, 0.83, 0.1, 0.097, M.gray);
          }
        }

        for (const pos of [1.18, 1.71, 2.24]) {
          const x = side * pos;
          const g = group(p, x, -0.18, -0.12);
          g.rotation.x = 0.37;
          panel(g, 0, -0.8, 0, 0.455, 1.52, M.radiator, {
            edge: M.silver, back: M.white, divisions: 6, thickness: 0.022
          });
          box(g, 0, -0.8, -0.035, 0.03, 1.54, 0.04, M.frame);
          rod(g, [0, 0.12, 0], [0, -0.35, -0.19], 0.024, M.gray);
        }

        for (const pos of [1.08, 1.72, 2.36, 3.55]) {
          box(p, side * pos, 0.02, 0.17, 0.34, 0.32, 0.13, M.white);
          box(p, side * pos, 0.019, 0.244, 0.27, 0.23, 0.021, M.gray);
        }
      }

      stationModule(p, 0, 0.01, 0.31, 0.24, 0.84);
      stationModule(p, 0, 0.74, 0.31, 0.226, 0.73);
      stationModule(p, 0, 1.38, 0.31, 0.219, 0.58);
      stationModule(p, 0, 2.02, 0.31, 0.208, 0.78, "y", M.silverFoil);
      stationModule(p, 0, 2.72, 0.31, 0.19, 0.67, "y", M.white);
      stationModule(p, 0, -0.69, 0.31, 0.232, 0.69);
      stationModule(p, 0, -1.32, 0.31, 0.222, 0.63);
      stationModule(p, -0.61, -0.78, 0.31, 0.212, 0.83, "x");
      stationModule(p, 0.65, -0.79, 0.31, 0.217, 0.94, "x");
      stationModule(p, 0.61, -1.39, 0.31, 0.2, 0.89, "x");
      stationModule(p, -0.55, 0.36, 0.31, 0.174, 0.69, "x", M.silverFoil);
      stationModule(p, 0, 1.36, 0.72, 0.151, 0.49, "z");

      cylinder(p, 0, -1.79, 0.31, 0.153, 0.29, M.gray, "y", 16, 0.207);
      cylinder(p, 0, -1.985, 0.31, 0.126, 0.14, M.black, "y", 12);

      for (const s of [-1, 1]) {
        wing(p, s, 0.34, 2.23, 0.31, 2, 0.54, 0.47, {
          root: 0.18, gap: 0.025, surface: M.violet, divisions: 2,
          thickness: 0.019, tilt: 0.08
        });

        wing(p, s, 0.3, 2.84, 0.3, 1, 0.65, 0.36, {
          root: 0.16, surface: M.blue, divisions: 2, thickness: 0.018
        });
      }

      box(p, 1.31, -0.79, 0.31, 0.54, 0.27, 0.26, M.silverFoil);
      box(p, 1.37, -0.79, 0.47, 0.47, 0.22, 0.07, M.white);

      const arm = [
        [0.39, -0.3, 0.51],
        [0.74, -0.18, 0.95],
        [1.22, 0.16, 0.88],
        [1.51, 0.57, 0.56],
        [1.74, 0.7, 0.41]
      ];

      for (let i = 0; i < arm.length - 1; i++) {
        rod(p, arm[i], arm[i + 1], 0.037, M.white, 8);
        sphere(p, ...arm[i], 0.063, M.gray, 8);
      }

      dish(p, -0.74, 0.23, 0.55, 0.244, 0.067, M.dish, [-0.4, 0.3, 1]);
      dish(p, 0.34, 1.9, 0.53, 0.196, 0.055, M.dish, [0.44, 0.35, 1]);
    }

    function tiangong() {
      const p = craft;

      stationModule(p, 0, -0.73, 0, 0.34, 2.16, "y", M.white);
      stationModule(p, 0, -2.14, 0, 0.411, 1.16, "y", M.silverFoil);
      stationModule(p, 0, 0.62, 0, 0.323, 0.72, "y", M.white);

      sphere(p, 0, 0.97, 0, 0.337, M.white, 16);
      cylinder(p, 0, 0.99, 0.303, 0.218, 0.21, M.gray, "z", 16);
      cylinder(p, 0, 0.99, 0.434, 0.168, 0.074, M.dark, "z", 16);

      for (const s of [-1, 1]) {
        stationModule(p, s * 1.31, 0.95, 0, 0.343, 2.05, "x", M.white);
        stationModule(p, s * 2.67, 0.95, 0, 0.273, 0.73, "x", M.silverFoil);

        cylinder(p, s * 3.12, 0.95, 0, 0.235, 0.27, M.gray, "x", 16);
        cylinder(p, s * 3.32, 0.95, 0, 0.159, 0.23, M.dark, "x", 12);

        box(p, s * 1.53, 0.95, 0.338, 1.06, 0.31, 0.043, M.radiator);
        box(p, s * 0.73, 0.95, 0.32, 0.29, 0.25, 0.067, M.gold);

        const a = group(p, s * 3.14, 0.95, 0);
        a.rotation.z = PI / 2;

        wings(a, 0.42, 0, 0, 3, 1.04, 1.27, {
          root: 0.175,
          surface: M.blue,
          gap: 0.033,
          divisions: 4,
          thickness: 0.023,
          tilt: s * 0.09
        });

        wing(p, s, 3.56, 0.95, 0, 2, 0.76, 0.72, {
          root: 3.29, surface: M.violet, divisions: 3, thickness: 0.022
        });
      }

      cylinder(p, 0, -2.83, 0, 0.325, 0.29, M.gray, "y", 20);
      cylinder(p, 0, -3.02, 0, 0.23, 0.16, M.dark, "y", 16);

      stationModule(p, 0, 1.76, 0, 0.226, 0.99, "y", M.silverFoil);
      cylinder(p, 0, 2.38, 0, 0.21, 0.27, M.white, "y", 16, 0.135);

      for (const s of [-1, 1]) {
        panel(p, s * 0.62, 1.87, 0, 0.7, 0.34, M.violet, {
          edge: M.frame, back: M.dark, thickness: 0.021
        });
        rod(p, [s * 0.17, 1.87, 0], [s * 0.34, 1.87, 0], 0.025, M.frame);
      }

      const arm = [
        [0.27, -1.51, 0.23],
        [0.7, -1.15, 0.58],
        [1.05, -0.16, 0.72],
        [1.49, 0.42, 0.46]
      ];

      for (let i = 0; i < arm.length - 1; i++) {
        rod(p, arm[i], arm[i + 1], 0.045, M.white, 8);
        sphere(p, ...arm[i], 0.072, M.gray, 8);
      }

      dish(p, -0.33, -1.92, 0.3, 0.28, 0.075, M.dish, [-0.6, -0.1, 1]);
      box(p, 0, -0.69, 0.353, 0.36, 0.98, 0.045, M.radiator);
    }

    function meteosat() {
      const p = craft;
      const r = 2.06;

      cylinder(p, 0, -0.08, 0, r, 2.91, M.drum, "y", 72);

      for (const y of [-1.525, -0.82, -0.1, 0.62, 1.365]) {
        cylinder(p, 0, y, 0, r + 0.012, 0.031, M.dark, "y", 72);
      }

      for (let i = 0; i < 32; i++) {
        const a = TAU * i / 32;
        const rail = box(
          p, Math.cos(a) * (r + 0.006), -0.08, Math.sin(a) * (r + 0.006),
          0.022, 2.9, 0.022, M.gray
        );
        rail.rotation.y = -a;
      }

      cylinder(p, 0, -1.59, 0, 2.085, 0.13, M.frame, "y", 72);
      cylinder(p, 0, -1.701, 0, 1.91, 0.123, M.gold, "y", 64);
      cylinder(p, 0, -1.849, 0, 1.22, 0.19, M.dark, "y", 48);
      cylinder(p, 0, -1.976, 0, 0.83, 0.12, M.gray, "y", 40);

      cylinder(p, 0, 1.429, 0, 2.083, 0.124, M.frame, "y", 72);
      cylinder(p, 0, 1.553, 0, 1.982, 0.139, M.gold, "y", 64);
      cylinder(p, 0, 1.65, 0, 1.74, 0.091, M.blackFoil, "y", 48);

      ring(p, 0, 1.623, 0, 1.917, 0.037, M.brass, "y", 64);

      for (let i = 0; i < 12; i++) {
        const a = TAU * i / 12;
        const o = box(
          p, Math.cos(a) * 1.48, 1.72, Math.sin(a) * 1.48,
          0.46, 0.115, 0.38, i % 3 ? M.paleGold : M.gray
        );
        o.rotation.y = -a;
      }

      cylinder(p, 0, 1.86, 0, 0.94, 0.38, M.gold, "y", 36);
      cylinder(p, 0, 2.101, 0, 0.76, 0.137, M.frame, "y", 36);
      cylinder(p, 0, 2.252, 0, 0.57, 0.205, M.white, "y", 32);
      cylinder(p, 0, 2.436, 0, 0.42, 0.163, M.dark, "y", 28);
      cylinder(p, 0, 2.63, 0, 0.31, 0.238, M.ceramic, "y", 28);
      cylinder(p, 0, 2.805, 0, 0.27, 0.115, M.frame, "y", 24);

      for (let i = 0; i < 4; i++) {
        const a = TAU * i / 4 + PI / 4;
        rod(
          p,
          [Math.cos(a) * 0.85, 1.71, Math.sin(a) * 0.85],
          [Math.cos(a) * 0.29, 2.51, Math.sin(a) * 0.29],
          0.025, M.frame
        );
      }

      const aperture = group(p, 0, 0.175, 2.025);
      box(aperture, 0, 0, 0.017, 0.82, 0.94, 0.104, M.frame);
      box(aperture, 0, 0, 0.078, 0.733, 0.851, 0.03, M.black);
      instrument(aperture, 0, 0, 0.092, 0.302, 0.091);

      for (const s of [-1, 1]) {
        const g = group(p, s * 1.865, -0.86, 0.88);
        g.rotation.y = s * 1.13;
        box(g, 0, 0, 0, 0.27, 0.41, 0.12, M.dark);
        box(g, 0, 0, 0.067, 0.19, 0.32, 0.02, M.gold);
      }
    }

    function geoweather() {
      const p = craft;
      const b = group(p, -2.55, 0, 0);

      bus(b, 2.36, 2.66, 2.2, M.gold);
      box(b, 0, 0, 1.13, 2.28, 2.56, 0.12, M.blackFoil);
      box(b, 0, 0, -1.153, 2.25, 2.51, 0.135, M.silverFoil);

      for (const s of [-1, 1]) {
        box(b, 0, s * 1.357, -0.14, 2.07, 0.067, 1.63, M.radiator);
        box(b, s * 1.2, -0.48, -0.09, 0.06, 1.23, 1.72, M.blackFoil);
      }

      wing(b, 1, 1.82, 0, -0.53, 4, 1.53, 2.04, {
        root: 1.205, surface: M.blue, divisions: 4, tilt: -0.09
      });

      const imager = group(b, -0.409, 0.29, 1.244);
      box(imager, 0, 0, 0.24, 1.18, 1.42, 0.53, M.silverFoil);
      box(imager, 0, 0, 0.534, 1.09, 1.33, 0.09, M.gray);
      instrument(imager, 0, 0.12, 0.58, 0.443, 0.35);

      for (const s of [-1, 1]) {
        box(imager, s * 0.28, -0.502, 0.601, 0.35, 0.16, 0.075, M.black);
      }

      box(b, 0.667, 0.53, 1.413, 0.76, 1.07, 0.43, M.gold);
      instrument(b, 0.663, 0.619, 1.634, 0.27, 0.33);
      instrument(b, 0.665, 0.053, 1.634, 0.153, 0.23);

      box(b, 0.35, -0.836, 1.361, 1.31, 0.66, 0.35, M.gray);
      box(b, 0.35, -0.836, 1.558, 1.17, 0.53, 0.061, M.radiator);

      dish(b, -1.26, 0.55, 0.65, 0.69, 0.195, M.dish, [-0.69, 0.23, 1]);
      dish(b, -1.28, -0.64, 0.34, 0.49, 0.139, M.dishGold, [-0.77, -0.04, 1]);

      rod(b, [-0.84, 1.25, -0.59], [-1.27, 2.49, -0.71], 0.037, M.frame);
      rod(b, [-1.27, 2.49, -0.71], [-1.67, 3.4, -0.78], 0.022, M.gray);
      sphere(b, -1.67, 3.4, -0.78, 0.111, M.white);

      cylinder(b, 0, 0, -1.34, 0.76, 0.31, M.gray, "z", 32);
      cylinder(b, 0, 0, -1.62, 0.42, 0.27, M.dark, "z", 24, 0.63);
      thrusters(b, 1.92, 2.22, -1.24, 0.096);
    }

    function polarweather() {
      const p = craft;

      bus(p, 1.93, 2.34, 1.72, M.gold);
      box(p, 0, 0, -0.924, 1.83, 2.22, 0.155, M.silverFoil);
      box(p, 0, 0, 0.912, 1.86, 2.28, 0.132, M.dark);

      for (const s of [-1, 1]) {
        box(p, s * 0.983, 0, -0.13, 0.055, 2.04, 1.25, M.radiator);
        box(p, 0, s * 1.191, -0.03, 1.68, 0.06, 1.4, M.amber);
      }

      wings(p, 1.49, 0.1, -0.28, 3, 1.28, 1.71, {
        root: 1, surface: M.blue, divisions: 3, tilt: 0.12
      });

      const main = group(p, -0.28, 0.28, 1.033);
      box(main, 0, 0, 0.18, 1.06, 1.31, 0.39, M.silverFoil);
      box(main, 0, 0, 0.396, 0.98, 1.23, 0.072, M.gray);
      instrument(main, 0, 0.086, 0.435, 0.395, 0.36);
      box(main, 0, -0.467, 0.481, 0.74, 0.184, 0.091, M.black);

      box(p, 0.609, 0.45, 1.19, 0.52, 1.056, 0.43, M.gold);
      instrument(p, 0.61, 0.656, 1.407, 0.2, 0.22);
      instrument(p, 0.61, 0.183, 1.407, 0.155, 0.19);

      box(p, 0.125, -0.767, 1.122, 1.396, 0.58, 0.302, M.white);
      box(p, 0.135, -0.767, 1.289, 1.264, 0.46, 0.051, M.radiator);

      cylinder(p, -0.738, -0.795, 1.194, 0.151, 0.389, M.dark, "z", 16);
      cylinder(p, -0.738, -0.795, 1.41, 0.108, 0.055, M.lens, "z", 16);

      dish(p, 0.45, 1.28, 0.54, 0.53, 0.15, M.dish, [0.16, 0.48, 1]);
      rod(p, [-0.69, 1.12, -0.43], [-0.92, 1.91, -0.72], 0.027, M.frame);
      sphere(p, -0.92, 1.91, -0.72, 0.094, M.white);

      cylinder(p, 0, 0, -1.077, 0.565, 0.204, M.gray, "z", 28);
      cylinder(p, 0, 0, -1.216, 0.384, 0.122, M.dark, "z", 24);
      thrusters(p, 1.54, 1.91, -1.01, 0.079);
    }

    function iridium() {
      const p = craft;

      bus(p, 1.63, 2.35, 0.84, M.silverFoil);
      box(p, 0, 0, -0.494, 1.58, 2.27, 0.164, M.blackFoil);
      box(p, 0, 0, 0.475, 1.77, 2.56, 0.164, M.gray);

      for (const s of [-1, 1]) {
        box(p, s * 0.82, 0.03, -0.08, 0.064, 1.96, 0.61, M.gold);
        box(p, 0, s * 1.18, -0.088, 1.34, 0.065, 0.56, M.radiator);
      }

      wings(p, 1.29, 0, -0.33, 2, 1.91, 1.53, {
        root: 0.86, gap: 0.065, surface: M.violet, divisions: 3, tilt: 0.045
      });

      const a = group(p, 0, 0, 0.595);
      box(a, 0, 0, 0, 2.11, 2.83, 0.105, M.frame);
      box(a, 0, 0, 0.06, 2.035, 2.756, 0.041, M.tile);

      for (let i = 1; i < 4; i++) {
        box(a, -1.019 + i * 2.038 / 4, 0, 0.085, 0.012, 2.753, 0.008, M.gray);
      }
      for (let i = 1; i < 6; i++) {
        box(a, 0, -1.378 + i * 2.756 / 6, 0.086, 2.036, 0.012, 0.009, M.gray);
      }

      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          const g = group(p, sx * 0.738, sy * 1.179, -0.286);
          box(g, 0, 0, 0, 0.28, 0.32, 0.27, M.gold);
          const dir = V(sx * 0.7, sy * 0.82, 0.1).normalize();
          const h = group(g);
          h.quaternion.setFromUnitVectors(Z, dir);
          cylinder(h, 0, 0, 0.181, 0.111, 0.28, M.gray, "z", 12, 0.154);
          cylinder(h, 0, 0, 0.332, 0.132, 0.025, M.ceramic, "z", 12);
        }
      }

      box(p, 0, 0, -0.627, 1.22, 1.56, 0.109, M.radiator);
      cylinder(p, 0, -1.24, -0.19, 0.156, 0.21, M.dark, "y", 12);
    }

    function globalstar() {
      const p = craft;

      const geo = geometry("globalstarBus", () => {
        const vertices = [
          -0.91, -1.04, -0.68,
           0.91, -1.04, -0.68,
           0.91,  1.04, -0.68,
          -0.91,  1.04, -0.68,
          -1.24, -1.29,  0.56,
           1.24, -1.29,  0.56,
           1.24,  1.29,  0.56,
          -1.24,  1.29,  0.56
        ];

        const faces = [
          [0, 3, 2, 1],
          [4, 5, 6, 7],
          [0, 1, 5, 4],
          [1, 2, 6, 5],
          [2, 3, 7, 6],
          [3, 0, 4, 7]
        ];

        const pos = [];
        const uv = [];

        for (const f of faces) {
          const indices = [0, 1, 2, 0, 2, 3];
          const coords = [[0, 0], [1, 0], [1, 1], [0, 1]];
          for (const i of indices) {
            const k = f[i] * 3;
            pos.push(vertices[k], vertices[k + 1], vertices[k + 2]);
            uv.push(...coords[i]);
          }
        }

        const geo = new T.BufferGeometry();
        geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
        geo.computeVertexNormals();
        return geo;
      });

      mesh(p, geo, M.gold);

      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          beam(
            p,
            [sx * 0.91, sy * 1.04, -0.68],
            [sx * 1.24, sy * 1.29, 0.56],
            0.047, M.frame
          );
        }
      }

      box(p, 0, 0, -0.741, 1.81, 2.07, 0.132, M.silverFoil);
      box(p, 0, 0, 0.604, 2.49, 2.59, 0.104, M.frame);
      box(p, 0, 0, 0.668, 2.388, 2.488, 0.042, M.ceramic);

      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          const g = group(p, sx * 0.568, sy * 0.588, 0.719);
          box(g, 0, 0, 0, 1.072, 1.104, 0.076, M.gray);
          box(g, 0, 0, 0.051, 1.006, 1.04, 0.036, M.tile);
          cylinder(g, 0, 0, 0.081, 0.218, 0.037, M.white, "z", 16);
        }
      }

      wings(p, 1.67, 0, -0.22, 2, 1.73, 1.61, {
        root: 1.065, surface: M.blue, divisions: 3, tilt: -0.11
      });

      for (const s of [-1, 1]) {
        const g = group(p, 0, s * 1.167, -0.052);
        g.rotation.x = -s * 0.199;
        box(g, 0, 0, 0, 1.44, 0.05, 0.82, M.radiator);
      }

      cylinder(p, 0, 0, -0.875, 0.465, 0.155, M.gray, "z", 24);
      thrusters(p, 1.44, 1.68, -0.84, 0.079);
    }

    function ast() {
      const p = craft;
      const size = 9.5;
      const n = 8;
      const pitch = size / n;
      const gap = 0.034;

      const deck = group(p);

      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const x = (i - (n - 1) / 2) * pitch;
          const y = (j - (n - 1) / 2) * pitch;

          const tile = group(deck, x, y, 0);
          const w = pitch - gap;

          box(tile, 0, 0, 0, w, w, 0.084, M.dark);
          box(tile, 0, 0, 0.049, w - 0.032, w - 0.032, 0.022, M.darkTile);
          box(tile, 0, 0, -0.049, w - 0.036, w - 0.036, 0.022, M.blue);

          for (const s of [-1, 1]) {
            box(tile, s * (w / 2 - 0.012), 0, 0.053, 0.015, w, 0.023, M.frame);
            box(tile, 0, s * (w / 2 - 0.012), 0.053, w, 0.015, 0.023, M.frame);
          }

          if (i < n - 1) {
            for (const s of [-1, 1]) {
              box(tile, pitch / 2, s * w * 0.31, -0.01, gap + 0.05, 0.115, 0.069, M.gray);
            }
          }

          if (j < n - 1) {
            for (const s of [-1, 1]) {
              box(tile, s * w * 0.31, pitch / 2, -0.01, 0.115, gap + 0.05, 0.069, M.gray);
            }
          }
        }
      }

      for (let i = 0; i <= n; i += 2) {
        const v = -size / 2 + i * pitch;
        box(p, v, 0, -0.088, 0.047, size, 0.071, M.frame);
        box(p, 0, v, -0.089, size, 0.047, 0.071, M.frame);
      }

      for (const s of [-1, 1]) {
        box(p, s * size / 2, 0, -0.009, 0.068, size + 0.06, 0.137, M.frame);
        box(p, 0, s * size / 2, -0.009, size + 0.06, 0.068, 0.137, M.frame);
      }

      const hub = group(p, 0, 0, -0.38);
      bus(hub, 1.64, 1.62, 0.51, M.gold);
      box(hub, 0, 0, -0.293, 1.53, 1.51, 0.092, M.silverFoil);
      cylinder(hub, 0, 0, -0.396, 0.52, 0.144, M.dark, "z", 24);
      cylinder(hub, 0, 0, -0.488, 0.397, 0.064, M.frame, "z", 24);

      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          beam(
            p, [sx * 0.63, sy * 0.62, -0.55],
            [sx * 2.37, sy * 2.37, -0.112], 0.047, M.frame
          );

          box(p, sx * 4.667, sy * 4.667, 0.058, 0.16, 0.16, 0.035, M.brass);
        }
      }
    }

    const builders = {
      gps,
      glonass,
      galileo,
      beidou,
      qzss,
      sxm,
      iss,
      tiangong,
      meteosat,
      geoweather,
      polarweather,
      iridium,
      globalstar,
      ast
    };

    const selected = typeof key === "string"
      ? key.trim().toLowerCase()
      : "polarweather";

    const kind = Object.prototype.hasOwnProperty.call(builders, selected)
      ? selected
      : "polarweather";

    builders[kind]();

    craft.updateMatrixWorld(true);

    const bounds = new T.Box3().setFromObject(craft);
    const center = bounds.getCenter(new T.Vector3());
    const size = bounds.getSize(new T.Vector3());
    const scale = 10 / Math.max(size.x, size.y, size.z, 0.0001);

    craft.position.copy(center).multiplyScalar(-scale);
    craft.scale.setScalar(scale);

    root.name = "Satellite:" + kind;
    craft.name = kind + ":assembly";
    root.userData.satKind = kind;
    root.userData.nadirAxis = "+Z";
    root.userData.solarWingAxis = "X";

    root.updateMatrixWorld(true);
    return root;
  };
})();

// a spent rocket stage
(function () {
  "use strict";
  const others = window.satKinds;
  window.satKinds = function (T, key) {
    if (key !== 'rocket') return others(T, key);
    const root = new T.Group(), body = new T.Group();
    const mat = (color, metal, rough) => new T.MeshStandardMaterial({ color, metalness: metal, roughness: rough });
    const white = mat(0xd9dde2, .35, .5), dark = mat(0x2a2f36, .6, .45), gold = mat(0xc69a4a, .8, .35);
    const part = (geo, m, x) => { const mesh = new T.Mesh(geo, m); mesh.rotation.z = -Math.PI / 2; mesh.position.x = x; body.add(mesh); return mesh; };
    part(new T.CylinderGeometry(1.5, 1.5, 7, 48), white, 0);
    for (const [x, w, m] of [[-3.1, .5, dark], [-.4, .12, dark], [2.3, .7, gold], [3.45, .2, dark]]) part(new T.CylinderGeometry(1.53, 1.53, w, 48), m, x);
    part(new T.SphereGeometry(1.5, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), white, 3.5).scale.y = .55;
    part(new T.CylinderGeometry(.55, .75, .7, 32), dark, -3.85);
    part(new T.CylinderGeometry(.6, 1.25, 1.9, 40, 1, true), mat(0x454b55, .85, .35), -5).material.side = T.DoubleSide;
    for (const [y, z] of [[1.55, 0], [-.8, 1.34], [-.8, -1.34]]) { const t = new T.Mesh(new T.BoxGeometry(1.6, .22, .22), gold); t.position.set(-2, y, z); body.add(t); }
    body.rotation.set(.35, -.5, .42);
    root.add(body);
    root.userData.satKind = key;
    return root;
  };
})();
