/* ============================================================================
   THE LINNELL & CALVERT GRAND FAMILY TREE (TRADITIONAL PARCHMENT EDITION)
   - Center: Geoffrey Frank Linnell & Tessa Mary Ogilvie Calvert (Kristian & Philip)
   - 576 Individually Placed Nodes (1520–Present, incl. Overnight Marathon & TNA Breakthroughs: L.-Cpl. Harry Charles Linnell 1st Royal Warwicks 1914–15 Star Trio, Sandwich Gaol John Harris Aris 1857, 1746 Richard Sowerby Will, 1794 Robert Brettingham De Carle Will, 1684 Keswick Sowerbys, 1724 Goodred Settlement & 150+ collateral kin)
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
  const COL_BOUNDS = HL.COL_BOUNDS || {};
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
  const shadowCanvas = document.getElementById('atmosphere-shadow');
  const glowCanvas = document.getElementById('atmosphere-glow');
  const groupsWrap = document.getElementById('tree-groups');
  const svgLines = document.getElementById('tree-lines');
  const nodesWrap = document.getElementById('tree-nodes');
  const drawer = document.getElementById('person-drawer');
  const ancientDrawer = document.getElementById('ancient-drawer');

  // Atmospheric distance attenuation: keeps central direct ancestors at 1.0 and gives
  // distant vertical collaterals subtle depth until illuminated by the living cursor lantern.
  const MAX_VERT_SPAN = Math.max(CY - 120, STAGE_H - CY - 120, 1200);
  const renderedNodeEntries = [];
  function verticalFadeFor(y, isDirect, isFeatured) {
    if (isDirect) return 1;
    const clearBand = 460;
    const dy = Math.abs(y - CY);
    if (dy <= clearBand) return 1;
    const t = Math.min(1, (dy - clearBand) / Math.max(1, MAX_VERT_SPAN - clearBand));
    const eased = Math.pow(t, 1.3);
    const maxDrop = isFeatured ? 0.16 : 0.28;
    return Number((1 - eased * maxDrop).toFixed(3));
  }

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
    const isDir = !!(pos && pos.direct);
    if (t === 'featured') return 50;
    if (t === 'mini') return isDir ? 24 : 15;
    if (t === 'compact') return isDir ? 36 : 20;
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
    svgLines.style.width = `${STAGE_W}px`;
    svgLines.style.height = `${STAGE_H}px`;

    // Generation etched watermarks aligned cleanly above true generation columns (P8..P0 & M0..M9)
    const genHeaders = [
      { col: 'PM1', x: COL_X.PM1, label: '2nd Cousins & Modern Kin', collat: true },
      { col: 'P0',  x: COL_X.P0,  label: 'Siblings & 1st Cousins', collat: true },
      { col: 'P1',  x: COL_X.P1,  label: "Geoff's Parents & Aunts / Uncles" },
      { col: 'P2',  x: COL_X.P2,  label: "Geoff's Grandparents" },
      { col: 'P3',  x: COL_X.P3,  label: 'Great-Grandparents' },
      { col: 'P4',  x: COL_X.P4,  label: '2× Great-Grandparents' },
      { col: 'P5',  x: COL_X.P5,  label: '3× Great-Grandparents' },
      { col: 'P6',  x: COL_X.P6,  label: '4× Great · 1650s–1790s' },
      { col: 'P7',  x: COL_X.P7,  label: '5× Great · 1520s–1740s' },
      { col: 'P8',  x: COL_X.P8,  label: 'Medieval & Tudor Roots' },
      { col: 'MM1', x: COL_X.MM1, label: '2nd Cousins & Modern Kin', collat: true },
      { col: 'M0',  x: COL_X.M0,  label: 'Half-Sister & 1st Cousins', collat: true },
      { col: 'M1',  x: COL_X.M1,  label: "Tessa's Parents & Aunts / Uncles" },
      { col: 'M2',  x: COL_X.M2,  label: "Tessa's Grandparents" },
      { col: 'M3',  x: COL_X.M3,  label: 'Great-Grandparents' },
      { col: 'M4',  x: COL_X.M4,  label: '2× Great-Grandparents' },
      { col: 'M5',  x: COL_X.M5,  label: '3× Great · 1760s–1850s' },
      { col: 'M6',  x: COL_X.M6,  label: '4× Great · 1740s–1820s' },
      { col: 'M7',  x: COL_X.M7,  label: '5× Great · 1699–1796' },
      { col: 'M8',  x: COL_X.M8,  label: '6× Great · 1565–1746' },
      { col: 'M9',  x: COL_X.M9,  label: '7× Great & Medieval Roots' }
    ];
    genHeaders.forEach(g => {
      if (!g.x) return;
      const el = document.createElement('div');
      el.className = `gen-watermark${g.collat ? ' is-collateral-col' : ''}`;
      el.style.left = `${g.x}px`;
      el.style.top = `68px`;
      el.textContent = g.label;
      nodesWrap.appendChild(el);
    });

    // Subtle proximal ribbon labels immediately above Parents & Grandparents so the core reads instantly!
    const ribbonTopByCol = {};
    Object.entries(LAYOUT).forEach(([id, pos]) => {
      if (!pos.direct && !(pos.role === 'inlaw' && Math.abs(pos.y - CY) < 360)) return;
      const top = pos.y - cardHalfHeight(id);
      if (ribbonTopByCol[pos.col] === undefined || top < ribbonTopByCol[pos.col]) ribbonTopByCol[pos.col] = top;
    });
    [
      { col: 'P1', label: "Geoff's Parents" },
      { col: 'P2', label: "Geoff's Grandparents" },
      { col: 'P3', label: "Geoff's Great-Grandparents" },
      { col: 'M1', label: "Tessa's Parents" },
      { col: 'M2', label: "Tessa's Grandparents" },
      { col: 'M3', label: "Tessa's Great-Grandparents" }
    ].forEach(r => {
      if (!COL_X[r.col] || ribbonTopByCol[r.col] === undefined) return;
      const el = document.createElement('div');
      el.className = 'gen-watermark gen-ribbon-watermark';
      el.style.left = `${COL_X[r.col]}px`;
      el.style.top = `${ribbonTopByCol[r.col] - 32}px`;
      el.textContent = r.label;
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

    // 1. Render Heirloom Sibling Group Frames behind collateral wing sibling clusters ONLY
    if (groupsWrap) groupsWrap.innerHTML = '';
    FAMILIES.forEach(fam => {
      if (!fam.showBox) return;
      const kids = (fam.boxMembers || fam.children).filter(c => LAYOUT[c]);
      if (kids.length < 2) return;
      const minL = Math.min(...kids.map(c => LAYOUT[c].x - cardHalfWidth(c)));
      const maxR = Math.max(...kids.map(c => LAYOUT[c].x + cardHalfWidth(c)));
      const topY = Math.min(...kids.map(c => LAYOUT[c].y - cardHalfHeight(c)));
      const botY = Math.max(...kids.map(c => LAYOUT[c].y + cardHalfHeight(c)));
      const padX = 14;
      const box = document.createElement('div');
      box.className = `sibling-group-box sgb-${fam.branch}`;
      box.style.left = `${minL - padX}px`;
      box.style.top = `${topY - 26}px`;
      box.style.width = `${(maxR - minL) + padX * 2}px`;
      box.style.height = `${(botY - topY) + 38}px`;
      const midY = (topY + botY) / 2;
      box.style.opacity = String(Number((verticalFadeFor(midY, false, false) * 0.95).toFixed(3)));
      if (fam.label) {
        box.innerHTML = `<span class="sibling-group-label">${escapeHtml(fam.label)}</span>`;
      }
      if (groupsWrap) groupsWrap.appendChild(box);
    });

    // 2. GPU-Safe Tiled SVG Collector (2000x2000px tiles -> NEVER hits 8192px Retina GPU texture limit!)
    const TILE_SIZE = 2000;
    const colsT = Math.ceil(STAGE_W / TILE_SIZE);
    const rowsT = Math.ceil(STAGE_H / TILE_SIZE);
    const tiles = [];
    for (let r = 0; r < rowsT; r++) {
      for (let c = 0; c < colsT; c++) {
        tiles.push({
          x: c * TILE_SIZE,
          y: r * TILE_SIZE,
          w: Math.min(TILE_SIZE, STAGE_W - c * TILE_SIZE),
          h: Math.min(TILE_SIZE, STAGE_H - r * TILE_SIZE),
          back: [],
          front: []
        });
      }
    }
    function emitSvg(markup, x1, y1, x2, y2, isFront = false) {
      const pad = 28;
      const minX = Math.min(x1, x2) - pad, maxX = Math.max(x1, x2) + pad;
      const minY = Math.min(y1, y2) - pad, maxY = Math.max(y1, y2) + pad;
      const c0 = Math.max(0, Math.floor(minX / TILE_SIZE));
      const c1 = Math.min(colsT - 1, Math.floor(maxX / TILE_SIZE));
      const r0 = Math.max(0, Math.floor(minY / TILE_SIZE));
      const r1 = Math.min(rowsT - 1, Math.floor(maxY / TILE_SIZE));
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const t = tiles[r * colsT + c];
          if (isFront) t.front.push(markup);
          else t.back.push(markup);
        }
      }
    }

    // Lane allocators to guarantee ZERO overlapping couple bars and ZERO overlapping gutter spines!
    const usedCouples = {};
    function claimCoupleX(colKey, idealX, yMin, yMax, dir) {
      const list = usedCouples[colKey] || (usedCouples[colKey] = []);
      let x = idealX;
      for (let tries = 0; tries < 20; tries++) {
        const clash = list.some(s => Math.abs(s.x - x) < 13 && !(yMax < s.yMin - 6 || yMin > s.yMax + 6));
        if (!clash) break;
        x = idealX + dir * ((tries + 1) * 14);
      }
      list.push({ x, yMin, yMax });
      return x;
    }

    const usedSpines = {};
    function claimSpineX(gutterKey, idealX, yMin, yMax, dir, minBound, maxBound) {
      const list = usedSpines[gutterKey] || (usedSpines[gutterKey] = []);
      let x = Math.max(minBound, Math.min(maxBound, idealX));
      for (let tries = 0; tries < 36; tries++) {
        const clash = list.some(s => Math.abs(s.x - x) < 11 && !(yMax < s.yMin - 8 || yMin > s.yMax + 8));
        if (!clash) break;
        const step = Math.ceil((tries + 1) / 2) * 12 * (tries % 2 === 0 ? -dir : dir);
        const cand = idealX + step;
        if (cand >= minBound && cand <= maxBound) x = cand;
      }
      list.push({ x, yMin, yMax });
      return x;
    }

    // 3. Draw Traditional Orthogonal Family-Tree Brackets (Direct Core Trunks separated from Collateral Wing Tributaries!)
    FAMILIES.forEach(fam => {
      const pPts = fam.parents.map(id => ({ id, pt: ptOf(id) })).filter(x => x.pt);
      const cPts = fam.children.map(id => ({ id, pt: ptOf(id) })).filter(x => x.pt);
      if (!pPts.length || !cPts.length) return;

      const isPaternal = fam.branch === 'paternal';
      const dir = isPaternal ? 1 : -1;
      const directColor = isPaternal ? '#1e4d3b' : '#7e2629';
      const sibColor = '#8f6a33';
      const goldColor = '#b08434';
      const hasDirectChild = !!(fam.directChild && cPts.some(c => c.id === fam.directChild));
      const parentLineCls = hasDirectChild ? 'line-direct' : 'line-collateral';

      // Parent anchor & non-overlapping gold couple marriage bar (stagger-safe across partial columns!)
      let trunkStartX, trunkStartY;
      const parentCol = LAYOUT[pPts[0].id] ? LAYOUT[pPts[0].id].col : null;
      const collatKidsPre = cPts.filter(c => c.id !== fam.directChild);
      const childCol = (collatKidsPre.length && LAYOUT[collatKidsPre[0].id] && LAYOUT[collatKidsPre[0].id].col)
        ? LAYOUT[collatKidsPre[0].id].col
        : (LAYOUT[cPts[0].id] ? LAYOUT[cPts[0].id].col : null);
      const parentColX = pPts[0].pt.x;

      if (pPts.length === 2) {
        const pA = pPts[0].pt, pB = pPts[1].pt;
        const yTop = Math.min(pA.y, pB.y), yBot = Math.max(pA.y, pB.y);
        const yMid = (yTop + yBot) / 2;
        const isNonMarital = fam.id === 'fam_gbs3_eliza_calvert';
        const farParentEdge = dir > 0 ? Math.max(pA.edgeR, pB.edgeR) : Math.min(pA.edgeL, pB.edgeL);
        const idealCoupleX = farParentEdge + dir * (isNonMarital ? 26 : 18);
        const colKey = `C_${parentCol || Math.round(parentColX / 40)}_${dir}`;
        const coupleX = claimCoupleX(colKey, idealCoupleX, yTop, yBot, dir);
        const edgeA = dir > 0 ? pA.edgeR : pA.edgeL;
        const edgeB = dir > 0 ? pB.edgeR : pB.edgeL;
        const cOp = hasDirectChild ? 0.96 : Number((0.86 * verticalFadeFor(yMid, false, false)).toFixed(2));

        emitSvg(`<path class="${parentLineCls}" d="M ${edgeA} ${pA.y} L ${coupleX} ${pA.y}" fill="none" stroke="${goldColor}" stroke-width="1.85" opacity="${cOp}" />`, edgeA, pA.y, coupleX, pA.y, hasDirectChild);
        emitSvg(`<path class="${parentLineCls}" d="M ${edgeB} ${pB.y} L ${coupleX} ${pB.y}" fill="none" stroke="${goldColor}" stroke-width="1.85" opacity="${cOp}" />`, edgeB, pB.y, coupleX, pB.y, hasDirectChild);

        if (isNonMarital) {
          emitSvg(`<path class="${parentLineCls}" d="M ${coupleX} ${yTop} L ${coupleX} ${yBot}" fill="none" stroke="${directColor}" stroke-width="1.8" stroke-dasharray="5 4" opacity="0.85" />`, coupleX, yTop, coupleX, yBot, true);
        } else {
          emitSvg(`<path class="${parentLineCls}" d="M ${coupleX - 2.1} ${yTop} L ${coupleX - 2.1} ${yBot}" fill="none" stroke="${goldColor}" stroke-width="1.5" opacity="${cOp}" />`, coupleX, yTop, coupleX, yBot, hasDirectChild);
          emitSvg(`<path class="${parentLineCls}" d="M ${coupleX + 2.1} ${yTop} L ${coupleX + 2.1} ${yBot}" fill="none" stroke="${goldColor}" stroke-width="1.5" opacity="${cOp}" />`, coupleX, yTop, coupleX, yBot, hasDirectChild);
        }
        emitSvg(`<circle class="${parentLineCls}" cx="${coupleX}" cy="${yMid}" r="4.2" fill="#fff9eb" stroke="${goldColor}" stroke-width="1.85" opacity="${cOp}" />`, coupleX - 5, yMid - 5, coupleX + 5, yMid + 5, hasDirectChild);
        trunkStartX = coupleX + dir * 4.2;
        trunkStartY = yMid;
      } else {
        const pA = pPts[0].pt;
        trunkStartX = dir > 0 ? pA.edgeR : pA.edgeL;
        trunkStartY = pA.y;
      }

      // Compute obstacle-free open gutter bounds between parentCol and childCol (NEVER passes behind staggered cards!)
      const boxMargin = fam.showBox ? 16 : 0;
      const pBnd = parentCol ? COL_BOUNDS[parentCol] : null;
      const cBnd = childCol ? COL_BOUNDS[childCol] : null;
      const childNearEdge = dir > 0
        ? Math.min(...cPts.map(c => c.pt.edgeL)) - boxMargin - 14
        : Math.max(...cPts.map(c => c.pt.edgeR)) + boxMargin + 14;

      let gLo, gHi;
      if (dir > 0) {
        gLo = Math.max(trunkStartX + 18, pBnd ? pBnd.maxR + 30 : trunkStartX + 18);
        gHi = cBnd ? Math.min(childNearEdge, cBnd.minL - 16) : childNearEdge;
      } else {
        gLo = cBnd ? Math.max(childNearEdge, cBnd.maxR + 16) : childNearEdge;
        gHi = Math.min(trunkStartX - 18, pBnd ? pBnd.minL - 30 : trunkStartX - 18);
      }
      if (gLo > gHi) {
        const mid = (gLo + gHi) / 2;
        gLo = mid - 12;
        gHi = mid + 12;
      }
      const minGutterX = gLo;
      const maxGutterX = gHi;
      const gutterKey = `${parentCol || Math.round(parentColX / 40)}_${childCol || 'CTR'}`;

      // A) Direct Bloodline Trunk: razor-clean, horizontal-first in the central open gutter!
      const dc = fam.directChild ? cPts.find(c => c.id === fam.directChild) : null;
      if (dc) {
        const targetEdgeX = dir > 0 ? dc.pt.edgeL : dc.pt.edgeR;
        if (Math.abs(trunkStartY - dc.pt.y) <= 2) {
          // Pure straight horizontal trunk (e.g., Geoff's Parents -> Geoff, Tessa's Parents -> Tessa!)
          const d = `M ${trunkStartX} ${trunkStartY} L ${targetEdgeX} ${dc.pt.y}`;
          emitSvg(`<path class="line-direct" d="${d}" fill="none" stroke="${directColor}" stroke-width="2.7" opacity="0.96" />`, trunkStartX, trunkStartY, targetEdgeX, dc.pt.y, true);
        } else {
          const idealDirectX = minGutterX + (maxGutterX - minGutterX) * (dir > 0 ? 0.36 : 0.64);
          const dSpineX = claimSpineX(gutterKey + '_D', idealDirectX, Math.min(trunkStartY, dc.pt.y), Math.max(trunkStartY, dc.pt.y), dir, minGutterX, maxGutterX);
          const d = orthoPath([
            [trunkStartX, trunkStartY],
            [dSpineX, trunkStartY],
            [dSpineX, dc.pt.y],
            [targetEdgeX, dc.pt.y]
          ], 8);
          emitSvg(`<path class="line-direct" d="${d}" fill="none" stroke="${directColor}" stroke-width="2.55" opacity="0.95" />`, Math.min(trunkStartX, dSpineX, targetEdgeX), Math.min(trunkStartY, dc.pt.y), Math.max(trunkStartX, dSpineX, targetEdgeX), Math.max(trunkStartY, dc.pt.y), true);
        }
      }

      // B) Collateral Wing Tributaries: dedicated spine cleanly inside the obstacle-free gutter!
      const collatKids = cPts.filter(c => c.id !== fam.directChild);
      if (collatKids.length && fam.id === 'fam_mary_baker_halfsib') {
        // Tuck Rosemary Anne Baker ('Annie') neatly underneath Alan Baker, routing cleanly into her left edge
        const kidPt = collatKids[0].pt;
        const dropX = trunkStartX - 22;
        const d = orthoPath([
          [trunkStartX, trunkStartY],
          [dropX, trunkStartY],
          [dropX, kidPt.y],
          [kidPt.edgeL, kidPt.y]
        ], 7);
        const colFade = verticalFadeFor((trunkStartY + kidPt.y) / 2, false, false);
        const lineOp = Number((0.76 * colFade).toFixed(2));
        emitSvg(`<path class="line-collateral" d="${d}" fill="none" stroke="${sibColor}" stroke-width="1.5" opacity="${lineOp}" />`, Math.min(dropX, trunkStartX, kidPt.edgeL), Math.min(trunkStartY, kidPt.y), Math.max(dropX, trunkStartX, kidPt.edgeL), Math.max(trunkStartY, kidPt.y), false);
      } else if (collatKids.length) {
        const allColYs = [trunkStartY, ...collatKids.map(c => c.pt.y)];
        const cyMin = Math.min(...allColYs), cyMax = Math.max(...allColYs);
        const colFade = verticalFadeFor((cyMin + cyMax) / 2, false, false);
        const lineOp = Number((0.76 * colFade).toFixed(2));
        const idealColSpine = dir > 0
          ? Math.max(minGutterX, maxGutterX - 24)
          : Math.min(maxGutterX, minGutterX + 24);
        const cSpineX = claimSpineX(gutterKey + '_C', idealColSpine, cyMin, cyMax, dir, minGutterX, maxGutterX);

        // Single clean feeder from parent trunkStart to cSpineX + vertical comb + crisp horizontal tines!
        const feederD = orthoPath([[trunkStartX, trunkStartY], [cSpineX, trunkStartY]], 0);
        emitSvg(`<path class="line-collateral" d="${feederD}" fill="none" stroke="${sibColor}" stroke-width="1.5" opacity="${lineOp}" />`, trunkStartX, trunkStartY, cSpineX, trunkStartY, false);
        if (cyMax - cyMin > 1) {
          const vertD = `M ${cSpineX} ${cyMin} L ${cSpineX} ${cyMax}`;
          emitSvg(`<path class="line-collateral" d="${vertD}" fill="none" stroke="${sibColor}" stroke-width="1.5" opacity="${lineOp}" />`, cSpineX, cyMin, cSpineX, cyMax, false);
        }
        collatKids.forEach(({ pt }) => {
          const targetEdgeX = dir > 0 ? pt.edgeL : pt.edgeR;
          const tineD = `M ${cSpineX} ${pt.y} L ${targetEdgeX} ${pt.y}`;
          emitSvg(`<path class="line-collateral" d="${tineD}" fill="none" stroke="${sibColor}" stroke-width="1.5" opacity="${lineOp}" />`, cSpineX, pt.y, targetEdgeX, pt.y, false);
        });
      }
    });

    // 4. Draw sanitized non-parental spouse / companion / adjacent-column kin links (stagger-safe!)
    EXTRA_LINKS.forEach(ex => {
      const p1 = ptOf(ex.from), p2 = ptOf(ex.to);
      if (!p1 || !p2) return;
      const col1 = LAYOUT[ex.from] ? LAYOUT[ex.from].col : null;
      const col2 = LAYOUT[ex.to] ? LAYOUT[ex.to].col : null;
      const sameCol = !!(col1 && col1 === col2);
      const isSpouseLike = ex.style === 'spouse' || ex.kind === 'companion';
      const strokeCol = isSpouseLike ? '#b08434' : '#8a6c45';
      const strokeDash = isSpouseLike && ex.kind !== 'companion' ? '' : 'stroke-dasharray="4 4"';
      const exOp = Number((0.78 * verticalFadeFor((p1.y + p2.y) / 2, false, false)).toFixed(2));

      if (sameCol) {
        if (Math.abs(p1.y - p2.y) > 320) return; // safety guard against any long vertical overlap
        const sideDir = col1.startsWith('P') ? 1 : -1;
        const farEdge = sideDir > 0 ? Math.max(p1.edgeR, p2.edgeR) : Math.min(p1.edgeL, p2.edgeL);
        const idealBX = farEdge + sideDir * 16;
        const yMin = Math.min(p1.y, p2.y), yMax = Math.max(p1.y, p2.y);
        const bx = claimCoupleX(`EX_${col1}_${sideDir}`, idealBX, yMin, yMax, sideDir);
        const e1 = sideDir > 0 ? p1.edgeR : p1.edgeL;
        const e2 = sideDir > 0 ? p2.edgeR : p2.edgeL;
        const d = orthoPath([[e1, p1.y], [bx, p1.y], [bx, p2.y], [e2, p2.y]], 6);
        emitSvg(`<path class="line-collateral" d="${d}" fill="none" stroke="${strokeCol}" stroke-width="1.5" ${strokeDash} opacity="${exOp}" />`, Math.min(e1, e2, bx), yMin, Math.max(e1, e2, bx), yMax, false);
        if (ex.label) {
          const ly = (p1.y + p2.y) / 2;
          emitSvg(`<text class="line-collateral" x="${bx + sideDir * 6}" y="${ly + 3}" text-anchor="${sideDir > 0 ? 'start' : 'end'}" fill="#7a5e39" font-family="EB Garamond, serif" font-style="italic" font-size="11" opacity="${exOp}">${escapeHtml(ex.label)}</text>`, bx - 60, ly - 10, bx + 90, ly + 10, false);
        }
      } else {
        const dir = p2.x > p1.x ? 1 : -1;
        const e1 = dir > 0 ? p1.edgeR : p1.edgeL;
        const e2 = dir > 0 ? p2.edgeL : p2.edgeR;
        const b1 = col1 ? COL_BOUNDS[col1] : null;
        const b2 = col2 ? COL_BOUNDS[col2] : null;
        let gLo = Math.min(e1, e2) + 18, gHi = Math.max(e1, e2) - 18;
        if (b1 && b2) {
          if (dir > 0) { gLo = Math.max(gLo, b1.maxR + 22); gHi = Math.min(gHi, b2.minL - 16); }
          else { gLo = Math.max(gLo, b2.maxR + 16); gHi = Math.min(gHi, b1.minL - 22); }
        }
        if (gLo > gHi) { const m = (gLo + gHi) / 2; gLo = m - 8; gHi = m + 8; }
        const idealMX = (gLo + gHi) / 2;
        const yMin = Math.min(p1.y, p2.y), yMax = Math.max(p1.y, p2.y);
        const mx = claimSpineX(`EXG_${col1 || Math.round(p1.x / 40)}_${col2 || Math.round(p2.x / 40)}`, idealMX, yMin, yMax, dir, gLo, gHi);
        const d = orthoPath([[e1, p1.y], [mx, p1.y], [mx, p2.y], [e2, p2.y]], 6);
        emitSvg(`<path class="line-collateral" d="${d}" fill="none" stroke="#8a6c45" stroke-width="1.45" stroke-dasharray="4 4" opacity="${exOp}" />`, Math.min(e1, e2, mx), yMin, Math.max(e1, e2, mx), yMax, false);
      }
    });

    // Mount ONLY non-empty 2000x2000 SVG tiles!
    svgLines.innerHTML = '';
    const svgFrag = document.createDocumentFragment();
    tiles.forEach(t => {
      if (!t.back.length && !t.front.length) return;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'tree-lines-tile');
      svg.setAttribute('width', t.w);
      svg.setAttribute('height', t.h);
      svg.setAttribute('viewBox', `${t.x} ${t.y} ${t.w} ${t.h}`);
      svg.style.left = `${t.x}px`;
      svg.style.top = `${t.y}px`;
      svg.innerHTML = t.back.join('') + t.front.join('');
      svgFrag.appendChild(svg);
    });
    svgLines.appendChild(svgFrag);

    // 4. Render Center Cartouche: Geoffrey & Tessa (with heirloom PDF book buttons beneath Dad & Mum)
    const center = document.createElement('div');
    center.className = 'center-cartouche';
    center.style.left = `${CX}px`;
    center.style.top = `${CY}px`;
    center.innerHTML = `
      <div class="center-kicker">The Heart of the Tree</div>
      <div class="center-couple">
        <div class="center-spouse-col">
          <div class="center-spouse" data-pid="geoffrey_frank_linnell">
            <span class="sp-name">Geoffrey Frank Linnell</span>
            <span class="sp-dates">b. 19 March 1944</span>
          </div>
          <a class="center-book-btn book-pat" href="books/The_Linnells.pdf" target="_blank" rel="noopener" draggable="false" title="Open or download The Linnells illustrated family history book (PDF)">
            <span class="book-icon" aria-hidden="true">&#128214;</span><span>The Linnells (PDF)</span>
          </a>
        </div>
        <div class="center-amp">&amp;</div>
        <div class="center-spouse-col">
          <div class="center-spouse" data-pid="tessa_mary_calvert">
            <span class="sp-name">Tessa Mary Ogilvie Calvert</span>
            <span class="sp-dates">b. 20 March 1944</span>
          </div>
          <a class="center-book-btn book-mat" href="books/The_Calverts.pdf" target="_blank" rel="noopener" draggable="false" title="Open or download The Calverts illustrated family history book (PDF)">
            <span class="book-icon" aria-hidden="true">&#128214;</span><span>The Calverts (PDF)</span>
          </a>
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

    center.querySelectorAll('.center-book-btn').forEach(btn => {
      btn.addEventListener('mousedown', (e) => e.stopPropagation());
      btn.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
      btn.addEventListener('click', (e) => {
        if (performance.now() < suppressClickUntil) {
          e.preventDefault();
          return;
        }
        e.stopPropagation();
      });
    });

    // 5. Render every placed ancestor, spouse, sibling & 1500s-1600s node
    Object.entries(LAYOUT).forEach(([id, pos]) => {
      const p = peopleById[id];
      if (!p) return;
      const tier = pos.tier || p.tier || 'standard';
      const role = pos.role || (pos.direct ? 'direct' : 'sibling');
      const el = document.createElement('div');
      el.className = `tree-node branch-${p.branch} tier-${tier} role-${role} ${pos.direct ? 'is-direct' : 'is-collateral'}`;
      el.dataset.pid = id;
      el.style.left = `${pos.x}px`;
      el.style.top = `${pos.y}px`;
      const baseFade = verticalFadeFor(pos.y, !!pos.direct, tier === 'featured');
      el.style.setProperty('--v-fade', String(baseFade));
      renderedNodeEntries.push({ el, x: pos.x, y: pos.y, baseFade, curFade: baseFade, isDirect: !!pos.direct });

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
        sub: "1198 Normandy Bessin, Farthingstone Knights & Tudor Northants"
      },
      {
        id: 'ancient_calvert',
        kicker: 'Maternal · 1269–1813',
        title: "Tessa's Calvert Roots",
        sub: "Yorkshire calf-herdsmen to Thomas Girtin's Devon & St Winnow"
      },
      {
        id: 'ancient_sowerby_ogilvie_macklam',
        kicker: 'Maternal · 1086–1844',
        title: "Tessa's Ogilvie · Sowerby · Macklam Roots",
        sub: "Temple Sowerby Templars, Battle of Arbroath (1446) & Doonane, Laois"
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
    if (r.width < 720) return Math.max(0.32, Math.min(0.46, r.width / 1280));
    if (r.width < 1180) return 0.48;
    return Math.max(0.54, Math.min(0.66, r.width / 2320));
  }

  function clampScale(s) {
    return Math.max(getMinScale(), Math.min(1.65, s));
  }

  // =========================================================================
  // REALISTIC ATMOSPHERIC READING-TABLE SHADOW + LIVING CURSOR LANTERN LIGHT
  // =========================================================================
  const lantern = {
    x: 0, y: 0,
    targetX: 0, targetY: 0,
    active: false,
    intensity: 0.42,
    targetIntensity: 0.42,
    rafId: null,
    dirty: true
  };

  // Pre-build a subtle organic antique-vellum grain pattern (zero synthetic CSS gradient banding)
  let shadowGrainPattern = null;
  function getShadowGrainPattern(ctx) {
    if (shadowGrainPattern) return shadowGrainPattern;
    const g = document.createElement('canvas');
    g.width = 256; g.height = 256;
    const gx = g.getContext('2d');
    const img = gx.createImageData(256, 256);
    const d = img.data;
    // Smooth low-frequency organic mottling + fine archival grain
    let seed = 1337;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const grid = 16;
    const coarse = new Float32Array(grid * grid);
    for (let i = 0; i < coarse.length; i++) coarse[i] = rand();
    for (let y = 0; y < 256; y++) {
      const fy = (y / 256) * grid;
      const y0 = Math.floor(fy) % grid, y1 = (y0 + 1) % grid, ty0 = fy - Math.floor(fy);
      const sy = ty0 * ty0 * (3 - 2 * ty0);
      for (let x = 0; x < 256; x++) {
        const fx = (x / 256) * grid;
        const x0 = Math.floor(fx) % grid, x1 = (x0 + 1) % grid, tx0 = fx - Math.floor(fx);
        const sx = tx0 * tx0 * (3 - 2 * tx0);
        const v00 = coarse[y0 * grid + x0], v10 = coarse[y0 * grid + x1];
        const v01 = coarse[y1 * grid + x0], v11 = coarse[y1 * grid + x1];
        const mottle = (v00 * (1 - sx) + v10 * sx) * (1 - sy) + (v01 * (1 - sx) + v11 * sx) * sy;
        const micro = rand();
        const shade = Math.round(220 + (mottle * 0.72 + micro * 0.28) * 35);
        const idx = (y * 256 + x) * 4;
        d[idx] = shade;
        d[idx + 1] = Math.round(shade * 0.96);
        d[idx + 2] = Math.round(shade * 0.89);
        d[idx + 3] = 255;
      }
    }
    gx.putImageData(img, 0, 0);
    shadowGrainPattern = ctx.createPattern(g, 'repeat');
    return shadowGrainPattern;
  }

  function resizeAtmosphere() {
    if (!shadowCanvas || !glowCanvas) return;
    const w = Math.max(1, viewport.clientWidth || window.innerWidth);
    const h = Math.max(1, viewport.clientHeight || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (shadowCanvas.width !== pw || shadowCanvas.height !== ph) {
      shadowCanvas.width = pw; shadowCanvas.height = ph;
      glowCanvas.width = pw; glowCanvas.height = ph;
    }
    if (!lantern.active) {
      lantern.x = lantern.targetX = w * 0.5;
      lantern.y = lantern.targetY = h * 0.48;
    }
    lantern.dirty = true;
  }

  function renderAtmosphere() {
    if (!shadowCanvas || !glowCanvas) return;
    const w = Math.max(1, viewport.clientWidth || window.innerWidth);
    const h = Math.max(1, viewport.clientHeight || window.innerHeight);
    const dpr = shadowCanvas.width / w;
    const sctx = shadowCanvas.getContext('2d');
    const gctx = glowCanvas.getContext('2d');

    sctx.save();
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.clearRect(0, 0, w, h);

    // 1) Realistic warm sepia-umber ambient reading-room shadow (multiply blend preserves parchment grain!)
    const coreScreenY = ty + CY * scale;
    const clearHalf = Math.max(135, Math.min(h * 0.40, 440 * scale));
    const falloffSpan = Math.max(220, Math.min(h * 0.85, 1300 * scale));

    // Soften vertical band gently when user deliberately pans far away from CY so vertical exploration feels natural
    const panDistY = Math.abs(coreScreenY - h * 0.5);
    const vertDepthScale = Math.max(0.58, 1 - Math.min(1, panDistY / (h * 1.4)) * 0.34);

    // Physically curved multi-stop vertical shadow (cubic S-curve, warm archival umber rather than muddy tan)
    const vGrad = sctx.createLinearGradient(0, coreScreenY - clearHalf - falloffSpan, 0, coreScreenY + clearHalf + falloffSpan);
    const maxV = 0.44 * vertDepthScale;
    const midV = 0.16 * vertDepthScale;
    const softV = 0.04 * vertDepthScale;
    const totalSpan = Math.max(1, 2 * (clearHalf + falloffSpan));
    const cTop = Math.max(0, Math.min(1, falloffSpan / totalSpan));
    const cBot = Math.max(0, Math.min(1, (falloffSpan + 2 * clearHalf) / totalSpan));
    vGrad.addColorStop(0, `rgba(44, 27, 13, ${maxV.toFixed(3)})`);
    vGrad.addColorStop(Math.max(0, cTop * 0.42), `rgba(54, 34, 16, ${midV.toFixed(3)})`);
    vGrad.addColorStop(Math.max(0, cTop * 0.78), `rgba(64, 41, 20, ${softV.toFixed(3)})`);
    vGrad.addColorStop(cTop, 'rgba(64, 41, 20, 0)');
    vGrad.addColorStop(cBot, 'rgba(64, 41, 20, 0)');
    vGrad.addColorStop(Math.min(1, cBot + (1 - cBot) * 0.22), `rgba(64, 41, 20, ${softV.toFixed(3)})`);
    vGrad.addColorStop(Math.min(1, cBot + (1 - cBot) * 0.58), `rgba(54, 34, 16, ${midV.toFixed(3)})`);
    vGrad.addColorStop(1, `rgba(44, 27, 13, ${maxV.toFixed(3)})`);
    sctx.fillStyle = vGrad;
    sctx.fillRect(0, 0, w, h);

    // 2) Authentic museum table-corner & edge falloff (natural inverse-square overhead lamp dome!)
    const diag = Math.hypot(w, h) * 0.62;
    const domeY = Math.max(h * 0.25, Math.min(h * 0.75, coreScreenY * 0.35 + h * 0.5 * 0.65));
    const rGrad = sctx.createRadialGradient(w * 0.5, domeY, diag * 0.24, w * 0.5, domeY, diag * 1.12);
    rGrad.addColorStop(0, 'rgba(38, 22, 10, 0)');
    rGrad.addColorStop(0.55, 'rgba(44, 26, 12, 0.04)');
    rGrad.addColorStop(0.78, 'rgba(40, 23, 10, 0.16)');
    rGrad.addColorStop(0.92, 'rgba(34, 19, 8, 0.30)');
    rGrad.addColorStop(1, 'rgba(28, 15, 6, 0.42)');
    sctx.fillStyle = rGrad;
    sctx.fillRect(0, 0, w, h);

    // Subtle organic vellum mottling blended into shadow only (eliminates flat digital gradient feel!)
    sctx.globalCompositeOperation = 'source-atop';
    sctx.globalAlpha = 0.22;
    sctx.fillStyle = getShadowGrainPattern(sctx);
    sctx.fillRect(0, 0, w, h);
    sctx.globalAlpha = 1;

    // 3) LIVING CURSOR LANTERN: physically carves crystal-clear warm lamplight straight through the shadow!
    const lx = lantern.x, ly = lantern.y;
    const lRad = Math.max(320, Math.min(520, Math.min(w, h) * 0.54));
    sctx.globalCompositeOperation = 'destination-out';
    const carve = sctx.createRadialGradient(lx, ly, 0, lx, ly, lRad);
    const pwr = Math.min(1, lantern.intensity);
    carve.addColorStop(0, `rgba(0, 0, 0, ${(0.98 * pwr).toFixed(3)})`);
    carve.addColorStop(0.32, `rgba(0, 0, 0, ${(0.92 * pwr).toFixed(3)})`);
    carve.addColorStop(0.58, `rgba(0, 0, 0, ${(0.60 * pwr).toFixed(3)})`);
    carve.addColorStop(0.82, `rgba(0, 0, 0, ${(0.20 * pwr).toFixed(3)})`);
    carve.addColorStop(1, 'rgba(0, 0, 0, 0)');
    sctx.fillStyle = carve;
    sctx.beginPath();
    sctx.arc(lx, ly, lRad, 0, Math.PI * 2);
    sctx.fill();
    sctx.restore();

    // 4) Delicate warm brass-lamp golden filament glow on the soft-light companion layer
    gctx.save();
    gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    gctx.clearRect(0, 0, w, h);
    if (pwr > 0.05) {
      const gRad = lRad * 0.78;
      const glow = gctx.createRadialGradient(lx, ly, 0, lx, ly, gRad);
      glow.addColorStop(0, `rgba(255, 240, 198, ${(0.36 * pwr).toFixed(3)})`);
      glow.addColorStop(0.38, `rgba(255, 224, 158, ${(0.18 * pwr).toFixed(3)})`);
      glow.addColorStop(0.72, `rgba(245, 198, 120, ${(0.05 * pwr).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(245, 198, 120, 0)');
      gctx.fillStyle = glow;
      gctx.beginPath();
      gctx.arc(lx, ly, gRad, 0, Math.PI * 2);
      gctx.fill();
    }
    gctx.restore();

    // 5) Real-time node illumination: smoothly lift opacity of distant cards inside the lantern beam!
    const worldRad = lRad / Math.max(0.08, scale);
    const worldRadSq = worldRad * worldRad;
    const lwx = (lx - tx) / Math.max(0.08, scale);
    const lwy = (ly - ty) / Math.max(0.08, scale);
    for (let i = 0; i < renderedNodeEntries.length; i++) {
      const n = renderedNodeEntries[i];
      if (n.isDirect || n.baseFade >= 0.995) continue;
      const dx = n.x - lwx, dy = n.y - lwy;
      const d2 = dx * dx + dy * dy;
      let target = n.baseFade;
      if (d2 < worldRadSq) {
        const u = 1 - Math.sqrt(d2) / worldRad;
        const boost = u * u * (3 - 2 * u) * pwr;
        target = n.baseFade + (1 - n.baseFade) * boost;
      }
      if (Math.abs(target - n.curFade) > 0.015) {
        n.curFade = target;
        n.el.style.setProperty('--v-fade', target.toFixed(3));
      }
    }
  }

  function scheduleAtmosphere() {
    lantern.dirty = true;
    if (lantern.rafId) return;
    function tick() {
      const dx = lantern.targetX - lantern.x;
      const dy = lantern.targetY - lantern.y;
      const di = lantern.targetIntensity - lantern.intensity;
      lantern.x += dx * 0.18;
      lantern.y += dy * 0.18;
      lantern.intensity += di * 0.14;
      renderAtmosphere();
      if (Math.abs(dx) > 0.4 || Math.abs(dy) > 0.4 || Math.abs(di) > 0.008) {
        lantern.rafId = requestAnimationFrame(tick);
      } else {
        lantern.x = lantern.targetX;
        lantern.y = lantern.targetY;
        lantern.intensity = lantern.targetIntensity;
        renderAtmosphere();
        lantern.rafId = null;
      }
    }
    lantern.rafId = requestAnimationFrame(tick);
  }

  viewport.addEventListener('pointermove', (e) => {
    const r = viewport.getBoundingClientRect();
    lantern.active = true;
    lantern.targetX = e.clientX - r.left;
    lantern.targetY = e.clientY - r.top;
    lantern.targetIntensity = 1.0;
    scheduleAtmosphere();
  }, { passive: true });

  viewport.addEventListener('pointerleave', () => {
    const w = viewport.clientWidth || window.innerWidth;
    const h = viewport.clientHeight || window.innerHeight;
    lantern.targetX = w * 0.5;
    lantern.targetY = h * 0.48;
    lantern.targetIntensity = 0.45;
    scheduleAtmosphere();
  }, { passive: true });

  window.addEventListener('resize', () => {
    resizeAtmosphere();
    scheduleAtmosphere();
  });

  function applyTransform() {
    stage.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
    resizeAtmosphere();
    renderAtmosphere();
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
  const btnDirectOnly = document.getElementById('btn-direct-only');
  const btnRecenter = document.getElementById('btn-recenter');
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
  if (btnDirectOnly) {
    btnDirectOnly.addEventListener('mousedown', e => e.stopPropagation());
    btnDirectOnly.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
    btnDirectOnly.addEventListener('click', (e) => {
      e.stopPropagation();
      const on = stage.classList.toggle('direct-only');
      viewport.classList.toggle('direct-only-mode', on);
      btnDirectOnly.classList.toggle('active', on);
      btnDirectOnly.setAttribute('aria-pressed', on ? 'true' : 'false');
      btnDirectOnly.textContent = on ? 'Show Full Family' : 'Direct Line Only';
    });
  }
  if (btnRecenter) {
    btnRecenter.addEventListener('mousedown', e => e.stopPropagation());
    btnRecenter.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
    btnRecenter.addEventListener('click', (e) => { e.stopPropagation(); centerDefault(true); });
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
    if (!pos.direct && stage.classList.contains('direct-only')) {
      stage.classList.remove('direct-only');
      if (btnDirectOnly) {
        btnDirectOnly.classList.remove('active');
        btnDirectOnly.setAttribute('aria-pressed', 'false');
        btnDirectOnly.textContent = 'Direct Line Only';
      }
    }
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
  const btnWriters = document.getElementById('btn-view-writers');
  const btnHeroes = document.getElementById('btn-view-heroes');
  const btnOverlaps = document.getElementById('btn-view-overlaps');
  const btnThreads = document.getElementById('btn-view-threads');
  const allModeBtns = [btnTree, btnMap, btnOgilvy, btnWriters, btnHeroes, btnOverlaps, btnThreads].filter(Boolean);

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

    const btnMapByKey = { why_ogilvy: btnOgilvy, writers: btnWriters, heroes: btnHeroes, overlaps: btnOverlaps, threads: btnThreads };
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
          <div class="story-sec-kicker">${escapeHtml(st.chainHeading || 'The Unbroken Name Chain — Generation by Generation')}</div>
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
      const worksHtml = (b.works && b.works.length) ? `
        <div class="story-works-box">
          <div class="story-works-kicker">${escapeHtml(b.worksHeading || 'Complete Published Works & Archival Writings')}</div>
          <ul class="story-works-list">
            ${b.works.map(w => `<li>${formatStoryRich(w)}</li>`).join('')}
          </ul>
        </div>
      ` : '';
      const excerptsHtml = (b.excerpts && b.excerpts.length) ? `
        <div class="story-excerpts-grid ${b.excerpts.length === 1 ? 'se-one' : ''}">
          ${b.excerpts.map(ex => `
            <div class="story-excerpt-card">
              ${ex.source ? `<div class="se-source">${escapeHtml(ex.source)}</div>` : ''}
              ${ex.title ? `<div class="se-title">${escapeHtml(ex.title)}</div>` : ''}
              <div class="se-body">${formatStoryRich(ex.text)}</div>
              ${ex.byline ? `<div class="se-byline">${escapeHtml(ex.byline)}</div>` : ''}
            </div>
          `).join('')}
        </div>
      ` : '';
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
          ${worksHtml}
          ${excerptsHtml}
          ${mediaHtml}
        </article>
      `;
    }).join('');

    const patCount = (st.blocks || []).filter(b => b.branch === 'paternal').length;
    const matCount = (st.blocks || []).filter(b => b.branch === 'maternal').length;
    const fl = st.filterLabels || { all: 'All Threads', maternal: 'Calvert Side', paternal: 'Linnell Side', maternalFirst: false };
    const filterHtml = st.filterable ? `
      <div class="story-filter-bar" role="group" aria-label="Filter sections by family side">
        <button type="button" class="sf-btn active" data-sf="all">${escapeHtml(fl.all)} (${(st.blocks || []).length})</button>
        ${fl.maternalFirst ? `
          <button type="button" class="sf-btn sf-mat" data-sf="maternal">${escapeHtml(fl.maternal)} (${matCount})</button>
          <button type="button" class="sf-btn sf-pat" data-sf="paternal">${escapeHtml(fl.paternal)} (${patCount})</button>
        ` : `
          <button type="button" class="sf-btn sf-pat" data-sf="paternal">${escapeHtml(fl.paternal)} (${patCount})</button>
          <button type="button" class="sf-btn sf-mat" data-sf="maternal">${escapeHtml(fl.maternal)} (${matCount})</button>
        `}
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
  if (btnWriters) btnWriters.addEventListener('click', () => switchToStory('writers'));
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
