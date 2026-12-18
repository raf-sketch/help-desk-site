/* Obsidian bot brain. Vanilla canvas, no third-party graph code.
   Continuous forces, drag, pan, zoom, packets and ripples. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.mc = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function createBrain(canvas, hooks) {
    if (!canvas || !canvas.getContext) return null;
    var ctx = canvas.getContext("2d");
    if (!ctx) return null;
    var opt = hooks || {};
    var nodes = {};
    var order = [];
    var edges = [];
    var filter = "all";
    var running = false;
    var raf = 0;
    var clock = 0;
    var lastTs = 0;
    var width = 0;
    var height = 0;
    var zoom = 1;
    var camX = 0;
    var camY = 0;
    var fitted = false;
    var hoverId = "";
    var selectedId = "";
    var pointers = {};
    var dragId = "";
    var panId = "";
    var panLast = null;
    var down = null;
    var moved = false;
    var packets = [];
    var ripples = [];
    var pulseCount = 0;
    var highlight = null;
    var ambientAt = 0;
    var neighbours = {};

    function hash(value) {
      var h = 0;
      var text = String(value || "");
      for (var i = 0; i < text.length; i++) h = (h * 33 + text.charCodeAt(i)) >>> 0;
      return h;
    }

    function worldToScreen(x, y) {
      return {
        x: (x - camX) * zoom + width / 2,
        y: (y - camY) * zoom + height / 2
      };
    }

    function screenToWorld(x, y) {
      return {
        x: (x - width / 2) / zoom + camX,
        y: (y - height / 2) / zoom + camY
      };
    }

    function localPoint(event) {
      var rect = canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }

    function hitNode(x, y) {
      var i;
      for (i = order.length - 1; i >= 0; i--) {
        var node = nodes[order[i]];
        if (!node || !node.visible) continue;
        var p = worldToScreen(node.x, node.y);
        var reach = Math.max(8, node.radius * zoom + 4);
        var dx = p.x - x;
        var dy = p.y - y;
        if (dx * dx + dy * dy <= reach * reach) return node;
      }
      return null;
    }

    function layoutMissing(ids) {
      var bots = [];
      var services = [];
      ids.forEach(function (id) {
        var node = nodes[id];
        if (!node || node.placed) return;
        if (node.kind === "service") services.push(node);
        else bots.push(node);
      });
      var botCount = order.filter(function (id) { return nodes[id] && nodes[id].kind === "bot"; }).length || 1;
      bots.forEach(function (node) {
        var index = order.indexOf(node.id);
        var angle = (Math.PI * 2 * index) / botCount - Math.PI / 2;
        node.x = Math.cos(angle) * 230;
        node.y = Math.sin(angle) * 168;
        node.placed = true;
      });
      services.forEach(function (node, index) {
        var owner = nodes["bot:" + (node.ownerBot || "")];
        var base = owner ? Math.atan2(owner.y, owner.x) : 0;
        var angle = base + (index - (services.length - 1) / 2) * 0.42;
        var ox = owner ? owner.x : 0;
        var oy = owner ? owner.y : 0;
        node.x = ox + Math.cos(angle) * 118;
        node.y = oy + Math.sin(angle) * 96;
        node.placed = true;
      });
    }

    function rebuildNeighbours() {
      neighbours = {};
      order.forEach(function (id) { neighbours[id] = {}; });
      edges.forEach(function (edge) {
        if (!neighbours[edge.fromId]) neighbours[edge.fromId] = {};
        if (!neighbours[edge.toId]) neighbours[edge.toId] = {};
        neighbours[edge.fromId][edge.toId] = true;
        neighbours[edge.toId][edge.fromId] = true;
      });
    }

    function setGraph(model, nextFilter) {
      filter = nextFilter || filter || "all";
      var incoming = {};
      var list = model && model.nodes ? model.nodes : [];
      list.forEach(function (node) {
        incoming[node.id] = true;
        var prev = nodes[node.id];
        if (!prev) {
          nodes[node.id] = {
            id: node.id,
            x: 0,
            y: 0,
            vx: 0,
            vy: 0,
            phase: (hash(node.id) % 628) / 100,
            placed: false,
            fixed: false
          };
        }
        var live = nodes[node.id];
        Object.keys(node).forEach(function (key) { live[key] = node[key]; });
      });
      Object.keys(nodes).forEach(function (id) {
        if (!incoming[id]) delete nodes[id];
      });
      order = list.map(function (node) { return node.id; });
      edges = (model && model.edges ? model.edges : []).map(function (edge) {
        return {
          id: edge.id,
          kind: edge.kind,
          fromId: edge.fromId,
          toId: edge.toId,
          visible: edge.visible !== false
        };
      });
      layoutMissing(order);
      rebuildNeighbours();
      if (selectedId && (!nodes[selectedId] || nodes[selectedId].visible === false)) {
        selectedId = "";
      }
      resize();
      if (!fitted && width > 2 && height > 2) {
        fit();
        fitted = true;
      }
      draw();
    }

    function resize() {
      var rect = canvas.getBoundingClientRect();
      width = rect.width || 0;
      height = rect.height || 0;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var nextW = Math.max(1, Math.floor(width * dpr));
      var nextH = Math.max(1, Math.floor(height * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function fit() {
      var ids = order.filter(function (id) { return nodes[id] && nodes[id].visible !== false; });
      if (!ids.length || width < 2 || height < 2) return;
      var minX = Infinity;
      var minY = Infinity;
      var maxX = -Infinity;
      var maxY = -Infinity;
      ids.forEach(function (id) {
        var node = nodes[id];
        minX = Math.min(minX, node.x - node.radius);
        maxX = Math.max(maxX, node.x + node.radius);
        minY = Math.min(minY, node.y - node.radius);
        maxY = Math.max(maxY, node.y + node.radius + 16);
      });
      camX = (minX + maxX) / 2;
      camY = (minY + maxY) / 2;
      var spanX = Math.max(40, maxX - minX);
      var spanY = Math.max(40, maxY - minY);
      zoom = Math.max(0.35, Math.min(2.2, Math.min((width - 48) / spanX, (height - 48) / spanY)));
      draw();
    }

    function zoomBy(factor) {
      zoom = Math.max(0.35, Math.min(2.8, zoom * factor));
      draw();
    }

    function step(dt) {
      var ids = order.filter(function (id) { return nodes[id] && nodes[id].visible !== false; });
      var i;
      var j;
      for (i = 0; i < ids.length; i++) {
        var a = nodes[ids[i]];
        if (a.fixed || a.id === dragId) {
          a.vx = 0;
          a.vy = 0;
          continue;
        }
        var ax = 0;
        var ay = 0;
        for (j = 0; j < ids.length; j++) {
          if (i === j) continue;
          var b = nodes[ids[j]];
          var dx = a.x - b.x;
          var dy = a.y - b.y;
          var dist = Math.sqrt(dx * dx + dy * dy) || 0.01;
          var push = 5200 / (dist * dist);
          ax += (dx / dist) * push;
          ay += (dy / dist) * push;
        }
        ax += -a.x * 0.012;
        ay += -a.y * 0.012;
        ax += Math.sin(clock * 0.0014 + a.phase) * 18;
        ay += Math.cos(clock * 0.0011 + a.phase * 1.3) * 16;
        a.vx = (a.vx + ax * dt * 0.001) * 0.86;
        a.vy = (a.vy + ay * dt * 0.001) * 0.86;
        var speed = Math.sqrt(a.vx * a.vx + a.vy * a.vy);
        if (speed > 3.2) {
          a.vx = a.vx / speed * 3.2;
          a.vy = a.vy / speed * 3.2;
        }
        a.x += a.vx * dt * 0.06;
        a.y += a.vy * dt * 0.06;
        var span = Math.sqrt(a.x * a.x + a.y * a.y);
        if (span > 520) {
          a.x = a.x / span * 520;
          a.y = a.y / span * 520;
        }
      }
      edges.forEach(function (edge) {
        if (edge.visible === false) return;
        var left = nodes[edge.fromId];
        var right = nodes[edge.toId];
        if (!left || !right || left.visible === false || right.visible === false) return;
        var dx = right.x - left.x;
        var dy = right.y - left.y;
        var dist = Math.sqrt(dx * dx + dy * dy) || 0.01;
        var rest = edge.kind === "service" ? 108 : 150;
        var pull = (dist - rest) * 0.012;
        var fx = (dx / dist) * pull;
        var fy = (dy / dist) * pull;
        if (!left.fixed && left.id !== dragId) { left.vx += fx; left.vy += fy; }
        if (!right.fixed && right.id !== dragId) { right.vx -= fx; right.vy -= fy; }
      });
      packets = packets.filter(function (packet) { return clock - packet.born < packet.duration + 30; });
      ripples = ripples.filter(function (ripple) { return clock - ripple.born < 700; });
      packets.forEach(function (packet) {
        if (packet.rippled) return;
        if (clock - packet.born >= packet.duration) {
          packet.rippled = true;
          var target = nodes[packet.toId];
          if (target) ripples.push({ x: target.x, y: target.y, born: clock, colour: target.colour || "#F26A1B" });
        }
      });
      if (clock - ambientAt > 4200) {
        ambientAt = clock;
        if (opt.onAmbient) {
          var ambient = opt.onAmbient();
          if (ambient) launch(ambient, true);
        }
      }
    }

    function curve(a, b) {
      var mx = (a.x + b.x) / 2;
      var my = (a.y + b.y) / 2;
      var dx = b.x - a.x;
      var dy = b.y - a.y;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      return { x: mx + (-dy / len) * 26, y: my + (dx / len) * 26 };
    }

    function quad(a, c, b, t) {
      var u = 1 - t;
      return {
        x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
        y: u * u * a.y + 2 * u * t * c.y + t * t * b.y
      };
    }

    function focusAlpha(id) {
      var focus = hoverId || selectedId;
      if (!focus) return 1;
      if (id === focus) return 1;
      if (neighbours[focus] && neighbours[focus][id]) return 1;
      return 0.14;
    }

    function edgeFocus(edge) {
      var focus = hoverId || selectedId;
      if (!focus) return 0.85;
      if (edge.fromId === focus || edge.toId === focus) return 1;
      return 0.08;
    }

    function drawEdge(edge, alpha) {
      var a = nodes[edge.fromId];
      var b = nodes[edge.toId];
      if (!a || !b) return;
      var c = curve(a, b);
      var sa = worldToScreen(a.x, a.y);
      var sb = worldToScreen(b.x, b.y);
      var sc = worldToScreen(c.x, c.y);
      ctx.beginPath();
      ctx.moveTo(sa.x, sa.y);
      ctx.quadraticCurveTo(sc.x, sc.y, sb.x, sb.y);
      var hot = highlight && clock < highlight.until && ((highlight.fromId === edge.fromId && highlight.toId === edge.toId) || (highlight.fromId === edge.toId && highlight.toId === edge.fromId));
      ctx.strokeStyle = hot ? "rgba(242,106,27," + alpha + ")" : "rgba(226,232,240," + (0.45 * alpha) + ")";
      ctx.lineWidth = hot ? 2.4 : 1.15;
      ctx.stroke();
    }

    function drawNode(node) {
      var p = worldToScreen(node.x, node.y);
      var r = Math.max(4, node.radius * zoom);
      var alpha = focusAlpha(node.id);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.shadowColor = node.colour || "#F26A1B";
      ctx.shadowBlur = node.kind === "bot" ? 18 : 10;
      ctx.beginPath();
      ctx.fillStyle = node.colour || "#94A3B8";
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      if (node.kind === "bot") {
        ctx.beginPath();
        ctx.strokeStyle = "rgba(255,255,255,.85)";
        ctx.lineWidth = 1.5;
        ctx.arc(p.x, p.y, r + 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (node.health === "down") {
        var pulse = (clock % 1400) / 1400;
        ctx.beginPath();
        ctx.strokeStyle = "rgba(239,68,68," + (1 - pulse) * alpha + ")";
        ctx.lineWidth = 2;
        ctx.arc(p.x, p.y, r + 6 + pulse * 14, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (node.paused) {
        ctx.beginPath();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = "rgba(148,163,184,.95)";
        ctx.lineWidth = 1.5;
        ctx.arc(p.x, p.y, r + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (node.id === selectedId) {
        ctx.beginPath();
        ctx.strokeStyle = "#F26A1B";
        ctx.lineWidth = 2;
        ctx.arc(p.x, p.y, r + 8, 0, Math.PI * 2);
        ctx.stroke();
      }
      var showLabel = node.kind === "bot" || node.id === hoverId || node.id === selectedId || filter === "services" || filter === "alerts" || zoom > 1.15;
      if (showLabel) {
        ctx.font = "600 11px InterV, Inter, sans-serif";
        ctx.fillStyle = "rgba(255,255,255,.94)";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        var label = node.label || "";
        if (label.length > 22) label = label.slice(0, 21) + "...";
        ctx.fillText(label, p.x, p.y + r + 6);
      }
      ctx.restore();
    }

    function drawPacket(packet) {
      var a = nodes[packet.fromId];
      var b = nodes[packet.toId];
      if (!a || !b || a.visible === false || b.visible === false) return;
      var t = Math.max(0, Math.min(1, (clock - packet.born) / packet.duration));
      var c = curve(a, b);
      var i;
      for (i = 6; i >= 0; i--) {
        var tt = Math.max(0, t - i * 0.045);
        var point = quad(a, c, b, tt);
        var screen = worldToScreen(point.x, point.y);
        ctx.beginPath();
        ctx.fillStyle = "rgba(255,244,230," + (0.9 - i * 0.12) + ")";
        ctx.shadowColor = "#F26A1B";
        ctx.shadowBlur = i === 0 ? 16 : 0;
        ctx.arc(screen.x, screen.y, Math.max(1.5, 4.2 - i * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    }

    function draw() {
      resize();
      if (width < 2 || height < 2) return;
      ctx.clearRect(0, 0, width, height);
      edges.forEach(function (edge) {
        if (edge.visible === false) return;
        var alpha = edgeFocus(edge) * Math.min(focusAlpha(edge.fromId), focusAlpha(edge.toId));
        if (alpha < 0.02) alpha = edgeFocus(edge);
        drawEdge(edge, alpha);
      });
      order.forEach(function (id) {
        var node = nodes[id];
        if (!node || node.visible === false) return;
        drawNode(node);
      });
      packets.forEach(drawPacket);
      ripples.forEach(function (ripple) {
        var age = (clock - ripple.born) / 700;
        var screen = worldToScreen(ripple.x, ripple.y);
        ctx.beginPath();
        ctx.strokeStyle = "rgba(242,106,27," + (1 - age) + ")";
        ctx.lineWidth = 2;
        ctx.arc(screen.x, screen.y, 8 + age * 28, 0, Math.PI * 2);
        ctx.stroke();
      });
    }

    function frame(ts) {
      if (!running) return;
      if (!lastTs) lastTs = ts;
      var dt = Math.min(34, ts - lastTs);
      lastTs = ts;
      clock += dt;
      step(dt);
      draw();
      raf = window.requestAnimationFrame(frame);
    }

    function setRunning(on) {
      running = !!on;
      if (running) {
        lastTs = 0;
        if (raf) window.cancelAnimationFrame(raf);
        raf = window.requestAnimationFrame(frame);
        return;
      }
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
      draw();
    }

    function launch(packet, quiet) {
      if (!packet || !packet.fromId || !packet.toId) return;
      if (!nodes[packet.fromId] || !nodes[packet.toId]) return;
      pulseCount += 1;
      packets.push({
        fromId: packet.fromId,
        toId: packet.toId,
        born: clock,
        duration: 1100,
        rippled: false
      });
      highlight = { fromId: packet.fromId, toId: packet.toId, until: clock + 1700 };
      if (!quiet && opt.onPulse) opt.onPulse(packet);
      if (!running) draw();
    }

    function tug(id) {
      edges.forEach(function (edge) {
        if (edge.fromId !== id && edge.toId !== id) return;
        var left = nodes[edge.fromId];
        var right = nodes[edge.toId];
        if (!left || !right || left.visible === false || right.visible === false) return;
        var dx = right.x - left.x;
        var dy = right.y - left.y;
        var dist = Math.sqrt(dx * dx + dy * dy) || 1;
        var rest = edge.kind === "service" ? 108 : 150;
        var pull = (dist - rest) * 0.08;
        var fx = (dx / dist) * pull;
        var fy = (dy / dist) * pull;
        if (left.id !== id && !left.fixed) { left.x += fx; left.y += fy; }
        if (right.id !== id && !right.fixed) { right.x -= fx; right.y -= fy; }
      });
    }

    function select(node) {
      if (selectedId && nodes[selectedId]) nodes[selectedId].fixed = false;
      selectedId = node ? node.id : "";
      if (node) node.fixed = true;
      if (opt.onSelect) opt.onSelect(node || null);
      draw();
    }

    function onDown(event) {
      if (event.button != null && event.button !== 0) return;
      var point = localPoint(event);
      pointers[event.pointerId] = point;
      var node = hitNode(point.x, point.y);
      down = { x: point.x, y: point.y, id: event.pointerId };
      moved = false;
      if (node) {
        dragId = node.id;
        node.fixed = true;
        select(node);
      } else {
        panId = event.pointerId;
        panLast = point;
        select(null);
      }
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
      }
    }

    function onMove(event) {
      var point = localPoint(event);
      pointers[event.pointerId] = point;
      var ids = Object.keys(pointers);
      if (ids.length >= 2) {
        var first = pointers[ids[0]];
        var second = pointers[ids[1]];
        var dist = Math.sqrt(Math.pow(first.x - second.x, 2) + Math.pow(first.y - second.y, 2)) || 1;
        if (!onMove.pinch) onMove.pinch = dist;
        var ratio = dist / onMove.pinch;
        if (ratio > 1.02 || ratio < 0.98) {
          zoomBy(ratio);
          onMove.pinch = dist;
        }
        return;
      }
      onMove.pinch = 0;
      if (down && Math.abs(point.x - down.x) + Math.abs(point.y - down.y) > 5) moved = true;
      if (dragId && nodes[dragId]) {
        var world = screenToWorld(point.x, point.y);
        nodes[dragId].x = world.x;
        nodes[dragId].y = world.y;
        nodes[dragId].vx = 0;
        nodes[dragId].vy = 0;
        tug(dragId);
        if (!running) draw();
        return;
      }
      if (panId === event.pointerId && panLast) {
        camX -= (point.x - panLast.x) / zoom;
        camY -= (point.y - panLast.y) / zoom;
        panLast = point;
        if (!running) draw();
        return;
      }
      var node = hitNode(point.x, point.y);
      var next = node ? node.id : "";
      if (next !== hoverId) {
        hoverId = next;
        canvas.style.cursor = next ? "grab" : "grab";
        if (!running) draw();
      }
    }

    function onUp(event) {
      delete pointers[event.pointerId];
      if (dragId && !moved && nodes[dragId]) select(nodes[dragId]);
      if (event.pointerId === panId) panId = "";
      dragId = "";
      panLast = null;
      down = null;
      onMove.pinch = 0;
    }

    function onWheel(event) {
      event.preventDefault();
      var point = localPoint(event);
      var world = screenToWorld(point.x, point.y);
      var next = zoom * (event.deltaY < 0 ? 1.08 : 0.92);
      zoom = Math.max(0.35, Math.min(2.8, next));
      camX = world.x - (point.x - width / 2) / zoom;
      camY = world.y - (point.y - height / 2) / zoom;
      draw();
    }

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    var observer = null;
    if (typeof ResizeObserver === "function") {
      observer = new ResizeObserver(function () {
        var before = width;
        resize();
        if (!fitted && width > 2 && before < 2) {
          fit();
          fitted = true;
        } else draw();
      });
      observer.observe(canvas);
    } else {
      window.addEventListener("resize", resize);
    }

    var api = {
      setGraph: setGraph,
      setRunning: setRunning,
      zoomBy: zoomBy,
      fit: fit,
      launch: launch,
      zoom: function () { return zoom; },
      pulseCount: function () { return pulseCount; },
      screenPoint: function (id) {
        var node = nodes[id];
        if (!node || node.visible === false) return null;
        resize();
        var point = worldToScreen(node.x, node.y);
        if (point.x < 0 || point.y < 0 || point.x > width || point.y > height) return { x: Math.round(point.x), y: Math.round(point.y), off: true };
        return { x: Math.round(point.x), y: Math.round(point.y), off: false };
      },
      visibleKinds: function () {
        var bots = 0;
        var services = 0;
        order.forEach(function (id) {
          var node = nodes[id];
          if (!node || node.visible === false) return;
          if (node.kind === "service") services += 1;
          else bots += 1;
        });
        return { bot: bots, service: services };
      },
      hasNode: function (id) { return !!(nodes[id] && nodes[id].visible !== false); },
      destroy: function () {
        setRunning(false);
        canvas.removeEventListener("pointerdown", onDown);
        canvas.removeEventListener("pointermove", onMove);
        canvas.removeEventListener("pointerup", onUp);
        canvas.removeEventListener("pointercancel", onUp);
        canvas.removeEventListener("wheel", onWheel);
        if (observer) observer.disconnect();
      }
    };
    canvas.__brain = api;
    resize();
    draw();
    return api;
  }

  return { createBrain: createBrain };
});
