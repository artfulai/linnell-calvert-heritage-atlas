/* ============================================================================
   SHARED WALKING-GRADE HERITAGE WORLD MAP ENGINE (411 VERIFIED LOCATIONS)
   Powers BOTH standalone `map.html` AND the World Map tab inside `index.html`.
   Features:
   - Clickable ancestor hyperlinks WITH kinship anchors near the start of every entry
   - Rooftop/entrance audited pins with Leaflet MarkerCluster spiderfying
   - Unclustered gleaming GOLD pins for Warwickshire churches with surviving Lunel stained glass
   - Street Map (Zoom 19), Topographic Footpaths, Satellite & Antique Atlas (auto-fallback)
   - Google Maps Pin + Google Maps Walking Directions + GPX (AllTrails/OS Maps) + KML export
   ============================================================================ */
(function () {
  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function gmapsPinUrl(loc) {
    return `https://www.google.com/maps/search/?api=1&query=${loc.lat.toFixed(5)},${loc.lon.toFixed(5)}`;
  }

  function gmapsWalkUrl(loc) {
    return `https://www.google.com/maps/dir/?api=1&destination=${loc.lat.toFixed(5)},${loc.lon.toFixed(5)}&travelmode=walking`;
  }

  const LAYERS = {
    osm: {
      url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      opts: { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }
    },
    topo: {
      url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
      opts: { maxZoom: 17, attribution: '&copy; OpenTopoMap (CC-BY-SA) &middot; OSM' }
    },
    sat: {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      opts: { maxZoom: 19, attribution: 'Tiles &copy; Esri World Imagery' }
    },
    natgeo: {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/NatGeo_World_Map/MapServer/tile/{z}/{y}/{x}',
      opts: { maxZoom: 12, attribution: 'Tiles &copy; Esri National Geographic' }
    }
  };

  window.initHeritageWorldMap = function initHeritageWorldMap(cfg) {
    const LOCATIONS = window.HERITAGE_LOCATIONS || [];
    const mapEl = document.getElementById(cfg.mapElId);
    if (!mapEl) return null;

    const map = L.map(cfg.mapElId, { preferCanvas: true, maxZoom: 19 }).setView([53.1, -1.6], 6);

    let activeKey = 'osm';
    let baseLayer = L.tileLayer(LAYERS.osm.url, LAYERS.osm.opts).addTo(map);
    let fallbackLayer = null;

    function setLayer(key) {
      activeKey = key;
      if (baseLayer) map.removeLayer(baseLayer);
      if (fallbackLayer) { map.removeLayer(fallbackLayer); fallbackLayer = null; }
      if (key === 'natgeo') {
        // Put OSM underneath so zooming past 12 on Antique Atlas seamlessly shows street detail instead of blank grey!
        fallbackLayer = L.tileLayer(LAYERS.osm.url, { maxZoom: 19, minZoom: 13, attribution: '&copy; OpenStreetMap' }).addTo(map);
        baseLayer = L.tileLayer(LAYERS.natgeo.url, { maxZoom: 12, attribution: LAYERS.natgeo.opts.attribution }).addTo(map);
      } else {
        baseLayer = L.tileLayer(LAYERS[key].url, LAYERS[key].opts).addTo(map);
      }
      if (cfg.layerBtns) {
        Object.entries(cfg.layerBtns).forEach(([k, id]) => {
          const b = document.getElementById(id);
          if (b) b.classList.toggle('active', k === key);
        });
      }
    }

    if (cfg.layerBtns) {
      Object.entries(cfg.layerBtns).forEach(([k, id]) => {
        const b = document.getElementById(id);
        if (b) b.addEventListener('click', () => setLayer(k));
      });
    }

    // Use MarkerCluster when loaded so 411 pins never hide under each other!
    const useCluster = typeof L.markerClusterGroup === 'function';
    const markerGroup = useCluster
      ? L.markerClusterGroup({
          maxClusterRadius: 34,
          spiderfyOnMaxZoom: true,
          showCoverageOnHover: false,
          zoomToBoundsOnClick: true,
          iconCreateFunction: (cluster) => {
            const kids = cluster.getAllChildMarkers();
            let mat = 0, pat = 0;
            kids.forEach(m => { if (m.options._branch === 'maternal') mat++; else pat++; });
            const cls = mat > pat ? 'cluster-mat' : 'cluster-pat';
            const n = cluster.getChildCount();
            const sz = n >= 40 ? 40 : (n >= 10 ? 34 : 28);
            return L.divIcon({
              html: `<div class="h-cluster ${cls}">${n}</div>`,
              className: 'h-cluster-wrap',
              iconSize: L.point(sz, sz)
            });
          }
        }).addTo(map)
      : L.layerGroup().addTo(map);

    // Dedicated always-visible top layer for GOLD Lunel stained-glass church pins!
    const goldLayer = L.layerGroup().addTo(map);

    // Populate region dropdown
    const regSel = document.getElementById(cfg.regionSelectId);
    if (regSel && regSel.options.length <= 1) {
      const regions = [...new Set(LOCATIONS.map(l => l.region))].sort();
      regions.forEach(reg => {
        const count = LOCATIONS.filter(l => l.region === reg).length;
        const opt = document.createElement('option');
        opt.value = reg;
        opt.textContent = `${reg} (${count})`;
        regSel.appendChild(opt);
      });
    }

    let activeBranch = 'all';
    const branchBtns = cfg.branchBtns || {};
    Object.entries(branchBtns).forEach(([br, id]) => {
      const b = document.getElementById(id);
      if (b) {
        b.addEventListener('click', () => {
          activeBranch = br;
          Object.entries(branchBtns).forEach(([k, bid]) => {
            const el = document.getElementById(bid);
            if (el) el.classList.toggle('active', k === br);
          });
          renderPins(true);
        });
      }
    });

    const searchInput = document.getElementById(cfg.searchInputId);
    if (regSel) regSel.addEventListener('change', () => renderPins(true));
    if (searchInput) searchInput.addEventListener('input', () => renderPins(false));

    // Render clickable ancestor pills WITH kinship brackets right near the top!
    function renderPeopleLinksHtml(loc, maxCount) {
      const links = (loc.people_links || []).slice(0, maxCount || 6);
      if (!links.length) return '';
      return links.map(pl => {
        const href = cfg.onSelectPerson ? `#person=${encodeURIComponent(pl.id)}` : `index.html#person=${encodeURIComponent(pl.id)}`;
        const kin = pl.kinship ? ` <span class="wm-kin">(${esc(pl.kinship)})</span>` : '';
        const brCls = pl.branch === 'maternal' ? 'wm-pl-mat' : (pl.branch === 'paternal' ? 'wm-pl-pat' : 'wm-pl-anc');
        return `<a class="wm-person-link ${brCls}" href="${href}" data-person-id="${esc(pl.id)}">${esc(pl.name)}${kin}</a>`;
      }).join('');
    }

    function wirePersonClicks(container) {
      if (!cfg.onSelectPerson || !container) return;
      container.querySelectorAll('a.wm-person-link').forEach(a => {
        a.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          cfg.onSelectPerson(a.getAttribute('data-person-id'));
        });
      });
    }

    let currentFiltered = LOCATIONS;
    const markersById = new Map();

    function renderPins(shouldFit) {
      const q = searchInput ? searchInput.value.trim().toLowerCase() : '';
      const reg = regSel ? regSel.value : 'all';

      currentFiltered = LOCATIONS.filter(l => {
        if (reg !== 'all' && l.region !== reg) return false;
        if (activeBranch !== 'all') {
          if (activeBranch === 'gold' && l.markerStyle !== 'gold') return false;
          if (activeBranch === 'paternal' && l.branch === 'maternal') return false;
          if (activeBranch === 'maternal' && l.branch === 'paternal') return false;
        }
        if (!q) return true;
        const tokens = q.split(/\s+/).filter(Boolean);
        const hay = (
          l.name + ' ' + l.region + ' ' + (l.summary || '') + ' ' + (l.badge || '') + ' ' +
          (l.people || []).join(' ') + ' ' +
          (l.people_links || []).map(x => x.name + ' ' + x.kinship).join(' ')
        ).toLowerCase();
        return tokens.every(t => hay.includes(t));
      });

      const badge = document.getElementById(cfg.showingBadgeId);
      if (badge) badge.textContent = `Showing ${currentFiltered.length} of ${LOCATIONS.length} pins`;

      markerGroup.clearLayers();
      goldLayer.clearLayers();
      markersById.clear();
      const bounds = [];
      const dirList = document.getElementById(cfg.dirListId);
      if (dirList) dirList.innerHTML = '';

      currentFiltered.forEach(loc => {
        bounds.push([loc.lat, loc.lon]);
        const isGold = loc.markerStyle === 'gold';
        const br = loc.branch || 'paternal';
        const pinColor = isGold ? '#d4a017' : (br === 'maternal' ? '#7e2629' : (br === 'both' ? '#8c611b' : '#1e4d3b'));

        const dotIcon = isGold
          ? L.divIcon({
              className: 'h-pin-wrap h-pin-gold-wrap',
              html: `<div class="h-pin-gold" title="Surviving Lunel Heraldic Stained Glass">&#10022;</div>`,
              iconSize: [22, 22],
              iconAnchor: [11, 11]
            })
          : L.divIcon({
              className: 'h-pin-wrap',
              html: `<div class="h-pin-dot" style="background:${pinColor};"></div>`,
              iconSize: [14, 14],
              iconAnchor: [7, 7]
            });

        const goldBadgeHtml = isGold
          ? `<div class="wm-gold-badge">&#10022; ${esc(loc.badge || 'Surviving Lunel Heraldic Glass')}</div>`
          : '';

        const popupHtml = `
          <div class="wm-popup${isGold ? ' wm-popup-gold' : ''}">
            ${goldBadgeHtml}
            <div class="wm-pop-title">${esc(loc.name)}</div>
            <div class="wm-pop-meta">${esc(loc.region)} &middot; <span>${esc(loc.precision || 'Verified')}</span></div>
            <div class="wm-pop-people">${renderPeopleLinksHtml(loc, 8)}</div>
            <div class="wm-pop-summary">${esc(loc.summary || '')}</div>
            <div class="wm-pop-actions">
              <a href="${gmapsPinUrl(loc)}" target="_blank" rel="noopener">Google Maps ↗</a>
              <a href="${gmapsWalkUrl(loc)}" target="_blank" rel="noopener">Walking Directions ↗</a>
            </div>
          </div>
        `;

        const marker = L.marker([loc.lat, loc.lon], {
          icon: dotIcon,
          _branch: br,
          _isGold: isGold,
          zIndexOffset: isGold ? 1000 : 0,
          title: loc.name
        }).bindPopup(popupHtml, { maxWidth: 330 });

        marker.on('popupopen', (ev) => {
          wirePersonClicks(ev.popup.getElement());
        });

        if (isGold) {
          goldLayer.addLayer(marker);
        } else {
          markerGroup.addLayer(marker);
        }
        markersById.set(loc.id, marker);

        if (dirList) {
          const row = document.createElement('div');
          row.className = 'dir-item' + (isGold ? ' dir-item-gold' : '');
          row.innerHTML = `
            <div class="dir-item-top">
              <span class="dir-branch-dot${isGold ? ' gold-dot' : ''}" style="background:${pinColor};"></span>
              <div class="dir-item-title">${esc(loc.name)}</div>
            </div>
            <div class="dir-item-people">${renderPeopleLinksHtml(loc, 4)}</div>
            <div class="dir-item-summary">${esc((loc.summary || '').slice(0, 140))}${(loc.summary || '').length > 140 ? '…' : ''}</div>
            <div class="dir-item-foot">
              <span class="dir-coords">${loc.lat.toFixed(5)}, ${loc.lon.toFixed(5)} &middot; ${esc(loc.precision || 'Verified')}</span>
              <span class="dir-links">
                <a class="gmap-link" href="${gmapsWalkUrl(loc)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Walk ↗</a>
                <a class="gmap-link" href="${gmapsPinUrl(loc)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Maps ↗</a>
              </span>
            </div>
          `;
          wirePersonClicks(row);
          row.addEventListener('click', (e) => {
            if (e.target.closest('a')) return;
            const openIt = () => {
              if (map.getZoom() < 15) {
                map.setView([loc.lat, loc.lon], 16, { animate: false });
              } else {
                map.panTo([loc.lat, loc.lon], { animate: false });
              }
              setTimeout(() => marker.openPopup(), 40);
            };
            if (!isGold && useCluster && typeof markerGroup.zoomToShowLayer === 'function') {
              markerGroup.zoomToShowLayer(marker, openIt);
            } else {
              openIt();
            }
          });
          dirList.appendChild(row);
        }
      });

      if (shouldFit && bounds.length > 0) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: activeBranch === 'gold' ? 12 : 13 });
      }
    }

    // Export KML (Google My Maps / Google Earth)
    function exportKml() {
      const placemarks = currentFiltered.map(l => {
        const who = (l.people_links || []).map(x => `${x.name} (${x.kinship})`).join('; ');
        return `
      <Placemark>
        <name>${esc(l.name)}</name>
        <description>${esc(who + (l.summary ? ' — ' + l.summary : ''))}</description>
        <Point><coordinates>${l.lon.toFixed(5)},${l.lat.toFixed(5)},0</coordinates></Point>
      </Placemark>`;
      }).join('');
      const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Linnell &amp; Calvert-Sowerby-Ogilvie-Macklam Heritage Map (${currentFiltered.length} Verified Locations)</name>
    ${placemarks}
  </Document>
</kml>`;
      const blob = new Blob([kml], { type: 'application/vnd.google-earth.kml+xml' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `linnell_calvert_${currentFiltered.length}_locations.kml`;
      a.click();
    }

    // Export GPX (AllTrails / OS Maps / Gaia GPS / Garmin Walks!)
    function exportGpx() {
      const wpts = currentFiltered.map(l => {
        const who = (l.people_links || []).map(x => `${x.name} (${x.kinship})`).join('; ');
        return `  <wpt lat="${l.lat.toFixed(5)}" lon="${l.lon.toFixed(5)}">
    <name>${esc(l.name)}</name>
    <desc>${esc(who + (l.summary ? ' — ' + l.summary : ''))}</desc>
    <type>${esc(l.region)}</type>
  </wpt>`;
      }).join('\n');
      const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Linnell &amp; Calvert Family Heritage Atlas" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>Linnell &amp; Calvert Heritage Walking Waypoints (${currentFiltered.length} Sites)</name></metadata>
${wpts}
</gpx>`;
      const blob = new Blob([gpx], { type: 'application/gpx+xml' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `linnell_calvert_${currentFiltered.length}_walking_waypoints.gpx`;
      a.click();
    }

    const kmlBtn = document.getElementById(cfg.kmlBtnId);
    if (kmlBtn) kmlBtn.addEventListener('click', exportKml);
    const gpxBtn = document.getElementById(cfg.gpxBtnId);
    if (gpxBtn) gpxBtn.addEventListener('click', exportGpx);

    renderPins(false);

    // Support URL hash #loc=<id> on standalone map.html!
    function focusLocationById(lid) {
      const loc = LOCATIONS.find(x => x.id === lid);
      const marker = markersById.get(lid);
      if (loc && marker) {
        const openIt = () => {
          map.setView([loc.lat, loc.lon], 16, { animate: false });
          setTimeout(() => marker.openPopup(), 40);
        };
        if (!marker.options._isGold && useCluster && typeof markerGroup.zoomToShowLayer === 'function') {
          markerGroup.zoomToShowLayer(marker, openIt);
        } else {
          openIt();
        }
      }
    }

    return { map, renderPins, setLayer, focusLocationById };
  };
})();
