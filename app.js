/* ============================================================================
   THE LINNELL & CALVERT GRAND FAMILY TREE (TRADITIONAL PARCHMENT EDITION)
   - Center: Geoffrey Frank Linnell & Tessa Mary Ogilvie Calvert (Kristian & Philip)
   - 164 Individually Placed Nodes (1520–Present, incl. Marie Tobin & 100+ siblings)
   - 3 Visual Tiers: Featured (double gilded border), Standard, Compact
   - Elderly-Parent-Friendly Navigation: Drag anywhere + gentle zoom (zero clutter!)
   - Shared Walking World Map Tab (332 verified pins + clickable relative links)
   ============================================================================ */
(function () {
  const PEOPLE = window.HERITAGE_PEOPLE || [];
  const LOCATIONS = window.HERITAGE_LOCATIONS || [];
  const HL = window.HERITAGE_LAYOUT || { STAGE_W: 6200, STAGE_H: 3900, CX: 3100, CY: 1820, LAYOUT: {}, EDGES: [] };

  const STAGE_W = HL.STAGE_W;
  const STAGE_H = HL.STAGE_H;
  const CX = HL.CX;
  const CY = HL.CY;
  const LAYOUT = HL.LAYOUT;
  const EDGES = HL.EDGES;

  const peopleById = Object.fromEntries(PEOPLE.map(p => [p.id, p]));
  const locById = Object.fromEntries(LOCATIONS.map(l => [l.id, l]));

  // State
  let scale = 0.72;
  let tx = 0, ty = 0;
  let isDragging = false, dragStartX = 0, dragStartY = 0, startTx = 0, startTy = 0;
  let activePersonId = null;
  let isPinned = false;
  let personMiniMap = null;
  let ancientMiniMap = null;
  let worldMapApi = null;
  let activeAncientId = null;

  const viewport = document.getElementById('parchment-viewport');
  const stage = document.getElementById('tree-stage');
  const svgLines = document.getElementById('tree-lines');
  const nodesWrap = document.getElementById('tree-nodes');
  const drawer = document.getElementById('person-drawer');
  const ancientDrawer = document.getElementById('ancient-drawer');

  function initialsOf(name) {
    const cleaned = String(name || '')
      .replace(/\([^)]*\)/g, '')
      .replace(/^(Capt\.|2nd Lt\.|Pte\.|Rfn\.|AB|Sgt\.|Dr\.|Rev\.|Prof\.)\s+/i, '')
      .trim();
    const parts = cleaned.split(/\s+/).filter(w => /^[A-Za-z]/.test(w));
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return cleaned.slice(0, 2).toUpperCase();
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatRichText(text) {
    return escapeHtml(text).replace(/\[\[([a-z0-9_]+)\|([^\]]+)\]\]/gi, (_, pid, label) => {
      return `<span class="rel-link" data-jump="${pid}">${label}</span>`;
    });
  }

  function gmapsUrl(loc) {
    return `https://www.google.com/maps/search/?api=1&query=${loc.lat.toFixed(5)},${loc.lon.toFixed(5)}`;
  }

  // ================= BUILD TRADITIONAL PARCHMENT TREE =================
  function renderTree() {
    stage.style.width = `${STAGE_W}px`;
    stage.style.height = `${STAGE_H}px`;
    svgLines.setAttribute('width', STAGE_W);
    svgLines.setAttribute('height', STAGE_H);
    svgLines.setAttribute('viewBox', `0 0 ${STAGE_W} ${STAGE_H}`);

    // Generation etched watermarks along top of parchment
    const genHeaders = [
      { x: CX - 360,  label: 'Parents' },
      { x: CX - 760,  label: 'Grandparents & Aunts/Uncles' },
      { x: CX - 1180, label: 'Great-Grandparents' },
      { x: CX - 1600, label: '2× Great' },
      { x: CX - 2020, label: '3× Great' },
      { x: CX - 2440, label: '4× Great · 1600s–1700s' },
      { x: CX - 2840, label: '1500s–1600s Tudor Forebears' },
      { x: CX + 360,  label: 'Parents' },
      { x: CX + 760,  label: 'Grandparents & Aunts/Uncles' },
      { x: CX + 1180, label: 'Great-Grandparents' },
      { x: CX + 1600, label: '2× Great' },
      { x: CX + 2020, label: '3× Great · 1600s–1800s' },
      { x: CX + 2440, label: '4× Great · 1650–1790' },
      { x: CX + 2840, label: '5×–6× Great · 1565–1750' }
    ];
    genHeaders.forEach(g => {
      const el = document.createElement('div');
      el.className = 'gen-watermark';
      el.style.left = `${g.x}px`;
      el.style.top = `68px`;
      el.textContent = g.label;
      nodesWrap.appendChild(el);
    });

    // 1. Draw smooth heirloom SVG pedigree curves
    const ptOf = (id) => {
      if (id === 'CENTER_GEOFF') return { x: CX - 155, y: CY };
      if (id === 'CENTER_TESSA') return { x: CX + 155, y: CY };
      const p = LAYOUT[id];
      return p ? { x: p.x, y: p.y } : null;
    };

    const svgFrag = [];
    EDGES.forEach(([a, b, style]) => {
      const p1 = ptOf(a), p2 = ptOf(b);
      if (!p1 || !p2) return;
      const mx = (p1.x + p2.x) / 2;
      const d = `M ${p1.x} ${p1.y} C ${mx} ${p1.y}, ${mx} ${p2.y}, ${p2.x} ${p2.y}`;
      let stroke = '#a57a2e', width = 1.5, dash = '';
      if (style === 'direct-p') { stroke = '#1e4d3b'; width = 2.1; }
      else if (style === 'direct-m') { stroke = '#7e2629'; width = 2.1; }
      else if (style === 'couple') { stroke = '#a57a2e'; width = 1.9; dash = '4 3'; }
      else { stroke = '#9b7b4c'; width = 1.2; dash = '3 4'; }
      svgFrag.push(`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" ${dash ? `stroke-dasharray="${dash}"` : ''} opacity="0.68" />`);
    });
    svgLines.innerHTML = svgFrag.join('');

    // 2. Render Center Cartouche: Geoffrey & Tessa (noting Kristian & Philip)
    const center = document.createElement('div');
    center.className = 'center-cartouche';
    center.style.left = `${CX}px`;
    center.style.top = `${CY}px`;
    center.innerHTML = `
      <div class="center-kicker">The Heart of the Tree</div>
      <div class="center-couple">
        <div class="center-spouse" data-pid="geoffrey_frank_linnell">
          <span class="sp-name">Geoffrey Frank Linnell</span>
          <span class="sp-dates">b. 19 March 1944</span>
        </div>
        <div class="center-amp">&amp;</div>
        <div class="center-spouse" data-pid="tessa_mary_calvert">
          <span class="sp-name">Tessa Mary Ogilvie Calvert</span>
          <span class="sp-dates">b. March 1944</span>
        </div>
      </div>
      <div class="center-children">Parents of <strong>Kristian</strong> &amp; <strong>Philip</strong></div>
    `;
    nodesWrap.appendChild(center);

    center.querySelectorAll('.center-spouse').forEach(sp => {
      const pid = sp.dataset.pid;
      sp.addEventListener('click', (e) => {
        if (performance.now() < suppressClickUntil) return;
        e.stopPropagation();
        openPerson(pid, true);
      });
    });

    // 3. Render every placed ancestor, spouse, sibling & 1500s-1600s node
    Object.entries(LAYOUT).forEach(([id, pos]) => {
      const p = peopleById[id];
      if (!p) return;
      const tier = pos.tier || p.tier || 'standard';
      const el = document.createElement('div');
      el.className = `tree-node branch-${p.branch} tier-${tier} ${pos.direct ? 'is-direct' : 'is-collateral'}`;
      el.dataset.pid = id;
      el.style.left = `${pos.x}px`;
      el.style.top = `${pos.y}px`;

      const photos = p.photos || [];
      const locs = p.locations || [];
      const firstImg = photos.find(ph => !ph.src.includes('/clippings/')) || photos[0];
      const avatarHtml = firstImg
        ? `<img src="${escapeHtml(firstImg.src)}" alt="${escapeHtml(p.name)}" loading="lazy" />`
        : initialsOf(p.shortName || p.name);

      const displayName = p.shortName || p.name.replace(/\s*\([^)]*\)\s*$/, '');
      const relLabel = p.kinship ? `(${p.kinship})` : '';

      el.innerHTML = `
        <div class="node-avatar">${avatarHtml}</div>
        <div class="node-text">
          <div class="node-name">${tier === 'featured' ? '<span class="featured-star" title="Richly documented biography">★</span>' : ''}${escapeHtml(displayName)}</div>
          ${relLabel ? `<div class="node-rel">${escapeHtml(relLabel)}</div>` : ''}
          <div class="node-meta">
            <span>${escapeHtml(p.dates || '')}</span>
            <span class="node-badges">
              ${photos.length ? `<span title="${photos.length} photos &amp; clippings">✦${photos.length}</span>` : ''}
              ${locs.length ? `<span title="${locs.length} map pins">⌖${locs.length}</span>` : ''}
            </span>
          </div>
        </div>
      `;

      el.addEventListener('click', (e) => {
        if (performance.now() < suppressClickUntil) return;
        e.stopPropagation();
        openPerson(id, true);
      });

      nodesWrap.appendChild(el);
    });

    // 4. Build Bottom Ancient & Medieval Tabs (anchored in Geoff & Tessa)
    const ancientList = [
      { id: 'ancient_linnell', label: "Geoff's Linnell Roots (de Lunel, 1181–1654)" },
      { id: 'ancient_calvert', label: "Tessa's Calvert Roots (1269–1813)" },
      { id: 'ancient_sowerby_ogilvie_macklam', label: "Tessa's Ogilvie · Sowerby · Macklam Roots" },
      { id: 'ancient_paternal_allied', label: "Geoff's Kay · Ó Donnabháin · Loughton Roots" },
      { id: 'dickens_calvert_verdict', label: 'Dickens–Calvert Verdict' }
    ];
    const tabsWrap = document.getElementById('ancient-tabs');
    ancientList.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ancient-tab';
      btn.dataset.aid = item.id;
      btn.textContent = item.label;
      btn.addEventListener('click', () => toggleAncientTab(item.id));
      tabsWrap.appendChild(btn);
    });
  }

  // ================= EFFORTLESS DRAG & PINCH/SCROLL NAVIGATION =================
  const dragHintEl = document.getElementById('drag-hint');
  let hasDragged = false;
  let suppressClickUntil = 0;
  let animFrame = null;
  let velX = 0, velY = 0;
  let lastMoveTime = 0, lastMoveX = 0, lastMoveY = 0;

  function fadeHintOnce() {
    if (dragHintEl && !dragHintEl.classList.contains('faded')) {
      dragHintEl.classList.add('faded');
    }
  }

  function getFitScale() {
    const r = viewport.getBoundingClientRect();
    const padX = r.width < 700 ? 18 : 48;
    const padY = r.height < 600 ? 28 : 68;
    return Math.min((r.width - padX) / STAGE_W, (r.height - padY) / STAGE_H);
  }

  function getMinScale() {
    return Math.max(0.06, Math.min(0.16, getFitScale() * 0.85));
  }

  function getDefaultScale() {
    const r = viewport.getBoundingClientRect();
    if (r.width < 720) return Math.max(0.38, Math.min(0.56, r.width / 1050));
    return 0.72;
  }

  function clampScale(s) {
    return Math.max(getMinScale(), Math.min(1.65, s));
  }

  function applyTransform() {
    stage.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
  }

  function stopAnim() {
    if (animFrame) { cancelAnimationFrame(animFrame); animFrame = null; }
  }

  function animateTo(targetTx, targetTy, targetScale, duration = 260) {
    stopAnim();
    const s0 = scale, x0 = tx, y0 = ty;
    const s1 = clampScale(targetScale);
    const t0 = performance.now();
    function step(now) {
      const p = Math.min(1, (now - t0) / duration);
      const ease = 1 - Math.pow(1 - p, 3);
      scale = s0 + (s1 - s0) * ease;
      tx = x0 + (targetTx - x0) * ease;
      ty = y0 + (targetTy - y0) * ease;
      applyTransform();
      if (p < 1) animFrame = requestAnimationFrame(step);
      else animFrame = null;
    }
    animFrame = requestAnimationFrame(step);
  }

  function startInertia() {
    stopAnim();
    if (Math.hypot(velX, velY) < 0.35) return;
    function glide() {
      velX *= 0.91; velY *= 0.91;
      tx += velX * 16; ty += velY * 16;
      applyTransform();
      if (Math.hypot(velX, velY) > 0.12) animFrame = requestAnimationFrame(glide);
      else animFrame = null;
    }
    animFrame = requestAnimationFrame(glide);
  }

  function centerOn(wx, wy, targetScale = scale, smooth = false) {
    const r = viewport.getBoundingClientRect();
    const s = clampScale(targetScale);
    const targetTx = r.width / 2 - wx * s;
    const targetTy = r.height / 2 - wy * s;
    if (smooth) {
      animateTo(targetTx, targetTy, s);
    } else {
      stopAnim();
      scale = s; tx = targetTx; ty = targetTy;
      applyTransform();
    }
  }

  function centerDefault(smooth = false) { centerOn(CX, CY - 15, getDefaultScale(), smooth); }
  function fitAll(smooth = true) { centerOn(CX, CY, getFitScale(), smooth); }

  function zoomAroundPoint(mx, my, factor) {
    stopAnim();
    const prev = scale;
    const next = clampScale(scale * factor);
    if (next === prev) return;
    scale = next;
    tx = mx - (mx - tx) * (scale / prev);
    ty = my - (my - ty) * (scale / prev);
    applyTransform();
  }

  // Mouse Drag ANYWHERE (even starting directly on top of a person card!)
  viewport.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    stopAnim();
    isDragging = true; hasDragged = false;
    dragStartX = e.clientX; dragStartY = e.clientY;
    startTx = tx; startTy = ty;
    velX = 0; velY = 0;
    lastMoveX = e.clientX; lastMoveY = e.clientY; lastMoveTime = performance.now();
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartX, dy = e.clientY - dragStartY;
    if (!hasDragged && Math.hypot(dx, dy) >= 6) {
      hasDragged = true;
      viewport.classList.add('dragging');
      fadeHintOnce();
    }
    if (hasDragged) {
      const now = performance.now();
      const dt = Math.max(8, now - lastMoveTime);
      velX = (e.clientX - lastMoveX) / dt; velY = (e.clientY - lastMoveY) / dt;
      lastMoveX = e.clientX; lastMoveY = e.clientY; lastMoveTime = now;
      tx = startTx + dx; ty = startTy + dy;
      applyTransform();
    }
  });

  window.addEventListener('mouseup', () => {
    if (!isDragging) return;
    isDragging = false;
    viewport.classList.remove('dragging');
    if (hasDragged) {
      suppressClickUntil = performance.now() + 260;
      startInertia();
    }
    hasDragged = false;
  });

  // Native Touch: 1-Finger Pan ANYWHERE + 2-Finger Pinch-to-Zoom
  let touchMode = 'none';
  let pinchStartDist = 0, pinchStartScale = 1, pinchWorldX = 0, pinchWorldY = 0;

  viewport.addEventListener('touchstart', (e) => {
    stopAnim();
    if (e.touches.length === 1) {
      touchMode = 'pan'; hasDragged = false;
      const t = e.touches[0];
      dragStartX = t.clientX; dragStartY = t.clientY;
      startTx = tx; startTy = ty;
      velX = 0; velY = 0;
      lastMoveX = t.clientX; lastMoveY = t.clientY; lastMoveTime = performance.now();
    } else if (e.touches.length === 2) {
      e.preventDefault();
      touchMode = 'pinch'; hasDragged = true; fadeHintOnce();
      const [t1, t2] = [e.touches[0], e.touches[1]];
      const r = viewport.getBoundingClientRect();
      const midX = (t1.clientX + t2.clientX) / 2 - r.left;
      const midY = (t1.clientY + t2.clientY) / 2 - r.top;
      pinchStartDist = Math.max(10, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));
      pinchStartScale = scale;
      pinchWorldX = (midX - tx) / scale;
      pinchWorldY = (midY - ty) / scale;
    }
  }, { passive: false });

  viewport.addEventListener('touchmove', (e) => {
    if (touchMode === 'pan' && e.touches.length === 1) {
      const t = e.touches[0];
      const dx = t.clientX - dragStartX, dy = t.clientY - dragStartY;
      if (!hasDragged && Math.hypot(dx, dy) >= 7) { hasDragged = true; fadeHintOnce(); }
      if (hasDragged) {
        e.preventDefault();
        const now = performance.now();
        const dt = Math.max(8, now - lastMoveTime);
        velX = (t.clientX - lastMoveX) / dt; velY = (t.clientY - lastMoveY) / dt;
        lastMoveX = t.clientX; lastMoveY = t.clientY; lastMoveTime = now;
        tx = startTx + dx; ty = startTy + dy;
        applyTransform();
      }
    } else if (touchMode === 'pinch' && e.touches.length === 2) {
      e.preventDefault();
      const [t1, t2] = [e.touches[0], e.touches[1]];
      const r = viewport.getBoundingClientRect();
      const midX = (t1.clientX + t2.clientX) / 2 - r.left;
      const midY = (t1.clientY + t2.clientY) / 2 - r.top;
      const dist = Math.max(10, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));
      scale = clampScale(pinchStartScale * (dist / pinchStartDist));
      tx = midX - pinchWorldX * scale;
      ty = midY - pinchWorldY * scale;
      applyTransform();
    }
  }, { passive: false });

  viewport.addEventListener('touchend', (e) => {
    if (e.touches.length === 1 && touchMode === 'pinch') {
      touchMode = 'pan';
      const t = e.touches[0];
      dragStartX = t.clientX; dragStartY = t.clientY;
      startTx = tx; startTy = ty; hasDragged = true;
      return;
    }
    if (e.touches.length === 0) {
      if (hasDragged) {
        suppressClickUntil = performance.now() + 300;
        if (touchMode === 'pan') startInertia();
      }
      hasDragged = false; touchMode = 'none';
    }
  });

  // Wheel / Trackpad: Pinch-Zoom, Two-Finger Horizontal Swipe, or Scroll Zoom
  viewport.addEventListener('wheel', (e) => {
    e.preventDefault();
    fadeHintOnce();
    const r = viewport.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    if (e.ctrlKey) {
      zoomAroundPoint(mx, my, Math.exp(-e.deltaY * 0.01));
      return;
    }
    if (Math.abs(e.deltaX) > 1.5 || e.shiftKey) {
      stopAnim();
      tx -= (e.shiftKey && e.deltaX === 0 ? e.deltaY : e.deltaX);
      ty -= (e.shiftKey && e.deltaX === 0 ? 0 : e.deltaY);
      applyTransform();
      return;
    }
    zoomAroundPoint(mx, my, Math.exp(-e.deltaY * 0.0022));
  }, { passive: false });

  document.getElementById('btn-zoom-center').addEventListener('click', () => centerDefault(true));
  document.getElementById('btn-zoom-fit').addEventListener('click', () => fitAll(true));

  viewport.addEventListener('click', (e) => {
    if (performance.now() < suppressClickUntil) return;
    if (!e.target.closest('.tree-node, .center-spouse')) closeDrawer();
  });

  // ================= SINGLE-PERSON HEIRLOOM DOSSIER & MINI-MAP =================
  function renderMiniMap(containerId, existingMap, locIds, color) {
    const locs = (locIds || []).map(id => locById[id]).filter(Boolean);
    if (existingMap) { existingMap.remove(); }
    if (!locs.length) return null;

    const map = L.map(containerId, { zoomControl: true, attributionControl: false });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(map);

    const bounds = [];
    locs.forEach((loc, i) => {
      bounds.push([loc.lat, loc.lon]);
      const icon = L.divIcon({
        className: 'mini-pin-wrap',
        html: `<div style="width:20px;height:20px;border-radius:50%;background:${color};color:#fff;border:2px solid #fffdf7;font:700 10px Inter,sans-serif;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 4px rgba(0,0,0,0.4);">${i + 1}</div>`,
        iconSize: [20, 20], iconAnchor: [10, 10]
      });
      L.marker([loc.lat, loc.lon], { icon }).addTo(map)
        .bindPopup(`<strong>${escapeHtml(loc.name)}</strong><br/><a href="${gmapsUrl(loc)}" target="_blank" rel="noopener">Open in Google Maps ↗</a>`);
    });

    setTimeout(() => {
      map.invalidateSize();
      if (bounds.length === 1) map.setView(bounds[0], 13);
      else map.fitBounds(bounds, { padding: [26, 26], maxZoom: 13 });
    }, 120);
    return map;
  }

  function openPerson(pid, pin = true) {
    const p = peopleById[pid];
    if (!p) return;
    closeAncient();
    activePersonId = pid;
    isPinned = pin;

    document.querySelectorAll('.tree-node.active').forEach(n => n.classList.remove('active'));
    const nodeEl = document.querySelector(`.tree-node[data-pid="${pid}"]`);
    if (nodeEl) nodeEl.classList.add('active');

    const tag = document.getElementById('drawer-branch-tag');
    if (p.branch === 'paternal') {
      tag.textContent = 'Paternal · Linnell Lineage';
      tag.className = 'branch-tag tag-paternal';
    } else if (p.branch === 'maternal') {
      tag.textContent = 'Maternal · Calvert Lineage';
      tag.className = 'branch-tag tag-maternal';
    } else {
      tag.textContent = 'Union · Center of the Tree';
      tag.className = 'branch-tag tag-union';
    }
    document.getElementById('drawer-pin-badge').classList.toggle('hidden', !pin);
    document.getElementById('drawer-name').textContent = p.name;
    const kinStr = p.kinship ? `(${p.kinship}) · ` : '';
    document.getElementById('drawer-dates').textContent = `${kinStr}${p.dates || ''}`;
    document.getElementById('drawer-tagline').textContent = p.tagline || '';

    const gal = document.getElementById('drawer-gallery');
    const photos = p.photos || [];
    if (photos.length) {
      gal.classList.remove('hidden');
      gal.innerHTML = photos.map(ph => `
        <figure class="media-card" data-src="${escapeHtml(ph.src)}" data-cap="${escapeHtml(ph.caption || '')}">
          <img src="${escapeHtml(ph.src)}" alt="${escapeHtml(ph.caption || p.name)}" />
          <figcaption>${escapeHtml(ph.caption || '')}</figcaption>
        </figure>
      `).join('');
      gal.querySelectorAll('.media-card').forEach(card => {
        card.addEventListener('click', () => openLightbox(card.dataset.src, card.dataset.cap));
      });
    } else {
      gal.classList.add('hidden');
      gal.innerHTML = '';
    }

    const bioEl = document.getElementById('drawer-bio');
    bioEl.innerHTML = (p.bio || []).map(para => `<p>${formatRichText(para)}</p>`).join('');
    bioEl.querySelectorAll('.rel-link').forEach(a => {
      a.addEventListener('click', () => jumpToPerson(a.dataset.jump));
    });

    const srcWrap = document.getElementById('drawer-sources-wrap');
    const srcEl = document.getElementById('drawer-sources');
    const sources = p.sources || [];
    if (sources.length) {
      srcWrap.classList.remove('hidden');
      srcEl.innerHTML = sources.map(s => `<a class="source-pill" href="${escapeHtml(s.url)}" target="_blank" rel="noopener">${escapeHtml(s.label)} ↗</a>`).join('');
    } else {
      srcWrap.classList.add('hidden');
    }

    const mapWrap = document.getElementById('drawer-map-wrap');
    const locs = (p.locations || []).map(id => locById[id]).filter(Boolean);
    const branchColor = p.branch === 'paternal' ? '#1e4d3b' : '#7e2629';
    drawer.classList.remove('hidden');
    document.getElementById('drawer-scroll').scrollTop = 0;

    if (locs.length) {
      mapWrap.classList.remove('hidden');
      document.getElementById('drawer-loc-count').textContent = locs.length;
      document.getElementById('drawer-loc-list').innerHTML = locs.map((loc, i) => `
        <li>
          <span><span class="loc-num" style="background:${branchColor}">${i + 1}</span>${escapeHtml(loc.name)}</span>
          <span class="dir-links">
            <a class="gmap-link" href="map.html#loc=${encodeURIComponent(loc.id)}" target="_blank" rel="noopener">Walk Map ↗</a>
            <a class="gmap-link" href="${gmapsUrl(loc)}" target="_blank" rel="noopener">Google ↗</a>
          </span>
        </li>
      `).join('');
      personMiniMap = renderMiniMap('person-mini-map', personMiniMap, p.locations, branchColor);
    } else {
      mapWrap.classList.add('hidden');
    }
  }

  function closeDrawer() {
    isPinned = false; activePersonId = null;
    drawer.classList.add('hidden');
    document.querySelectorAll('.tree-node.active').forEach(n => n.classList.remove('active'));
  }
  document.getElementById('btn-close-drawer').addEventListener('click', closeDrawer);

  function jumpToPerson(pid) {
    const p = peopleById[pid];
    if (!p) return;
    switchToTree();
    if (p.branch === 'ancient') {
      toggleAncientTab(pid, true);
      return;
    }
    const pos = LAYOUT[pid] || { x: CX, y: CY };
    centerOn(pos.x, pos.y, Math.max(0.82, scale), true);
    openPerson(pid, true);
  }

  // ================= BOTTOM ANCIENT TABS =================
  function toggleAncientTab(aid, forceOpen = false) {
    if (!forceOpen && activeAncientId === aid && !ancientDrawer.classList.contains('hidden')) {
      closeAncient();
      return;
    }
    closeDrawer();
    const p = peopleById[aid];
    if (!p) return;
    activeAncientId = aid;

    document.querySelectorAll('.ancient-tab').forEach(b => b.classList.toggle('active', b.dataset.aid === aid));
    document.getElementById('ancient-title').textContent = p.name;
    document.getElementById('ancient-dates').textContent = `${p.dates || ''} · ${p.tagline || ''}`;

    const bioEl = document.getElementById('ancient-bio');
    bioEl.innerHTML = (p.bio || []).map(para => `<p>${formatRichText(para)}</p>`).join('');
    bioEl.querySelectorAll('.rel-link').forEach(a => {
      a.addEventListener('click', () => { closeAncient(); jumpToPerson(a.dataset.jump); });
    });

    const srcEl = document.getElementById('ancient-sources');
    srcEl.innerHTML = (p.sources || []).map(s => `<a class="source-pill" href="${escapeHtml(s.url)}" target="_blank" rel="noopener">${escapeHtml(s.label)} ↗</a>`).join('');

    const gal = document.getElementById('ancient-gallery');
    const photos = p.photos || [];
    gal.innerHTML = photos.map(ph => `
      <figure class="media-card" data-src="${escapeHtml(ph.src)}" data-cap="${escapeHtml(ph.caption || '')}">
        <img src="${escapeHtml(ph.src)}" alt="${escapeHtml(ph.caption || p.name)}" />
        <figcaption>${escapeHtml(ph.caption || '')}</figcaption>
      </figure>
    `).join('');
    gal.querySelectorAll('.media-card').forEach(c => c.addEventListener('click', () => openLightbox(c.dataset.src, c.dataset.cap)));

    ancientDrawer.classList.remove('hidden');

    const locs = (p.locations || []).map(id => locById[id]).filter(Boolean);
    document.getElementById('ancient-loc-list').innerHTML = locs.map((loc, i) => `
      <li>
        <span><span class="loc-num" style="background:#5b4125">${i + 1}</span>${escapeHtml(loc.name)}</span>
        <span class="dir-links">
          <a class="gmap-link" href="map.html#loc=${encodeURIComponent(loc.id)}" target="_blank" rel="noopener">Walk Map ↗</a>
          <a class="gmap-link" href="${gmapsUrl(loc)}" target="_blank" rel="noopener">Google ↗</a>
        </span>
      </li>
    `).join('');
    ancientMiniMap = renderMiniMap('ancient-mini-map', ancientMiniMap, p.locations, '#5b4125');
  }

  function closeAncient() {
    activeAncientId = null;
    ancientDrawer.classList.add('hidden');
    document.querySelectorAll('.ancient-tab.active').forEach(b => b.classList.remove('active'));
  }
  document.getElementById('btn-close-ancient').addEventListener('click', closeAncient);

  // ================= SEARCH RELATIVES ON TREE =================
  const searchInput = document.getElementById('tree-search');
  const searchDropdown = document.getElementById('search-results');
  searchInput.addEventListener('input', () => {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) { searchDropdown.classList.add('hidden'); return; }
    const hits = PEOPLE.filter(p => (p.name + ' ' + (p.shortName || '') + ' ' + (p.kinship || '') + ' ' + (p.tagline || '') + ' ' + (p.dates || '')).toLowerCase().includes(q)).slice(0, 14);
    if (!hits.length) {
      searchDropdown.innerHTML = `<div class="search-item"><span>No match found</span></div>`;
    } else {
      searchDropdown.innerHTML = hits.map(p => `
        <div class="search-item" data-pid="${p.id}">
          <strong>${escapeHtml(p.shortName || p.name)}</strong>
          <span>${escapeHtml(p.kinship ? `(${p.kinship}) · ${p.dates || ''}` : (p.dates || ''))}</span>
        </div>
      `).join('');
      searchDropdown.querySelectorAll('.search-item[data-pid]').forEach(it => {
        it.addEventListener('click', () => {
          searchDropdown.classList.add('hidden');
          searchInput.value = '';
          jumpToPerson(it.dataset.pid);
        });
      });
    }
    searchDropdown.classList.remove('hidden');
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-wrap')) searchDropdown.classList.add('hidden');
  });

  // ================= VIEW SWITCHING (TREE <-> WORLD MAP TAB) & LIGHTBOX =================
  const btnTree = document.getElementById('btn-view-tree');
  const btnMap = document.getElementById('btn-view-map');
  const treeView = document.getElementById('tree-view');
  const mapView = document.getElementById('world-map-view');
  const treeControls = document.getElementById('tree-controls');

  function switchToTree() {
    btnTree.classList.add('active');
    btnMap.classList.remove('active');
    treeView.classList.remove('hidden');
    treeControls.classList.remove('hidden');
    mapView.classList.add('hidden');
  }

  function switchToMap() {
    btnMap.classList.add('active');
    btnTree.classList.remove('active');
    treeView.classList.add('hidden');
    treeControls.classList.add('hidden');
    mapView.classList.remove('hidden');
    if (!worldMapApi && typeof window.initHeritageWorldMap === 'function') {
      worldMapApi = window.initHeritageWorldMap({
        mapElId: 'full-world-map',
        regionSelectId: 'map-region-filter',
        searchInputId: 'map-search',
        showingBadgeId: 'map-showing-badge',
        dirListId: 'map-dir-list',
        kmlBtnId: 'btn-export-kml',
        gpxBtnId: 'btn-export-gpx',
        branchBtns: { all: 'branch-all', paternal: 'branch-pat', maternal: 'branch-mat' },
        layerBtns: { osm: 'layer-osm', topo: 'layer-topo', sat: 'layer-sat', natgeo: 'layer-natgeo' },
        onSelectPerson: (pid) => jumpToPerson(pid)
      });
    } else if (worldMapApi && worldMapApi.map) {
      setTimeout(() => worldMapApi.map.invalidateSize(), 100);
    }
  }

  btnTree.addEventListener('click', switchToTree);
  btnMap.addEventListener('click', switchToMap);

  const lightbox = document.getElementById('lightbox');
  const lbImg = document.getElementById('lightbox-img');
  const lbCap = document.getElementById('lightbox-caption');
  function openLightbox(src, cap) {
    lbImg.src = src; lbCap.textContent = cap || '';
    lightbox.classList.remove('hidden');
  }
  function closeLightbox() {
    lightbox.classList.add('hidden'); lbImg.removeAttribute('src');
  }
  document.getElementById('btn-close-lightbox').addEventListener('click', closeLightbox);
  lightbox.addEventListener('click', (e) => { if (e.target === lightbox) closeLightbox(); });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!lightbox.classList.contains('hidden')) closeLightbox();
      else if (!ancientDrawer.classList.contains('hidden')) closeAncient();
      else closeDrawer();
    }
  });

  // ================= BOOT & DEEP-LINK SUPPORT (#person=<id> from map.html!) =================
  renderTree();
  centerDefault(false);

  function handleHash() {
    if (window.location.hash.startsWith('#person=')) {
      const pid = decodeURIComponent(window.location.hash.slice(8));
      setTimeout(() => jumpToPerson(pid), 120);
    }
  }
  window.addEventListener('hashchange', handleHash);
  handleHash();
})();
