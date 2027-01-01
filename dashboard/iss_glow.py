"""Makes the Space Station glow on the dome. Keven Crick's drawing code is not edited: a few lines are added to the copy sent to this screen."""

HERE = "s.mesh.position.copy(s.pos); s.mesh.scale.setScalar(s.size / 2);"
GLOW = """ if (/^ISS\\b/i.test(s.c.name)) {
        if (!s.aura) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.stroke();
          s.aura = sprite(halo, '#FFB238', 1.6); s.core = sprite(dot, '#FFE6A8', 1.4); s.ring = sprite(new T.CanvasTexture(c), '#FFD27A', 1.2); craftG.add(s.aura, s.core, s.ring); }
        const beat = .5 + .5 * sin(t / 510), big = max(s.size, 30 * depth * per);
        for (const [k, size, shine] of [['aura', 5 + .6 * beat, .3 + .3 * beat], ['core', 2.2, .75], ['ring', 2.8 + .25 * beat, .75]]) { s[k].visible = true; s[k].position.copy(s.pos); s[k].scale.setScalar(big * size / 2); s[k].material.opacity = shine; }
      }"""
SIGN = "['N', 'E', 'S', 'W'].forEach("
NAME = "for (const s of sats.values()) if (s.on && s.aura) sign(tmp.copy(s.pos).setY(s.pos.y + 1.1), 'ISS', '#FFE6A8', '700 18px sans-serif');\n      "


HEADING = "if (cam.zoom !== (window.domeZoom || 1)) { cam.zoom = window.domeZoom || 1; cam.updateProjectionMatrix(); } { const f = cam.getWorldDirection(new T.Vector3()); window.domeHeading = (Math.atan2(f.dot(dome(90, 0)), f.dot(dome(0, 0))) * 180 / Math.PI + 360) % 360; }\n      "


def add(code):
    if HERE not in code or SIGN not in code:
        return code                                  # his code has changed: show it as it is
    code = code.replace("'glint', ", "'glint', 'aura', 'core', 'ring', ")
    return code.replace(HERE, HERE + GLOW, 1).replace(SIGN, HEADING + NAME + SIGN, 1)
