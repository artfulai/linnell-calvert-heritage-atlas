/* ============================================================================
   THE LINNELL & CALVERT GRAND FAMILY TREE (TRADITIONAL PARCHMENT EDITION)
   - Center: Geoffrey Frank Linnell & Tessa Mary Ogilvie Calvert (Kristian & Philip)
   - 579 Individually Placed Nodes (1520–Present, incl. Overnight Marathon Breakthroughs: 1684 Keswick Sowerbys, 1724 Goodred Settlement, 1749 Hill Top Macklam–Shaw–Jackson Line, 1739 Owston Ferry Loughtons, HMS Vernon Calvert–Crick & 150+ collateral kin)
   - 4 Visual Tiers: Featured (double gilded border), Standard, Compact, Mini
   - Elderly-Parent-Friendly Navigation: Drag anywhere + gentle zoom (zero clutter!)
   - Shared Walking World Map Tab (458 verified pins + gold Lunel glass markers + clickable relative links)
   ============================================================================ */
(function () {
  const PEOPLE = window.HERITAGE_PEOPLE || [];
  const LOCATIONS = window.HERITAGE_LOCATIONS || [];
  const HL = window.HERITAGE_LAYOUT || { STAGE_W: 7400, STAGE_H: 4400, CX: 3770, CY: 2050, COL_X: {}, LAYOUT: {}, FAMILIES: [], EXTRA_LINKS: [] };

  const STAGE_W = HL.STAGE_W;
  const STAGE_H = HL.STAGE_H;
  const CX = HL.CX;
  const CY = HL.CY;
  const COL_X = HL.COL_X || {};
  const LAYOUT = HL.LAYOUT || {};
  const FAMILIES = HL.FAMILIES || [];
  const EXTRA_LINKS = HL.EXTRA_LINKS || [];

  const peopleById = Object.fromEntries(PEOPLE.map(p => [p.id, p]));
  const locById = Object.fromEntries(LOCATIONS.map(l => [l.id, l]));

  // State
  let scale = 0.66;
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
  const groupsWrap = document.getElementById('tree-groups');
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

  // ================= BUILD TRADITIONAL ORTHOGONAL PARCHMENT TREE =================
  function cardHalfWidth(id) {
    if (id === 'CENTER_GEOFF' || id === 'CENTER_TESSA') return 182;
    const pos = LAYOUT[id];
    const t = pos ? pos.tier : 'standard';
    if (t === 'featured') return 128;
    if (t === 'mini') return 78;
    if (t === 'compact') return 103;
    return 118;
  }

  function cardHalfHeight(id) {
    if (id === 'CENTER_GEOFF' || id === 'CENTER_TESSA') return 66;
    const pos = LAYOUT[id];
    const t = pos ? pos.tier : 'standard';
    if (t === 'featured') return 50;
    if (t === 'mini') return 23;
    if (t === 'compact') return 36;
    return 44;
  }

  // Build crisp 90-degree orthogonal SVG path with subtle 7px corner fillets
  function orthoPath(pts, r = 7) {
    if (pts.length < 2) return '';
    // Deduplicate consecutive coincident points
    const clean = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const prev = clean[clean.length - 1];
      if (Math.hypot(pts[i][0] - prev[0], pts[i][1] - prev[1]) > 0.5) clean.push(pts[i]);
    }
    if (clean.length === 2) return `M ${clean[0][0]} ${clean[0][1]} L ${clean[1][0]} ${clean[1][1]}`;
    let d = `M ${clean[0][0]} ${clean[0][1]}`;
    for (let i = 1; i < clean.length - 1; i++) {
      const [x0, y0] = clean[i - 1];
      const [x1, y1] = clean[i];
      const [x2, y2] = clean[i + 1];
      const d1 = Math.hypot(x1 - x0, y1 - y0);
      const d2 = Math.hypot(x2 - x1, y2 - y1);
      const cr = Math.min(r, d1 / 2, d2 / 2);
      const ax = x1 - ((x1 - x0) / d1) * cr;
      const ay = y1 - ((y1 - y0) / d1) * cr;
      const bx = x1 + ((x2 - x1) / d2) * cr;
      const by = y1 + ((y2 - y1) / d2) * cr;
      d += ` L ${ax.toFixed(1)} ${ay.toFixed(1)} Q ${x1} ${y1} ${bx.toFixed(1)} ${by.toFixed(1)}`;
    }
    const last = clean[clean.length - 1];
    d += ` L ${last[0]} ${last[1]}`;
    return d;
  }

  function renderTree() {
    stage.style.width = `${STAGE_W}px`;
    stage.style.height = `${STAGE_H}px`;
    svgLines.setAttribute('width', STAGE_W);
    svgLines.setAttribute('height', STAGE_H);
    svgLines.setAttribute('viewBox', `0 0 ${STAGE_W} ${STAGE_H}`);

    // Generation etched watermarks aligned directly above true generation columns
    const genHeaders = [
      { x: COL_X.P0, label: 'Siblings & 1st Cousins' },
      { x: COL_X.P1, label: 'Parents & Aunts / Uncles' },
      { x: COL_X.P2, label: 'Grandparents & Siblings' },
      { x: COL_X.P3, label: 'Great-Grandparents' },
      { x: COL_X.P4, label: '2× Great-Grandparents' },
      { x: COL_X.P5, label: '3× Great-Grandparents' },
      { x: COL_X.P6, label: '4× Great · 1600s–1700s' },
      { x: COL_X.P7, label: '1500s Tudor Roots' },
      { x: COL_X.M0, label: 'Half-Sister & 1st Cousins' },
      { x: COL_X.M1, label: 'Parents, Aunts / Uncles & Cousins' },
      { x: COL_X.M2, label: 'Grandparents & Siblings' },
      { x: COL_X.M3, label: 'Great-Grandparents' },
      { x: COL_X.M4, label: '2× Great-Grandparents' },
      { x: COL_X.M5, label: '3× Great · 1600s–1800s' },
      { x: COL_X.M6, label: '4× Great · 1650–1790' },
      { x: COL_X.M7, label: '5×–6× Great · 1565–1750' }
    ];
    genHeaders.forEach(g => {
      if (!g.x) return;
      const el = document.createElement('div');
      el.className = 'gen-watermark';
      el.style.left = `${g.x}px`;
      el.style.top = `72px`;
      el.textContent = g.label;
      nodesWrap.appendChild(el);
    });

    const ptOf = (id) => {
      if (id === 'CENTER_GEOFF') return { x: CX, y: CY, edgeL: CX - 182, edgeR: CX + 182 };
      if (id === 'CENTER_TESSA') return { x: CX, y: CY, edgeL: CX - 182, edgeR: CX + 182 };
      const p = LAYOUT[id];
      if (!p) return null;
      const hw = cardHalfWidth(id);
      return { x: p.x, y: p.y, edgeL: p.x - hw, edgeR: p.x + hw };
    };

    // 1. Render Heirloom Sibling Group Frames behind sibling clusters
    if (groupsWrap) groupsWrap.innerHTML = '';
    FAMILIES.forEach(fam => {
      if (!fam.showBox) return;
      const kids = fam.children.filter(c => LAYOUT[c]);
      if (kids.length < 2) return;
      const xs = kids.map(c => LAYOUT[c].x);
      const topY = Math.min(...kids.map(c => LAYOUT[c].y - cardHalfHeight(c)));
      const botY = Math.max(...kids.map(c => LAYOUT[c].y + cardHalfHeight(c)));
      const centerX = xs[0];
      const maxHW = Math.max(...kids.map(c => cardHalfWidth(c)));
      const padX = 14;
      const box = document.createElement('div');
      box.className = `sibling-group-box sgb-${fam.branch}`;
      box.style.left = `${centerX - maxHW - padX}px`;
      box.style.top = `${topY - 26}px`;
      box.style.width = `${(maxHW + padX) * 2}px`;
      box.style.height = `${(botY - topY) + 38}px`;
      if (fam.label) {
        box.innerHTML = `<span class="sibling-group-label">${escapeHtml(fam.label)}</span>`;
      }
      if (groupsWrap) groupsWrap.appendChild(box);
    });

    // 2. Draw Traditional Orthogonal Family-Tree Brackets (Couples = Gold Double Bar + Sibling Comb)
    const svgBack = [];
    const svgFront = [];
    // Track vertical spine lanes per (gutterKey) to prevent overlapping vertical lines
    const usedSpines = {};
    function claimSpineX(gutterKey, idealX, yMin, yMax, dir) {
      const list = usedSpines[gutterKey] || (usedSpines[gutterKey] = []);
      let x = idealX;
      for (let tries = 0; tries < 24; tries++) {
        const clash = list.some(s => Math.abs(s.x - x) < 12 && !(yMax < s.yMin - 8 || yMin > s.yMax + 8));
        if (!clash) break;
        const step = Math.ceil((tries + 1) / 2) * 13 * (tries % 2 === 0 ? -dir : dir);
        x = idealX + step;
      }
      list.push({ x, yMin, yMax });
      return x;
    }

    FAMILIES.forEach(fam => {
      const pPts = fam.parents.map(id => ({ id, pt: ptOf(id) })).filter(x => x.pt);
      const cPts = fam.children.map(id => ({ id, pt: ptOf(id) })).filter(x => x.pt);
      if (!pPts.length || !cPts.length) return;

      const isPaternal = fam.branch === 'paternal';
      const dir = isPaternal ? 1 : -1; // +1 = paternal parents left -> children right; -1 = maternal right -> left
      const directColor = isPaternal ? '#1e4d3b' : '#7e2629';
      const sibColor = '#8a642e';
      const goldColor = '#b08434';

      // Parent anchor & couple marriage bar
      let trunkStartX, trunkStartY;
      const parentColX = pPts[0].pt.x;

      if (pPts.length === 2) {
        const pA = pPts[0].pt, pB = pPts[1].pt;
        const yTop = Math.min(pA.y, pB.y), yBot = Math.max(pA.y, pB.y);
        const yMid = (yTop + yBot) / 2;
        const isNonMarital = fam.id === 'fam_gbs3_eliza_calvert';
        const coupleOffset = isNonMarital ? 164 : 142;
        const coupleX = parentColX + dir * coupleOffset;
        const edgeA = dir > 0 ? pA.edgeR : pA.edgeL;
        const edgeB = dir > 0 ? pB.edgeR : pB.edgeL;

        // Horizontal ticks from both parents into the couple bar
        svgFront.push(`<path d="M ${edgeA} ${pA.y} L ${coupleX} ${pA.y}" fill="none" stroke="${goldColor}" stroke-width="2" />`);
        svgFront.push(`<path d="M ${edgeB} ${pB.y} L ${coupleX} ${pB.y}" fill="none" stroke="${goldColor}" stroke-width="2" />`);

        if (isNonMarital) {
          // Single refined dashed lineage bar for non-marital parents (GBS III & Eliza Clara)
          svgBack.push(`<path d="M ${coupleX} ${yTop} L ${coupleX} ${yBot}" fill="none" stroke="${directColor}" stroke-width="1.8" stroke-dasharray="5 4" opacity="0.82" />`);
        } else {
          // Traditional gold DOUBLE marriage bar (=) + wedding knot dot
          svgFront.push(`<path d="M ${coupleX - 2.2} ${yTop} L ${coupleX - 2.2} ${yBot}" fill="none" stroke="${goldColor}" stroke-width="1.6" />`);
          svgFront.push(`<path d="M ${coupleX + 2.2} ${yTop} L ${coupleX + 2.2} ${yBot}" fill="none" stroke="${goldColor}" stroke-width="1.6" />`);
        }
        svgFront.push(`<circle cx="${coupleX}" cy="${yMid}" r="4.5" fill="#fff9eb" stroke="${goldColor}" stroke-width="2" />`);
        trunkStartX = coupleX + dir * 4.5;
        trunkStartY = yMid;
      } else {
        const pA = pPts[0].pt;
        trunkStartX = dir > 0 ? pA.edgeR : pA.edgeL;
        trunkStartY = pA.y;
      }

      // Compute orthogonal sibling comb spine cleanly in the gutter right beside the children
      const childX = cPts[0].pt.x;
      const maxChildHW = Math.max(...cPts.map(c => cardHalfWidth(c.id)));
      const boxMargin = fam.showBox ? 16 : 0;
      const gutterMid = (trunkStartX + (childX - dir * (maxChildHW + boxMargin))) / 2;
      const idealSpineX = cPts.length > 1
        ? (childX - dir * (maxChildHW + boxMargin + 26))
        : gutterMid;

      const allYs = [trunkStartY, ...cPts.map(c => c.pt.y)];
      const yMin = Math.min(...allYs);
      const yMax = Math.max(...allYs);
      const gutterKey = `${Math.round(parentColX / 100)}_${Math.round(childX / 100)}`;
      const spineX = claimSpineX(gutterKey, idealSpineX, yMin, yMax, dir);

      // Draw sibling comb branches (collateral/sibling tines first in antique bronze)
      cPts.forEach(({ id, pt }) => {
        const isDirect = id === fam.directChild;
        if (isDirect) return;
        const targetEdgeX = dir > 0 ? pt.edgeL : pt.edgeR;
        const d = orthoPath([
          [trunkStartX, trunkStartY],
          [spineX, trunkStartY],
          [spineX, pt.y],
          [targetEdgeX, pt.y]
        ], 7);
        svgBack.push(`<path d="${d}" fill="none" stroke="${sibColor}" stroke-width="1.6" opacity="0.72" />`);
      });

      // Draw the direct-line path on top in crisp rich Forest Green / Heritage Burgundy!
      if (fam.directChild) {
        const dc = cPts.find(c => c.id === fam.directChild);
        if (dc) {
          const targetEdgeX = dir > 0 ? dc.pt.edgeL : dc.pt.edgeR;
          const d = orthoPath([
            [trunkStartX, trunkStartY],
            [spineX, trunkStartY],
            [spineX, dc.pt.y],
            [targetEdgeX, dc.pt.y]
          ], 7);
          svgFront.push(`<path d="${d}" fill="none" stroke="${directColor}" stroke-width="2.4" opacity="0.92" />`);
        }
      }
    });

    // 3. Draw 5 subtle non-parental collateral/companion connectors (e.g. Gwendoline Housekeeper)
    EXTRA_LINKS.forEach(ex => {
      const p1 = ptOf(ex.from), p2 = ptOf(ex.to);
      if (!p1 || !p2) return;
      const sameCol = Math.abs(p1.x - p2.x) < 40;
      if (sameCol) {
        // Gentle short vertical dotted bracket on outer side of same column
        const sideDir = p1.x < CX ? -1 : 1;
        const bx = p1.x + sideDir * (Math.max(cardHalfWidth(ex.from), cardHalfWidth(ex.to)) + 18);
        const e1 = sideDir > 0 ? p1.edgeR : p1.edgeL;
        const e2 = sideDir > 0 ? p2.edgeR : p2.edgeL;
        const d = orthoPath([[e1, p1.y], [bx, p1.y], [bx, p2.y], [e2, p2.y]], 6);
        svgBack.push(`<path d="${d}" fill="none" stroke="#8a6c45" stroke-width="1.4" stroke-dasharray="4 4" opacity="0.75" />`);
        if (ex.label) {
          const ly = (p1.y + p2.y) / 2;
          svgFront.push(`<text x="${bx + sideDir * 6}" y="${ly + 3}" text-anchor="${sideDir > 0 ? 'start' : 'end'}" fill="#7a5e39" font-family="EB Garamond, serif" font-style="italic" font-size="11">${escapeHtml(ex.label)}</text>`);
        }
      } else {
        const dir = p2.x > p1.x ? 1 : -1;
        const e1 = dir > 0 ? p1.edgeR : p1.edgeL;
        const e2 = dir > 0 ? p2.edgeL : p2.edgeR;
        const mx = (e1 + e2) / 2;
        const d = orthoPath([[e1, p1.y], [mx, p1.y], [mx, p2.y], [e2, p2.y]], 6);
        svgBack.push(`<path d="${d}" fill="none" stroke="#8a6c45" stroke-width="1.4" stroke-dasharray="4 4" opacity="0.72" />`);
      }
    });

    svgLines.innerHTML = svgBack.join('') + svgFront.join('');

    // 4. Render Center Cartouche: Geoffrey & Tessa (noting Kristian & Philip)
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
          <span class="sp-dates">b. 20 March 1944</span>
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

    // 5. Render every placed ancestor, spouse, sibling & 1500s-1600s node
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

    // 6. Build 3x-Larger Bottom Ancient & Medieval Chapters (4 Cards)
    const ancientList = [
      {
        id: 'ancient_linnell',
        kicker: 'Paternal · 1181–1654',
        title: "Geoff's Linnell Roots",
        sub: "1198 Normandy Bessin vs. Lunel, France & Tudor Northants"
      },
      {
        id: 'ancient_calvert',
        kicker: 'Maternal · 1269–1813',
        title: "Tessa's Calvert Roots",
        sub: "Yorkshire calf-herdsmen to Thomas Girtin's Devon & St Winnow"
      },
      {
        id: 'ancient_sowerby_ogilvie_macklam',
        kicker: 'Maternal · 1086–1777',
        title: "Tessa's Ogilvie · Sowerby · Macklam Roots",
        sub: "Temple Sowerby Templars, Battle of Arbroath (1446) & Killaghy Castle"
      },
      {
        id: 'ancient_paternal_allied',
        kicker: 'Paternal · 968–1626',
        title: "Geoff's Kay · Ó Donnabháin · Loughton Roots",
        sub: "Castle Donovan, House of Mowbray, Bury Kays & Redgrave Whitmells"
      }
    ];
    const tabsWrap = document.getElementById('ancient-tabs');
    ancientList.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ancient-tab';
      btn.dataset.aid = item.id;
      btn.innerHTML = `
        <span class="at-kicker">${escapeHtml(item.kicker)}</span>
        <span class="at-title">${escapeHtml(item.title)}</span>
        <span class="at-sub">${escapeHtml(item.sub)}</span>
      `;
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
    if (r.width < 720) return Math.max(0.32, Math.min(0.46, r.width / 1200));
    return 0.56;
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

  function zoomAroundCenter(factor) {
    const r = viewport.getBoundingClientRect();
    const mx = r.width / 2, my = r.height / 2;
    const prev = scale;
    const next = clampScale(scale * factor);
    if (next === prev) return;
    const targetTx = mx - (mx - tx) * (next / prev);
    const targetTy = my - (my - ty) * (next / prev);
    animateTo(targetTx, targetTy, next, 200);
  }

  const btnZoomIn = document.getElementById('btn-zoom-in');
  const btnZoomOut = document.getElementById('btn-zoom-out');
  if (btnZoomIn) {
    btnZoomIn.addEventListener('mousedown', e => e.stopPropagation());
    btnZoomIn.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
    btnZoomIn.addEventListener('click', (e) => { e.stopPropagation(); zoomAroundCenter(1.28); });
  }
  if (btnZoomOut) {
    btnZoomOut.addEventListener('mousedown', e => e.stopPropagation());
    btnZoomOut.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
    btnZoomOut.addEventListener('click', (e) => { e.stopPropagation(); zoomAroundCenter(1 / 1.28); });
  }

  viewport.addEventListener('click', (e) => {
    if (performance.now() < suppressClickUntil) return;
    if (!e.target.closest('.tree-node, .center-spouse, .top-center-zoom')) closeDrawer();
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
    const tagEl = document.getElementById('drawer-tagline');
    tagEl.innerHTML = formatRichText(p.tagline || '');
    tagEl.querySelectorAll('.rel-link').forEach(a => {
      a.addEventListener('click', () => jumpToPerson(a.dataset.jump));
    });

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
    const bioParas = (p.bio || []).length === 1 && p.bio[0] === p.tagline ? [] : (p.bio || []);
    bioEl.innerHTML = bioParas.map(para => `<p>${formatRichText(para)}</p>`).join('');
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
        <span><span class="loc-num" style="background:#5b4165">${i + 1}</span>${escapeHtml(loc.name)}</span>
        <span class="dir-links">
          <a class="gmap-link" href="map.html#loc=${encodeURIComponent(loc.id)}" target="_blank" rel="noopener">Walk Map ↗</a>
          <a class="gmap-link" href="${gmapsUrl(loc)}" target="_blank" rel="noopener">Google ↗</a>
        </span>
      </li>
    `).join('');
    ancientMiniMap = renderMiniMap('ancient-mini-map', ancientMiniMap, p.locations, '#5b4165');
  }

  function closeAncient() {
    activeAncientId = null;
    ancientDrawer.classList.add('hidden');
    document.querySelectorAll('.ancient-tab.active').forEach(b => b.classList.remove('active'));
  }
  document.getElementById('btn-close-ancient').addEventListener('click', closeAncient);

  // ================= SEARCH RELATIVES ON TREE (MULTI-TOKEN + BIO MENTIONS) =================
  const searchInput = document.getElementById('tree-search');
  const searchDropdown = document.getElementById('search-results');
  searchInput.addEventListener('input', () => {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) { searchDropdown.classList.add('hidden'); return; }
    const tokens = q.split(/\s+/).filter(Boolean);
    const primaryHits = [];
    const bioHits = [];
    for (const p of PEOPLE) {
      const primaryHay = (
        (p.name || '') + ' ' + (p.shortName || '') + ' ' + (p.kinship || '') + ' ' +
        (p.relation || '') + ' ' + (p.roleShort || '') + ' ' + (p.tagline || '') + ' ' +
        (p.dates || '') + ' ' + ((p.aliases || []).join(' '))
      ).toLowerCase();
      if (tokens.every(t => primaryHay.includes(t))) {
        primaryHits.push({ p, inBioOnly: false });
      } else {
        const bioHay = (primaryHay + ' ' + ((p.bio || []).join(' '))).toLowerCase();
        if (tokens.every(t => bioHay.includes(t))) {
          bioHits.push({ p, inBioOnly: true });
        }
      }
    }
    const hits = primaryHits.concat(bioHits).slice(0, 16);
    if (!hits.length) {
      searchDropdown.innerHTML = `<div class="search-item"><span>No match found</span></div>`;
    } else {
      searchDropdown.innerHTML = hits.map(({ p, inBioOnly }) => `
        <div class="search-item" data-pid="${p.id}">
          <strong>${escapeHtml(p.shortName || p.name)}${inBioOnly ? ' <em>(mentioned in bio)</em>' : ''}</strong>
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

  // ================= VIEW SWITCHING (TREE / MAP / WHY OGILVIE / HEROES / OVERLAPS / THREADS) =================
  const btnTree = document.getElementById('btn-view-tree');
  const btnMap = document.getElementById('btn-view-map');
  const btnOgilvy = document.getElementById('btn-view-ogilvy');
  const btnHeroes = document.getElementById('btn-view-heroes');
  const btnOverlaps = document.getElementById('btn-view-overlaps');
  const btnThreads = document.getElementById('btn-view-threads');
  const allModeBtns = [btnTree, btnMap, btnOgilvy, btnHeroes, btnOverlaps, btnThreads].filter(Boolean);

  const treeView = document.getElementById('tree-view');
  const mapView = document.getElementById('world-map-view');
  const storyView = document.getElementById('story-section-view');
  const storyArticle = document.getElementById('story-article');
  const treeControls = document.getElementById('tree-controls');

  function setActiveNav(btn) {
    allModeBtns.forEach(b => b.classList.toggle('active', b === btn));
  }

  function formatStoryRich(htmlStr) {
    return String(htmlStr || '').replace(/\[\[([a-z0-9_]+)\|([^\]]+)\]\]/gi, (_, pid, label) => {
      return `<span class="rel-link story-rel-link" data-jump="${pid}" title="View on the Parchment Family Tree">${label}</span>`;
    });
  }

  function switchToTree() {
    setActiveNav(btnTree);
    treeView.classList.remove('hidden');
    treeControls.classList.remove('hidden');
    mapView.classList.add('hidden');
    if (storyView) storyView.classList.add('hidden');
  }

  function switchToMap() {
    setActiveNav(btnMap);
    treeView.classList.add('hidden');
    treeControls.classList.add('hidden');
    if (storyView) storyView.classList.add('hidden');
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
        branchBtns: { all: 'branch-all', paternal: 'branch-pat', maternal: 'branch-mat', gold: 'branch-gold' },
        layerBtns: { osm: 'layer-osm', topo: 'layer-topo', sat: 'layer-sat', natgeo: 'layer-natgeo' },
        onSelectPerson: (pid) => jumpToPerson(pid)
      });
    } else if (worldMapApi && worldMapApi.map) {
      setTimeout(() => worldMapApi.map.invalidateSize(), 100);
    }
  }

  function switchToStory(storyKey) {
    const STORIES = window.HERITAGE_STORIES || {};
    const st = STORIES[storyKey];
    if (!st || !storyView || !storyArticle) return;

    const btnMapByKey = { why_ogilvy: btnOgilvy, heroes: btnHeroes, overlaps: btnOverlaps, threads: btnThreads };
    setActiveNav(btnMapByKey[storyKey]);
    treeView.classList.add('hidden');
    mapView.classList.add('hidden');
    treeControls.classList.add('hidden');
    storyView.classList.remove('hidden');
    storyView.scrollTop = 0;

    let chainHtml = '';
    if (st.chain && st.chain.length) {
      chainHtml = `
        <div class="story-chain-section">
          <div class="story-sec-kicker">The Unbroken Name Chain — Generation by Generation</div>
          <div class="story-chain-grid">
            ${st.chain.map(c => `
              <div class="chain-card">
                <div class="chain-step">${escapeHtml(c.step)}</div>
                <div class="chain-person">${formatStoryRich(c.person)}</div>
                <div class="chain-role">${escapeHtml(c.role)}</div>
                <p class="chain-text">${formatStoryRich(c.text)}</p>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    const blocksHtml = (st.blocks || []).map(b => {
      const brCls = b.branch === 'paternal' ? 'sb-pat' : (b.branch === 'maternal' ? 'sb-mat' : 'sb-both');
      const mediaHtml = (b.media && b.media.length) ? `
        <div class="story-media-grid ${b.media.length === 1 ? 'sm-one' : ''}">
          ${b.media.map(m => `
            <figure class="story-figure ${m.wide ? 'sf-wide' : ''}" data-src="${escapeHtml(m.src)}" data-cap="${escapeHtml(m.caption || '')}">
              <img src="${escapeHtml(m.src)}" alt="${escapeHtml(m.caption || b.heading)}" />
              <figcaption>${escapeHtml(m.caption || '')}</figcaption>
            </figure>
          `).join('')}
        </div>
      ` : '';
      return `
        <article class="story-block ${brCls}" data-branch="${escapeHtml(b.branch || 'both')}">
          ${b.badge ? `<div class="story-block-badge">${escapeHtml(b.badge)}</div>` : ''}
          <h2 class="story-block-head">${escapeHtml(b.heading)}</h2>
          <div class="story-prose">
            ${(b.paragraphs || []).map(p => `<p>${formatStoryRich(p)}</p>`).join('')}
          </div>
          ${mediaHtml}
        </article>
      `;
    }).join('');

    const patCount = (st.blocks || []).filter(b => b.branch === 'paternal').length;
    const matCount = (st.blocks || []).filter(b => b.branch === 'maternal').length;
    const filterHtml = st.filterable ? `
      <div class="story-filter-bar" role="group" aria-label="Filter threads by family side">
        <button type="button" class="sf-btn active" data-sf="all">All Threads (${(st.blocks || []).length})</button>
        <button type="button" class="sf-btn sf-pat" data-sf="paternal">Linnell Side (${patCount})</button>
        <button type="button" class="sf-btn sf-mat" data-sf="maternal">Calvert Side (${matCount})</button>
      </div>
    ` : '';

    storyArticle.innerHTML = `
      <div class="story-hero">
        <div class="story-hero-kicker">${escapeHtml(st.kicker)}</div>
        <h1 class="story-hero-title">${escapeHtml(st.title)}</h1>
        <p class="story-hero-sub">${escapeHtml(st.subtitle)}</p>
        ${st.leadQuote ? `
          <blockquote class="story-quote">
            <p>${escapeHtml(st.leadQuote.text)}</p>
            <cite>${escapeHtml(st.leadQuote.cite)}</cite>
          </blockquote>
        ` : ''}
      </div>
      ${chainHtml}
      ${filterHtml}
      <div class="story-blocks-wrap">${blocksHtml}</div>
      <div class="story-footer-cta">
        <button type="button" class="story-back-btn" id="btn-story-back-tree">← Return to the Parchment Family Tree</button>
      </div>
    `;

    storyArticle.querySelectorAll('.sf-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const want = btn.dataset.sf;
        storyArticle.querySelectorAll('.sf-btn').forEach(b => b.classList.toggle('active', b === btn));
        storyArticle.querySelectorAll('.story-block').forEach(card => {
          const br = card.dataset.branch || 'both';
          card.style.display = (want === 'all' || br === want) ? '' : 'none';
        });
      });
    });

    storyArticle.querySelectorAll('.story-rel-link').forEach(el => {
      el.addEventListener('click', () => jumpToPerson(el.dataset.jump));
    });
    storyArticle.querySelectorAll('.story-figure').forEach(fig => {
      fig.addEventListener('click', () => openLightbox(fig.dataset.src, fig.dataset.cap));
    });
    const backBtn = document.getElementById('btn-story-back-tree');
    if (backBtn) backBtn.addEventListener('click', switchToTree);
  }

  btnTree.addEventListener('click', switchToTree);
  btnMap.addEventListener('click', switchToMap);
  if (btnOgilvy) btnOgilvy.addEventListener('click', () => switchToStory('why_ogilvy'));
  if (btnHeroes) btnHeroes.addEventListener('click', () => switchToStory('heroes'));
  if (btnOverlaps) btnOverlaps.addEventListener('click', () => switchToStory('overlaps'));
  if (btnThreads) btnThreads.addEventListener('click', () => switchToStory('threads'));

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
    } else if (window.location.hash.startsWith('#story=')) {
      const sk = decodeURIComponent(window.location.hash.slice(7));
      setTimeout(() => switchToStory(sk), 80);
    }
  }
  window.heritageJumpToPerson = jumpToPerson;
  window.addEventListener('hashchange', handleHash);
  handleHash();
})();
