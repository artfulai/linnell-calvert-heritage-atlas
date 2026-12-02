/* ==========================================================================
   THE LINNELL & CALVERT–SOWERBY–MACKLAM HERITAGE ATLAS
   Interactive Hover Tree, Single-Person Dossier & Synchronized World Map
   ========================================================================== */

(function () {
  'use strict';

  const PEOPLE = window.HERITAGE_PEOPLE || [];
  const LOCATIONS = window.HERITAGE_LOCATIONS || [];

  const personById = new Map(PEOPLE.map(p => [p.id, p]));
  const locById = new Map(LOCATIONS.map(l => [l.id, l]));

  const GENERATIONS = [
    { id: 0, title: 'Ancient & Medieval Origins', era: 'Pre-1066 – 1600 · Celtic, Viking, Anglo-Saxon & Norman Roots', ancient: true },
    { id: 1, title: 'Seventeenth & Eighteenth-Century Founders', era: '1565 – 1795 · Yeomen, Architects, Lapidaries, Huguenots & Cotton Pioneers' },
    { id: 2, title: 'Georgian & Regency Artisans, Explorers & Scholars', era: '1785 – 1845 · Naturalists, Plumbers, Millowners, Bootmakers & Rebels' },
    { id: 3, title: 'Victorian Naturalists, Inventors & Industrialists', era: '1840 – 1885 · Conchologists, Gold Prospectors, Roller-Skate & Rubber Pioneers' },
    { id: 4, title: 'Edwardian, Great War & Interwar Generation', era: '1872 – 1925 · Philatelists, Tunnellers, Master Builders & Hoteliers' },
    { id: 5, title: 'World War II, Mid-Century & Post-War Generation', era: '1905 – 1945 · Dunkirk, Gazala, Cassino, Athens, Stockport & Altrincham' },
    { id: 6, title: 'Modern Branches & Living Heritage', era: '1935 – Present · Britain, Australia, New Zealand & Beyond' }
  ];

  const REGION_BOUNDS = {
    world: [[62, -100], [-42, 178]],
    uk: [[58.8, -6.5], [49.9, 1.9]],
    london: [[51.63, -0.32], [51.39, 0.04]],
    midlands: [[52.78, -1.95], [52.05, -0.85]],
    europe: [[51.3, -2.0], [37.5, 25.0]],
    africa: [[33.0, -15.0], [3.5, 34.0]],
    anz: [[-3.0, 112.0], [-43.0, 176.0]]
  };

  let activeId = null;
  let lockedId = null;
  let activeFilter = 'all';
  let searchQuery = '';
  let worldAllMode = false;

  // Leaflet state
  let map = null;
  let markersLayer = null;
  let routeLayer = null;

  // DOM refs
  const treeBandsEl = document.getElementById('tree-bands');
  const treeStageEl = document.getElementById('tree-stage');
  const treePaneEl = document.getElementById('tree-pane');
  const svgEl = document.getElementById('tree-connectors');
  const dossierEl = document.getElementById('dossier-panel');
  const mapCaptionEl = document.getElementById('map-caption');
  const mapCountEl = document.getElementById('map-count');
  const mapPanelEl = document.getElementById('map-panel');
  const worldBtnEl = document.getElementById('world-all-btn');
  const searchInputEl = document.getElementById('search-input');
  const searchClearEl = document.getElementById('search-clear');

  const lightboxEl = document.getElementById('lightbox');
  const lightboxImgEl = document.getElementById('lightbox-img');
  const lightboxCapEl = document.getElementById('lightbox-caption');

  function init() {
    document.getElementById('stat-people').textContent = PEOPLE.length;
    document.getElementById('stat-places').textContent = LOCATIONS.length;

    initMap();
    renderTree();
    bindGlobalEvents();

    // Default showcase: Capt. Derrick George Calvert (or first person) on initial load, unlocked so hover glides freely
    const initial = personById.get('derrick_george_calvert') || PEOPLE[0];
    if (initial) {
      activatePerson(initial.id, false);
    }
    setTimeout(drawConnectors, 120);
  }

  /* ========================================================================
     MAP INITIALIZATION & PINPOINT RENDERING
     ======================================================================== */
  function initMap() {
    map = L.map('heritage-map', {
      zoomControl: true,
      scrollWheelZoom: true,
      worldCopyJump: true
    }).setView([52.5, -1.4], 6);

    // Antique-toned National Geographic World Map (free, no API key) + clean OpenStreetMap street layer at high zoom
    const natGeo = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/NatGeo_World_Map/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri &mdash; National Geographic',
      maxZoom: 16
    });
    const osmStreet = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    });
    natGeo.addTo(map);
    L.control.layers({ 'Heritage Atlas (NatGeo)': natGeo, 'Street Map (OSM)': osmStreet }, null, { position: 'bottomleft' }).addTo(map);

    routeLayer = L.layerGroup().addTo(map);
    markersLayer = L.layerGroup().addTo(map);
  }

  function makePinIcon(color, numberLabel) {
    const labelHtml = numberLabel ? `<span style="position:absolute;top:4px;left:0;right:0;text-align:center;color:#fffdf7;font-family:Inter,sans-serif;font-size:10px;font-weight:700;">${numberLabel}</span>` : '';
    return L.divIcon({
      className: 'custom-heritage-pin',
      html: `<div style="position:relative;width:24px;height:32px;">
        <svg viewBox="0 0 24 32" width="24" height="32" style="filter:drop-shadow(0 2px 4px rgba(24,14,4,0.45));">
          <path d="M12 0C5.4 0 0 5.4 0 12c0 8.5 12 20 12 20s12-11.5 12-20C24 5.4 18.6 0 12 0z" fill="${color}" stroke="#faf4e6" stroke-width="1.8"/>
          ${numberLabel ? '' : '<circle cx="12" cy="11.5" r="4" fill="#faf4e6"/>'}
        </svg>
        ${labelHtml}
      </div>`,
      iconSize: [24, 32],
      iconAnchor: [12, 31],
      popupAnchor: [0, -28]
    });
  }

  function branchColor(branch) {
    if (branch === 'maternal') return '#7e2629';
    if (branch === 'paternal') return '#1e4d3b';
    if (branch === 'ancient') return '#8f641b';
    if (branch === 'union') return '#4b345c';
    return '#7e2629';
  }

  function buildPopupHtml(loc) {
    const peopleList = (loc.people || []).slice(0, 5).join(' · ');
    const srcLink = loc.canonical_url
      ? `<a class="source-mini-link" href="${escapeAttr(loc.canonical_url)}" target="_blank" rel="noopener">Primary Source &nearr;</a>`
      : '';
    return `<div class="map-popup">
      <div class="popup-region">${escapeHtml(loc.region || '')}</div>
      <h4>${escapeHtml(loc.name)}</h4>
      <p>${escapeHtml(loc.summary || '')}</p>
      ${peopleList ? `<div class="popup-coords"><strong>Linked:</strong> ${escapeHtml(peopleList)}</div>` : ''}
      <div class="popup-coords">${Number(loc.lat).toFixed(5)}, ${Number(loc.lon).toFixed(5)} &middot; Precision: ${escapeHtml(loc.precision || 'verified')}</div>
      <div>
        <a class="gmaps-btn" href="${escapeAttr(loc.google_maps_url)}" target="_blank" rel="noopener">Open in Google Maps &nearr;</a>
        ${srcLink}
      </div>
    </div>`;
  }

  function updateMapForPerson(person) {
    if (!map) return;
    markersLayer.clearLayers();
    routeLayer.clearLayers();

    if (worldAllMode) {
      renderAllWorldLocations();
      return;
    }

    const locIds = (person && person.locations) ? person.locations : [];
    const personLocs = locIds.map(id => locById.get(id)).filter(Boolean);

    const color = branchColor(person ? person.branch : 'maternal');
    mapCaptionEl.innerHTML = `<span>${escapeHtml(person ? person.shortName || person.name : 'Heritage Map')}</span>
      <span class="map-count-badge" style="background:${color}">${personLocs.length} ${personLocs.length === 1 ? 'pin' : 'pins'}</span>`;

    if (!personLocs.length) {
      map.setView([52.5, -1.4], 5, { animate: true, duration: 0.45 });
      return;
    }

    const coords = [];
    personLocs.forEach((loc, idx) => {
      const pt = [loc.lat, loc.lon];
      coords.push(pt);
      const marker = L.marker(pt, {
        icon: makePinIcon(color, personLocs.length > 1 ? String(idx + 1) : '')
      }).bindPopup(buildPopupHtml(loc), { maxWidth: 290 });
      marker.bindTooltip(`${personLocs.length > 1 ? (idx + 1) + '. ' : ''}${loc.name}`, { direction: 'top', offset: [0, -26] });
      markersLayer.addLayer(marker);
    });

    if (coords.length > 1) {
      L.polyline(coords, {
        color: color,
        weight: 2.2,
        opacity: 0.65,
        dashArray: '6, 6'
      }).addTo(routeLayer);
    }

    if (coords.length === 1) {
      map.setView(coords[0], 11, { animate: true, duration: 0.45 });
    } else {
      const bounds = L.latLngBounds(coords);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12, animate: true, duration: 0.45 });
    }
  }

  function renderAllWorldLocations() {
    markersLayer.clearLayers();
    routeLayer.clearLayers();

    mapCaptionEl.innerHTML = `<span>All Verified Heritage Locations</span>
      <span class="map-count-badge" style="background:#8f641b">${LOCATIONS.length} pins</span>`;

    LOCATIONS.forEach(loc => {
      const reg = (loc.region || '').toLowerCase();
      let col = '#7e2629';
      if (reg.includes('midlands') || reg.includes('northern') || reg.includes('ireland')) col = '#1e4d3b';
      else if (reg.includes('europe') || reg.includes('africa')) col = '#9c5c19';
      else if (reg.includes('australia') || reg.includes('americas')) col = '#4b345c';

      const m = L.circleMarker([loc.lat, loc.lon], {
        radius: 6.5,
        fillColor: col,
        color: '#faf4e6',
        weight: 1.6,
        opacity: 1,
        fillOpacity: 0.88
      }).bindPopup(buildPopupHtml(loc), { maxWidth: 290 });
      m.bindTooltip(loc.name, { direction: 'top' });
      markersLayer.addLayer(m);
    });

    map.fitBounds(REGION_BOUNDS.world, { padding: [20, 20], animate: true });
  }

  /* ========================================================================
     TREE RENDERING
     ======================================================================== */
  function initialsOf(name) {
    const cleaned = name
      .replace(/\(.*?\)/g, '')
      .replace(/—.*$/g, '')
      .replace(/&.*$/g, '')
      .replace(/\/.*$/g, '')
      .replace(/^(Capt\.|Lt\.|2nd Lt\.|Pte\.|Rfn\.|Sgt\.|Dr\.|Rev\.|Sir|AB|House of|Ancient|The)\s+/i, '')
      .replace(/[^A-Za-z\s]/g, ' ')
      .trim();
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (!parts.length) return 'LC';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function renderTree() {
    treeBandsEl.innerHTML = '';

    GENERATIONS.forEach(gen => {
      const members = PEOPLE.filter(p => p.gen === gen.id);
      if (!members.length) return;

      const band = document.createElement('div');
      band.className = 'gen-band' + (gen.ancient ? ' gen-ancient' : '');
      band.dataset.gen = gen.id;

      band.innerHTML = `
        <div class="gen-header">
          <div class="gen-title">${escapeHtml(gen.title)}</div>
          <div class="gen-era">${escapeHtml(gen.era)}</div>
        </div>
      `;

      const cols = document.createElement('div');
      if (gen.ancient) {
        cols.className = 'gen-columns single-col';
        cols.appendChild(renderSideGroup('Ancient Clan & Surname Origins', 'ancient', members));
      } else {
        cols.className = 'gen-columns';
        const mat = members.filter(p => p.branch === 'maternal' || p.branch === 'union');
        const pat = members.filter(p => p.branch === 'paternal');
        if (mat.length) cols.appendChild(renderSideGroup('Maternal Lineages · Calvert · Sowerby · Macklam', 'maternal', mat));
        if (pat.length) cols.appendChild(renderSideGroup('Paternal Lineages · Linnell · Loughton · Kay · Donnaven', 'paternal', pat));
        if (!mat.length || !pat.length) cols.classList.add('single-col');
      }

      band.appendChild(cols);
      treeBandsEl.appendChild(band);
    });
  }

  function renderSideGroup(label, sideClass, members) {
    const grp = document.createElement('div');
    grp.className = 'side-group';
    grp.dataset.side = sideClass;

    const lbl = document.createElement('div');
    lbl.className = `side-label ${sideClass}`;
    lbl.textContent = label;
    grp.appendChild(lbl);

    const grid = document.createElement('div');
    grid.className = 'node-grid';

    members.forEach(p => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `person-node branch-${p.branch}` + (p.direct ? ' is-direct' : '');
      btn.dataset.id = p.id;

      const hasPhoto = Array.isArray(p.photos) && p.photos.length > 0 && !p.excludePhoto;
      const thumbHtml = hasPhoto
        ? `<img class="node-thumb" src="${escapeAttr(p.photos[0].src)}" alt="${escapeAttr(p.name)}" loading="lazy" />`
        : `<div class="node-monogram">${escapeHtml(initialsOf(p.name))}</div>`;

      const badges = [];
      if (p.direct) badges.push('<span class="mini-badge direct">Direct</span>');
      if (p.war) badges.push('<span class="mini-badge war">Service</span>');
      if (hasPhoto) badges.push('<span class="mini-badge photo">Photo</span>');

      btn.innerHTML = `
        ${thumbHtml}
        <div class="node-info">
          <div class="node-name">${escapeHtml(p.shortName || p.name)}</div>
          <div class="node-meta">${escapeHtml(p.dates || '')}${p.roleShort ? ' · ' + escapeHtml(p.roleShort) : ''}</div>
          ${badges.length ? `<div class="node-badges">${badges.join('')}</div>` : ''}
        </div>
      `;

      // HOVER: instant single-person switch when not locked
      btn.addEventListener('mouseenter', () => {
        if (!lockedId) {
          activatePerson(p.id, false);
        }
      });

      // CLICK: lock (or toggle unlock if already locked to this person)
      btn.addEventListener('click', () => {
        if (worldAllMode) {
          worldAllMode = false;
          worldBtnEl.classList.remove('active');
          worldBtnEl.textContent = 'Explore All World Locations';
        }
        if (lockedId === p.id) {
          lockedId = null;
          activatePerson(p.id, false);
        } else {
          lockedId = p.id;
          activatePerson(p.id, true);
        }
      });

      grid.appendChild(btn);
    });

    grp.appendChild(grid);
    return grp;
  }

  /* ========================================================================
     SINGLE-PERSON DOSSIER RENDERER + INLINE RELATIVE HYPERLINKS
     ======================================================================== */
  function renderInlineLinks(text) {
    // Parse [[person_id|Display Text]] into interactive clickable family links!
    const parts = [];
    const regex = /\[\[([a-z0-9_]+)\|([^\]]+)\]\]/gi;
    let last = 0;
    let m;
    while ((m = regex.exec(text)) !== null) {
      if (m.index > last) {
        parts.push(escapeHtml(text.slice(last, m.index)));
      }
      const targetId = m[1];
      const label = m[2];
      const target = personById.get(targetId);
      if (target) {
        const cls = target.branch === 'paternal' ? 'rel-link paternal-ref'
          : target.branch === 'ancient' ? 'rel-link ancient-ref' : 'rel-link';
        parts.push(`<a class="${cls}" href="#${escapeAttr(targetId)}" data-jump="${escapeAttr(targetId)}">${escapeHtml(label)}</a>`);
      } else {
        parts.push(`<strong>${escapeHtml(label)}</strong>`);
      }
      last = regex.lastIndex;
    }
    if (last < text.length) {
      parts.push(escapeHtml(text.slice(last)));
    }
    return parts.join('');
  }

  function renderDossier(person) {
    if (!person) return;

    const branchLabels = {
      maternal: 'Maternal Lineage · Calvert–Sowerby–Macklam',
      paternal: 'Paternal Lineage · Linnell–Loughton–Kay–Donnaven',
      ancient: 'Ancient & Medieval Clan Origins',
      union: 'Modern Union · Calvert–Linnell'
    };

    const isLocked = lockedId === person.id;
    const lockHtml = isLocked
      ? `<button class="lock-pill locked" id="toggle-lock-btn" title="Click or press Esc to resume free hover">Locked &middot; Click to Unlock</button>`
      : `<button class="lock-pill" id="toggle-lock-btn" title="Click card or person to lock">Hover Preview &middot; Click to Lock</button>`;

    // Photos (strictly respecting excludePhoto for Philip, Dad, Mum & Kristian)
    let photosHtml = '';
    if (!person.excludePhoto && Array.isArray(person.photos) && person.photos.length) {
      const cards = person.photos.map(ph => `
        <figure class="photo-card" data-full="${escapeAttr(ph.src)}" data-cap="${escapeAttr(ph.caption)}">
          <img src="${escapeAttr(ph.src)}" alt="${escapeAttr(ph.caption)}" loading="lazy" />
          <figcaption>${escapeHtml(ph.caption)}</figcaption>
        </figure>
      `).join('');
      photosHtml = `<div class="dossier-photos">${cards}</div>`;
    }

    // Biography paragraphs with inline clickable relative hyperlinks
    const bioParas = (Array.isArray(person.bio) ? person.bio : [person.bio || ''])
      .filter(Boolean)
      .map(para => `<p>${renderInlineLinks(para)}</p>`)
      .join('');

    // Kinship chips (Parents, Spouses, Children)
    const chips = [];
    (person.parents || []).forEach(pid => {
      const rel = personById.get(pid);
      if (rel) chips.push(`<button type="button" class="kin-chip" data-jump="${escapeAttr(pid)}"><span>Parent</span>${escapeHtml(rel.shortName || rel.name)}</button>`);
    });
    (person.spouses || []).forEach(sid => {
      const rel = personById.get(sid);
      if (rel) chips.push(`<button type="button" class="kin-chip" data-jump="${escapeAttr(sid)}"><span>Partner</span>${escapeHtml(rel.shortName || rel.name)}</button>`);
    });
    const children = PEOPLE.filter(c => (c.parents || []).includes(person.id));
    children.forEach(c => {
      chips.push(`<button type="button" class="kin-chip" data-jump="${escapeAttr(c.id)}"><span>Child</span>${escapeHtml(c.shortName || c.name)}</button>`);
    });
    const kinHtml = chips.length ? `<div class="kin-row">${chips.join('')}</div>` : '';

    // Primary Source Links
    let sourcesHtml = '';
    if (Array.isArray(person.sources) && person.sources.length) {
      const pills = person.sources.map(s =>
        `<a class="source-pill" href="${escapeAttr(s.url)}" target="_blank" rel="noopener">${escapeHtml(s.label)} &nearr;</a>`
      ).join('');
      sourcesHtml = `<div class="sources-section">
        <div class="sources-label">Primary Sources, Archives, Battles &amp; Patents</div>
        <div class="sources-list">${pills}</div>
      </div>`;
    }

    // Location list quick-buttons for THIS person
    const personLocs = (person.locations || []).map(id => locById.get(id)).filter(Boolean);
    let placesBarHtml = '';
    if (personLocs.length) {
      const locBtns = personLocs.map((loc, idx) =>
        `<a class="source-pill" href="${escapeAttr(loc.google_maps_url)}" target="_blank" rel="noopener">${personLocs.length > 1 ? (idx + 1) + '. ' : ''}${escapeHtml(loc.name.split(',')[0])} (Maps &nearr;)</a>`
      ).join('');
      placesBarHtml = `<div class="sources-section">
        <div class="sources-label">Pinpoint Places for ${escapeHtml(person.shortName || person.name)}</div>
        <div class="sources-list">${locBtns}</div>
      </div>`;
    }

    dossierEl.innerHTML = `
      <div class="dossier-status-bar">
        <span class="branch-tag ${person.branch}">${escapeHtml(branchLabels[person.branch] || person.branch)}</span>
        ${lockHtml}
      </div>
      <h2 class="dossier-title">${escapeHtml(person.name)}</h2>
      <div class="dossier-dates">${escapeHtml(person.dates || '')}${person.relation ? ' &middot; ' + escapeHtml(person.relation) : ''}</div>
      ${person.tagline ? `<p class="dossier-tagline">${escapeHtml(person.tagline)}</p>` : ''}
      ${photosHtml}
      <div class="dossier-bio">${bioParas}</div>
      ${kinHtml}
      ${placesBarHtml}
      ${sourcesHtml}
    `;

    dossierEl.scrollTop = 0;

    // Bind lock button
    const lockBtn = document.getElementById('toggle-lock-btn');
    if (lockBtn) {
      lockBtn.addEventListener('click', () => {
        if (lockedId === person.id) {
          lockedId = null;
          activatePerson(person.id, false);
        } else {
          lockedId = person.id;
          activatePerson(person.id, true);
        }
      });
    }

    // Bind photo lightbox clicks
    dossierEl.querySelectorAll('.photo-card').forEach(card => {
      card.addEventListener('click', () => {
        openLightbox(card.dataset.full, card.dataset.cap);
      });
    });

    // Bind inline relative links & kinship chips
    dossierEl.querySelectorAll('[data-jump]').forEach(el => {
      el.addEventListener('click', e => {
        e.preventDefault();
        const tid = el.dataset.jump;
        jumpToPerson(tid);
      });
    });
  }

  /* ========================================================================
     ACTIVATION, KINSHIP HIGHLIGHTING & SVG CONNECTORS
     ======================================================================== */
  function collectAncestors(id, acc = new Set()) {
    const p = personById.get(id);
    if (!p) return acc;
    (p.parents || []).forEach(pid => {
      if (!acc.has(pid)) {
        acc.add(pid);
        collectAncestors(pid, acc);
      }
    });
    return acc;
  }

  function collectDescendants(id, acc = new Set()) {
    PEOPLE.forEach(c => {
      if ((c.parents || []).includes(id) && !acc.has(c.id)) {
        acc.add(c.id);
        collectDescendants(c.id, acc);
      }
    });
    return acc;
  }

  function activatePerson(id, isLockAction) {
    const person = personById.get(id);
    if (!person) return;
    activeId = id;

    const ancestors = collectAncestors(id);
    const descendants = collectDescendants(id);
    const spouses = new Set(person.spouses || []);

    document.querySelectorAll('.person-node').forEach(node => {
      const nid = node.dataset.id;
      node.classList.toggle('is-active', nid === id);
      node.classList.toggle('is-locked', nid === lockedId);
      const isKin = ancestors.has(nid) || descendants.has(nid) || spouses.has(nid);
      node.classList.toggle('is-kin', isKin);
      node.classList.toggle('is-dimmed', nid !== id && !isKin && !searchQuery);
    });

    renderDossier(person);
    updateMapForPerson(person);
    highlightConnectors(id, ancestors, descendants);
  }

  function jumpToPerson(id) {
    const target = personById.get(id);
    if (!target) return;

    // Ensure visible under current filter
    const node = document.querySelector(`.person-node[data-id="${id}"]`);
    if (node && node.classList.contains('is-hidden')) {
      setFilter('all');
    }
    if (worldAllMode) {
      worldAllMode = false;
      worldBtnEl.classList.remove('active');
      worldBtnEl.textContent = 'Explore All World Locations';
    }
    lockedId = id;
    activatePerson(id, true);

    const freshNode = document.querySelector(`.person-node[data-id="${id}"]`);
    if (freshNode) {
      freshNode.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function drawConnectors() {
    if (!svgEl || !treeStageEl) return;
    const stageRect = treeStageEl.getBoundingClientRect();
    svgEl.setAttribute('width', stageRect.width);
    svgEl.setAttribute('height', stageRect.height);
    svgEl.innerHTML = '';

    const nodeRects = new Map();
    treeStageEl.querySelectorAll('.person-node:not(.is-hidden)').forEach(el => {
      const r = el.getBoundingClientRect();
      nodeRects.set(el.dataset.id, {
        cx: r.left - stageRect.left + r.width / 2,
        top: r.top - stageRect.top,
        bottom: r.bottom - stageRect.top
      });
    });

    const frag = document.createDocumentFragment();
    PEOPLE.forEach(child => {
      const cBox = nodeRects.get(child.id);
      if (!cBox) return;
      (child.parents || []).forEach(pid => {
        const pBox = nodeRects.get(pid);
        if (!pBox) return;
        const midY = (pBox.bottom + cBox.top) / 2;
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', `M ${pBox.cx} ${pBox.bottom} C ${pBox.cx} ${midY}, ${cBox.cx} ${midY}, ${cBox.cx} ${cBox.top}`);
        path.setAttribute('class', 'conn-line' + (child.dashedParent ? ' dashed' : ''));
        path.dataset.parent = pid;
        path.dataset.child = child.id;
        path.dataset.branch = child.branch;
        frag.appendChild(path);
      });
    });
    svgEl.appendChild(frag);

    if (activeId) {
      highlightConnectors(activeId, collectAncestors(activeId), collectDescendants(activeId));
    }
  }

  function highlightConnectors(id, ancestors, descendants) {
    const chainUp = new Set([id, ...ancestors]);
    const chainDown = new Set([id, ...descendants]);
    svgEl.querySelectorAll('.conn-line').forEach(line => {
      const p = line.dataset.parent;
      const c = line.dataset.child;
      const isUp = chainUp.has(p) && chainUp.has(c);
      const isDown = chainDown.has(p) && chainDown.has(c);
      line.classList.toggle('active-ancestor', isUp);
      line.classList.toggle('active-descendant', isDown && line.dataset.branch !== 'paternal');
      line.classList.toggle('active-paternal', isDown && line.dataset.branch === 'paternal');
      line.classList.toggle('dimmed', !isUp && !isDown);
    });
  }

  /* ========================================================================
     FILTERS, SEARCH & GLOBAL CONTROLS
     ======================================================================== */
  function setFilter(filterName) {
    activeFilter = filterName;
    document.querySelectorAll('.filter-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.filter === filterName);
    });
    applyVisibility();
  }

  function applyVisibility() {
    const q = searchQuery.trim().toLowerCase();

    PEOPLE.forEach(p => {
      let ok = true;
      if (activeFilter === 'maternal') ok = (p.branch === 'maternal' || p.branch === 'union');
      else if (activeFilter === 'paternal') ok = (p.branch === 'paternal' || p.branch === 'union');
      else if (activeFilter === 'ancient') ok = (p.branch === 'ancient');
      else if (activeFilter === 'photos') ok = (!p.excludePhoto && Array.isArray(p.photos) && p.photos.length > 0);
      else if (activeFilter === 'war') ok = Boolean(p.war);

      if (ok && q) {
        const locNames = (p.locations || []).map(id => (locById.get(id)?.name || '')).join(' ');
        const haystack = [p.name, p.shortName, p.dates, p.tagline, p.roleShort, (p.bio || []).join(' '), locNames].join(' ').toLowerCase();
        ok = haystack.includes(q);
      }

      const el = document.querySelector(`.person-node[data-id="${p.id}"]`);
      if (el) {
        el.classList.toggle('is-hidden', !ok);
        if (q && ok) el.classList.remove('is-dimmed');
      }
    });

    // Hide empty bands & side-groups cleanly
    document.querySelectorAll('.gen-band').forEach(band => {
      const visCount = band.querySelectorAll('.person-node:not(.is-hidden)').length;
      band.style.display = visCount ? '' : 'none';
      band.querySelectorAll('.side-group').forEach(sg => {
        const sVis = sg.querySelectorAll('.person-node:not(.is-hidden)').length;
        sg.style.display = sVis ? '' : 'none';
      });
      const cols = band.querySelector('.gen-columns');
      if (cols) {
        const visibleGroups = Array.from(band.querySelectorAll('.side-group')).filter(sg => sg.style.display !== 'none').length;
        cols.classList.toggle('single-col', visibleGroups <= 1);
      }
    });

    requestAnimationFrame(drawConnectors);
  }

  function openLightbox(src, caption) {
    lightboxImgEl.src = src;
    lightboxImgEl.alt = caption || '';
    lightboxCapEl.textContent = caption || '';
    lightboxEl.classList.add('open');
  }

  function closeLightbox() {
    lightboxEl.classList.remove('open');
    lightboxImgEl.src = '';
  }

  function bindGlobalEvents() {
    // Filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', () => setFilter(btn.dataset.filter));
    });

    // Search
    searchInputEl.addEventListener('input', () => {
      searchQuery = searchInputEl.value;
      searchClearEl.classList.toggle('visible', searchQuery.length > 0);
      applyVisibility();
      if (searchQuery.trim().length >= 2) {
        const firstVis = document.querySelector('.person-node:not(.is-hidden)');
        if (firstVis) activatePerson(firstVis.dataset.id, false);
      }
    });

    searchClearEl.addEventListener('click', () => {
      searchInputEl.value = '';
      searchQuery = '';
      searchClearEl.classList.remove('visible');
      applyVisibility();
    });

    // Explore All 171 World Locations toggle
    worldBtnEl.addEventListener('click', () => {
      worldAllMode = !worldAllMode;
      worldBtnEl.classList.toggle('active', worldAllMode);
      worldBtnEl.textContent = worldAllMode ? 'Return to Single-Person Pins' : 'Explore All World Locations';
      if (worldAllMode) {
        renderAllWorldLocations();
      } else {
        updateMapForPerson(personById.get(activeId));
      }
    });

    // Region quick-jump buttons
    document.querySelectorAll('.map-region-btn[data-region]').forEach(btn => {
      btn.addEventListener('click', () => {
        const r = btn.dataset.region;
        if (!worldAllMode) {
          worldAllMode = true;
          worldBtnEl.classList.add('active');
          worldBtnEl.textContent = 'Return to Single-Person Pins';
          renderAllWorldLocations();
        }
        if (REGION_BOUNDS[r]) {
          map.fitBounds(REGION_BOUNDS[r], { padding: [20, 20], animate: true });
        }
      });
    });

    // Fullscreen map toggle
    const expandBtn = document.getElementById('map-expand-btn');
    expandBtn.addEventListener('click', () => {
      const isFull = mapPanelEl.classList.toggle('fullscreen');
      expandBtn.textContent = isFull ? '✕ Close Full Map' : '⛶ Full Map';
      setTimeout(() => map.invalidateSize(), 120);
    });

    // Lightbox & Escape key
    document.getElementById('lightbox-close').addEventListener('click', closeLightbox);
    lightboxEl.addEventListener('click', e => {
      if (e.target === lightboxEl) closeLightbox();
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (lightboxEl.classList.contains('open')) {
          closeLightbox();
        } else if (mapPanelEl.classList.contains('fullscreen')) {
          mapPanelEl.classList.remove('fullscreen');
          expandBtn.textContent = '⛶ Full Map';
          setTimeout(() => map.invalidateSize(), 120);
        } else if (lockedId) {
          const prev = lockedId;
          lockedId = null;
          activatePerson(prev, false);
        }
      }
    });

    // Redraw connectors on resize
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        drawConnectors();
        if (map) map.invalidateSize();
      }, 150);
    });
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeAttr(str) {
    return escapeHtml(str).replace(/'/g, '&#39;');
  }

  document.addEventListener('DOMContentLoaded', init);
})();
