/* ============================================================================
   ASK THE FAMILY TREE — Grounded AI Family Historian (Gemini 4 Hydrogen)
   - Works seamlessly on Android, Windows/Linux PC, Mac, and iPad/iOS
   - Zero API keys in client code (routed via secure London Cloud Run proxy)
   - Grounded strictly in live HERITAGE_PEOPLE, HERITAGE_LOCATIONS & STORIES
   - Clickable [[id|Name]] relative pills jump straight to the Parchment Tree
   - Elderly-friendly: A-/A+ text zoom, Voice Input (en-GB), Read Aloud (en-GB)
   ============================================================================ */
(function () {
  'use strict';

  const API_ENDPOINT = window.HERITAGE_ASK_API || 'https://heritage-atlas-ask-951723469921.europe-west2.run.app/ask';
  const PEOPLE = window.HERITAGE_PEOPLE || [];
  const LOCATIONS = window.HERITAGE_LOCATIONS || [];
  const LAYOUT = window.HERITAGE_LAYOUT || { FAMILIES: [] };
  const STORIES = window.HERITAGE_STORIES || {};

  const byId = new Map(PEOPLE.map(p => [p.id, p]));

  // ---------------- 1. BUILD 1-HOP FAMILY GRAPH ----------------
  const neighbors = new Map();
  function link(a, b) {
    if (!a || !b || a === b || !byId.has(a) || !byId.has(b)) return;
    if (!neighbors.has(a)) neighbors.set(a, new Set());
    if (!neighbors.has(b)) neighbors.set(b, new Set());
    neighbors.get(a).add(b);
    neighbors.get(b).add(a);
  }
  for (const fam of (LAYOUT.FAMILIES || [])) {
    const ps = fam.parents || [];
    const cs = fam.children || [];
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) link(ps[i], ps[j]);
    }
    for (const p of ps) for (const c of cs) link(p, c);
    for (let i = 0; i < cs.length; i++) {
      for (let j = i + 1; j < cs.length; j++) link(cs[i], cs[j]);
    }
  }

  // ---------------- 2. SEARCH INDEX & FUZZY PHONETIC ALIASES ----------------
  const PHONETIC_MAP = [
    [/\bmacklin\b|\bmaclam\b|\bmacklem\b|\bmacklum\b/g, 'macklam'],
    [/\bogilvy\b|\bogilvey\b/g, 'ogilvie'],
    [/\bdonovan\b|\bdonnavan\b|\bdonnaren\b/g, 'donnaven'],
    [/\bsowerbee\b|\bsourby\b/g, 'sowerby'],
    [/\blawton\b|\blaughton\b|\blowton\b/g, 'loughton'],
    [/\bcalvet\b|\bcalvort\b/g, 'calvert'],
    [/\blinnel\b|\blynell\b|\blynnell\b|\blunel\b/g, 'linnell'],
    [/\bbirch\b/g, 'burch'],
    [/\bgoodreed\b/g, 'goodred'],
    [/\bwallis\b/g, 'wallace'],
    [/\bdecarle\b/g, 'de carle'],
    [/\bwatson\b/g, 'watkins'],
    [/\bcrick\b|\bdouble helix\b|\bdna\b/g, 'crick vernon paul'],
    [/\bdarwin\b|\bbeagle\b|\bbarnacle\b/g, 'darwin sowerby'],
    [/\bhandbag\b|\bsinger\b|\bmidwife\b|\bpegler\b/g, 'handbag winifred alfred eliza curnock'],
    [/\bgaol\b|\bprison\b|\bwarder\b/g, 'gaol prison warder aris charles macklam'],
    [/\bstamps?\b|\bphilatel\w*\b/g, 'stamp philatelist wallace george calvert'],
    [/\bboilers?\b|\bkayenco\b|\bfarnworth\b|\ballied ironfounders\b/g, 'kayenco frederick kay frank farnworth'],
    [/\bsextant\b|\bmicroscope\b|\bmeredith\b|\bbond street\b|\bold bailey\b/g, 'meredith sextant microscope old bailey sowerby'],
    [/\bjellyfish\b|\bcraspedacusta\b|\bmedusa\b|\bregent.?s park\b/g, 'william sowerby jellyfish craspedacusta'],
    [/\bcroce di guerra\b|\basiago\b|\bpiave\b|\bvittorio veneto\b/g, 'albert cyril calvert croce di guerra italy'],
    [/\bpatents?\b|\bformaldehyde\b|\bbastian\b|\bevering\b|\belmhurst\b|\bmetropolitan laboratories\b/g, 'george calvert patent formaldehyde bastian evering elmhurst'],
    [/\bploughman\b|\bchamber idyll\b|\bshoreham\b|\bgold rocks\b|\balfonso\b/g, 'edward calvert blake john calvert albert frederick'],
    [/\bww1\b|\bwwi\b|\bfirst world war\b|\bgreat war\b/g, 'wwi 1914 1915 1916 1917 1918 arras vermelles boisselle larkhill italy'],
    [/\bww2\b|\bwwii\b|\bsecond world war\b|\bpow\b|\bstalag\b/g, 'wwii 1940 1942 1943 1944 1945 athens tobruk alamein gazala cassino stalag vernon home guard']
  ];

  function normalizeText(str) {
    let s = String(str || '').toLowerCase()
      .replace(/['’`]/g, '')
      .replace(/[^a-z0-9\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    for (const [rx, rep] of PHONETIC_MAP) s = s.replace(rx, rep);
    return s;
  }

  const STOP_WORDS = new Set([
    'the','and','for','with','that','this','from','what','where','when','who','why','how',
    'tell','about','does','did','was','were','are','have','has','had','can','could','would',
    'into','onto','your','our','their','his','her','him','she','they','them','there','here',
    'some','any','all','more','most','many','much','very','just','like','know','please','tree',
    'family','ancestors','relatives','people','born','died','lived','live','called','named'
  ]);

  // Role-based anchor boosts for natural speech ("my father", "my mum", "my grandfather", etc.)
  const ROLE_BOOSTS = [
    { rx: /\b(my )?(dad|father|derrick)\b/i, ids: ['derrick_george_calvert', 'harry_wilfred_linnell', 'tessa_mary_calvert'] },
    { rx: /\b(my )?(mum|mom|mother|mary macklam|winifred)\b/i, ids: ['mary_macklam', 'winifred_kay', 'tessa_mary_calvert'] },
    { rx: /\b(my )?(husband|geoff|geoffrey)\b/i, ids: ['geoffrey_frank_linnell', 'harry_wilfred_linnell', 'winifred_kay'] },
    { rx: /\b(my )?(wife|tessa)\b/i, ids: ['tessa_mary_calvert', 'derrick_george_calvert', 'mary_macklam'] },
    { rx: /\b(my )?(sons?|philip|kristian)\b/i, ids: ['philip_and_kristian', 'tessa_mary_calvert', 'geoffrey_frank_linnell'] },
    { rx: /\b(my )?(grandparents?|grandfather|grandad|grandpa|grandmother|gran|granny|nan)\b/i,
      ids: ['george_calvert','ideal_rose_bedford','james_macklam','marie_tobin','harry_charles_linnell','sarah_ann_loughton','alfred_hilton_kay','eliza_ann_donnaven'] },
    { rx: /\b(middle name|ogilvie|ogilvy)\b/i,
      ids: ['tessa_mary_calvert','mary_macklam','sarah_livingston_ogilvie','david_aitken_ogilvie','george_ogilvie_1808','christian_donaldson','william_donaldson_1777','janet_bell_1750','john_bell_margaret_craig_1750','edwin_ogilvie_macklam'] },
    { rx: /\b(sister|half-sister|rosemary)\b/i, ids: ['rosemary_anne_baker', 'mary_macklam', 'tessa_mary_calvert'] },
    { rx: /\b(uncles?|aunts?)\b/i,
      ids: ['aubrey_cecil_calvert','jack_malcolm_calvert','gordon_roland_calvert','iris_clara_calvert','marjorie_joan_calvert','joseph_macklam','frank_kay_uncle_frank','frederick_kay_uncle_fred','marion_kay_perry','maud_eleanor_kay','mary_irene_kay'] },
    { rx: /\b(hero|heroes|brave|courage|sacrifice|medals?|vc|mc|croce|killed|war)\b/i,
      ids: ['derrick_george_calvert','aubrey_cecil_calvert','cecil_f_h_calvert','albert_cyril_calvert','alfred_joseph_macklam','edwin_ogilvie_macklam','levi_watkins','harry_blythe_loughton','harry_charles_linnell','frank_kay_uncle_frank','john_keith_sowerby_aif','roy_austin_sowerby'] },
    { rx: /\b(famous|celebrity|history|brushes|darwin|blake|crick|churchill|marx|bright|lovecraft|xenia|cook|kipling|engels|tesla|edison|duke of york|nash)\b/i,
      ids: ['paul_john_calvert_1907','james_sowerby','gb_sowerby_1','gb_sowerby_2','gb_sowerby_3','james_de_carle_sowerby','nicholas_meredith_bond_st','de_carle_brettingham','albert_frederick_calvert','george_calvert','hilton_kay','derrick_george_calvert','john_calvert','henry_burgess_drake','william_sowerby_jellyfish'] },
    { rx: /\b(meredith|sextant|microscope|new bond street|old bailey|pons|duke of york)\b/i,
      ids: ['nicholas_meredith_bond_st','mary_pons_meredith','samuel_mary_meredith_1754','elizabeth_meredith_sowerby','gb_sowerby_1','de_carle_brettingham'] },
    { rx: /\b(hitchin|hitchen|atherstone|hockliffe|totteridge|camden town|odiham)\b/i,
      ids: ['rev_thomas_hitchen','susannah_maria_hitchin','margaret_hitchen_sowerby','gb_sowerby_2'] },
    { rx: /\b(frank kay|farnworth|parliament|candidate|millicent|poulton|kayenco|chesham|allied ironfounders|uncle fred)\b/i,
      ids: ['frank_kay_uncle_frank','millicent_mallard_kay','frederick_kay_uncle_fred','john_fl_kay_1932','frank_clifton_kay','alfred_hilton_kay','winifred_kay'] },
    { rx: /\b(goodred|arabella|keswick|charles sowerby|richard sowerby)\b/i,
      ids: ['arabella_goodred_1741','john_goodred_westminster','elizabeth_goodred_westminster','charles_sowerby_keswick','richard_sowerby_holborn','elizabeth_hodgkin_sowerby','john_sowerby_1718','james_sowerby'] },
    { rx: /\b(burch|vocalist|soprano|locomotive|whalley|turnpike)\b/i,
      ids: ['mary_ann_burch_kay','richard_burch_1837','john_burch_whalley','alfred_burch_1841','walter_burch_esq','hilton_kay'] },
    { rx: /\b(dawson fold|richard kay|heap|wrigley brook|shakspear|pescoe|culworth|tack|boston stump|blythe)\b/i,
      ids: ['john_dawson_dawson_fold','ann_dawson_kay','richard_kay_heap_1758','william_ann_wells_daventry','john_wells_hannah_pescoe','richard_pescoe_mary_wills','john_smith_elizabeth_tack','john_tack_culworth_1704','stephen_blythe_sarah_henderson'] },
    { rx: /\b(wallace|stamp|philatector|broad street|melbourne|bournemouth)\b/i,
      ids: ['john_alfred_wallace','herbert_albert_wallace','albert_alfred_wallace_1903','annie_easley_wallace','ellen_wallace_1874','clara_wallace','george_calvert'] },
    { rx: /\b(aris|bedford|stella|sandwich|coldbath|lawford|camden|queenborough|seering|ruddiman|limehouse)\b/i,
      ids: ['stella_bedford','ideal_rose_bedford','thomas_aris_sr_sandwich','thomas_aris','emily_hall_aris','seering_hall_elizabeth_matthews','seering_hall_mary_penall','thomas_aris_coldbath_1742','john_aris_rn_1843','john_elizabeth_taylor_limehouse','william_ruddiman_tincking','sweet_patience_bedford','violet_bedford','julia_emily_aris'] },
    { rx: /\b(macklam|glasgow|shaw|brancepeth|jackson|caselaw|bees|militia|ushaw|hill top|esh|warder|gilesgate)\b/i,
      ids: ['mary_macklam','james_macklam','anthony_macklam','mary_macklam_sr','james_macklam_1801','john_macklam_1769_scotland','charles_macklam_preston_1855','edwin_ogilvie_macklam','charles_norman_macklam','john_shaw_1781_esh','hannah_jackson_shaw','bartholomew_jackson_1749','john_caselaw_newburn','william_elizabeth_caselaw'] },
    { rx: /\b(patent|patents|inventor|formaldehyde|bastian|evering|elmhurst|lawford|ammonia|hydrogenation|disinfector|decarbonis|bourne end|goldhawk|platt brothers)\b/i,
      ids: ['george_calvert','ideal_rose_bedford','stella_bedford','richard_burch_1837','frederick_kay_uncle_fred','robert_dawson_kay'] },
    { rx: /\b(edward calvert|shoreham|ploughman|chamber idyll|gold rocks|alfonso|darnley|brixton|appledore|lostwithiel)\b/i,
      ids: ['edward_calvert_artist','rowland_edward_calvert','john_calvert','albert_frederick_calvert'] },
    { rx: /\b(loughton|gedney|owston|dugdale|chapman|mowbray|fens?|belton)\b/i,
      ids: ['sarah_ann_loughton','james_adlard_loughton','james_loughton_sr','martha_mowbray_chapman','william_loughton_1807','william_laughton_1739','james_ann_laughton_owston','james_laughton_sarah_bate_1698','martha_grundy_loughton','harry_blythe_loughton','norman_thomas_loughton_pow'] },
    { rx: /\b(new zealand|murcott|emma colvin|nelson|brightwater)\b/i,
      ids: ['george_murcott_nz','william_murcott_nz','henry_murcott_nz','mary_ann_faulkner_murcott'] },
    { rx: /\b(australia|sydney|png|papua|tobruk|alamein|roebourne|westralia|bondi|collaroy)\b/i,
      ids: ['albert_frederick_calvert','leonard_cecil_calvert','gb_sowerby_4','john_keith_sowerby_aif','roy_austin_sowerby','james_de_carle_sowerby_ranr','matron_elizabeth_sowerby','brett_sowerby_jr','gordon_roland_calvert','henry_charlotte_sowerby'] },
    { rx: /\b(china|peking|shanghai|taiyuan|boxer|smithsonian|korea|hong kong)\b/i,
      ids: ['arthur_de_carle_sowerby','rev_arthur_sowerby_china','florence_sowerby_drake','frederick_seguier_drake','henry_burgess_drake','kenneth_mccoy_rcaf','john_calvert'] }
  ];

  // Precompute searchable text per person and location
  const personIndex = PEOPLE.map(p => {
    const bioArr = Array.isArray(p.bio) ? p.bio : (p.bio ? [String(p.bio)] : []);
    const factsArr = Array.isArray(p.facts) ? p.facts : [];
    const nameBlob = normalizeText([p.name, p.shortName, p.kinship, p.relation, p.roleShort].join(' '));
    const fullBlob = normalizeText([
      p.name, p.shortName, p.dates, p.kinship, p.relation, p.roleShort,
      p.tagline, ...bioArr, ...factsArr
    ].join(' '));
    return { p, nameBlob, fullBlob, bioArr, factsArr };
  });

  const locIndex = LOCATIONS.map(l => ({
    l,
    blob: normalizeText([l.name, l.region, l.summary, ...(l.people || [])].join(' '))
  }));

  function cleanBioText(txt) {
    // Keep [[id|Name]] intact for valid IDs so the model can cite exact clickable IDs!
    return String(txt || '').replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, (m, id, name) =>
      byId.has(id) ? `[[${id}|${name}]]` : name
    );
  }

  function formatPersonRecord(p, compact) {
    const bioArr = Array.isArray(p.bio) ? p.bio : (p.bio ? [String(p.bio)] : []);
    const factsArr = Array.isArray(p.facts) ? p.facts : [];
    const header = `• ID=${p.id} | Name: ${p.name} | Branch: ${p.branch || ''} | Kinship: ${p.kinship || p.relation || ''} | Dates: ${p.dates || ''}`;
    const tag = p.tagline ? `  Summary: ${cleanBioText(p.tagline)}` : '';
    if (compact) {
      const firstBio = bioArr[0] ? `  Note: ${cleanBioText(bioArr[0]).slice(0, 320)}` : '';
      return [header, tag, firstBio].filter(Boolean).join('\n');
    }
    const bioTxt = bioArr.map(cleanBioText).join(' ').slice(0, 1450);
    const factsTxt = factsArr.length ? `  Key facts: ${factsArr.slice(0, 6).join('; ')}` : '';
    return [header, tag, bioTxt ? `  Bio: ${bioTxt}` : '', factsTxt].filter(Boolean).join('\n');
  }

  function buildCoreAnchor() {
    return [
      `ATLAS OVERVIEW: ${PEOPLE.length} documented family profiles (${Object.keys(LAYOUT.LAYOUT || {}).length} placed on the Parchment Tree) and ${LOCATIONS.length} verified heritage locations worldwide.`,
      `CENTER OF THE TREE:`,
      `- [[tessa_mary_calvert|Tessa Mary Ogilvie Calvert-Linnell]] (b. 20 March 1944, Berkhamsted) & husband [[geoffrey_frank_linnell|Geoffrey Frank Linnell]] (b. 19 March 1944, Stockport) → parents of Kristian & Philip.`,
      `- Tessa's parents: [[derrick_george_calvert|Capt. Derrick George Calvert]] (1909–28 Dec 1944, KIA Athens) & [[mary_macklam|Mary Macklam]] (27 Feb 1911–6 Mar 1963, Derry & Toms Kensington; later m. Alan Baker → half-sister [[rosemary_anne_baker|Rosemary Anne Baker]]).`,
      `- Tessa's grandparents: [[george_calvert|George Calvert, F.R.P.S.L.]] (1878–1959, biological son of [[gb_sowerby_3|G. B. Sowerby III]] & [[eliza_clara_easley|Eliza Clara Easley]]) & [[ideal_rose_bedford|Ideal Rose Bedford]] (1889–1952, d/o [[stella_bedford|Alice Aris / Stella Bedford]]); [[james_macklam|James Macklam]] (1878–1951, Ushaw College bootmaker, s/o [[anthony_macklam|Anthony Macklam]] & [[sarah_livingston_ogilvie|Sarah Livingston Ogilvie]]) & [[marie_tobin|Marie Tobin]] (1882–1952).`,
      `- Geoff's parents: [[harry_wilfred_linnell|Harry Wilfred Linnell]] (1905–1986) & [[winifred_kay|Winifred Kay]] (1905–1994, 4 Alford Rd Stockport; elder son [[harry_donovan_linnell|Harry Donovan 'Don' Linnell]] 1937–2012).`,
      `- Geoff's grandparents: [[harry_charles_linnell|L.-Cpl. Harry Charles Linnell]] (1881–1951, Nuneaton Master Builder, early WWI volunteer landing in France 6 July 1915 with 1st Bn. Royal Warwickshire Regt. #11350 [1914–15 Star Trio] → L.-Cpl. 414371, 944th Area Employment Artisan Co., Labour Corps, 22 Bracebridge St Absent Voters' List 1918–19) & [[sarah_ann_loughton|Sarah Ann Loughton]] (1886–1960); [[alfred_hilton_kay|Alfred Hilton Kay]] (1864–1924, Northern Rubber / Lister's Mills) & [[eliza_ann_donnaven|Eliza Ann Donnaven]] (1868–1929, Certificated Midwife; wed 18 Oct 1889 New York City Hall).`
    ].join('\n');
  }

  function retrieveContext(question, history) {
    const recentUserText = (history || [])
      .filter(h => h.role === 'user')
      .slice(-2)
      .map(h => h.text)
      .join(' ');
    const normQ = normalizeText(question);
    const normCombined = normalizeText(question + ' ' + recentUserText);
    const rawTokens = normQ.split(' ').filter(t => t.length >= 2 && !STOP_WORDS.has(t));
    const histTokens = normCombined.split(' ').filter(t => t.length >= 3 && !STOP_WORDS.has(t));
    const bigrams = [];
    for (let i = 0; i < rawTokens.length - 1; i++) bigrams.push(rawTokens[i] + ' ' + rawTokens[i + 1]);

    const scores = new Map();
    function addScore(id, pts) {
      if (!byId.has(id)) return;
      scores.set(id, (scores.get(id) || 0) + pts);
    }

    // 1. Role & theme boosts
    for (const rb of ROLE_BOOSTS) {
      if (rb.rx.test(question)) {
        rb.ids.forEach((id, idx) => addScore(id, idx < 3 ? 28 : 16));
      } else if (recentUserText && rb.rx.test(recentUserText)) {
        rb.ids.slice(0, 4).forEach(id => addScore(id, 6));
      }
    }

    // 2. Token & bigram matching across all 586 people
    for (const item of personIndex) {
      let s = 0;
      for (const bg of bigrams) {
        if (item.nameBlob.includes(bg)) s += 32;
        else if (item.fullBlob.includes(bg)) s += 14;
      }
      for (const tok of rawTokens) {
        if (item.nameBlob.includes(tok)) s += (tok.length >= 5 ? 14 : 9);
        else if (item.fullBlob.includes(tok)) s += (tok.length >= 5 ? 5 : 3);
      }
      // Subtle carry-over from recent conversation turn for follow-ups ("what happened to him?")
      if (s === 0 && rawTokens.length <= 5) {
        for (const tok of histTokens) {
          if (item.nameBlob.includes(tok)) s += 4;
        }
      }
      if (s > 0) {
        if (item.p.direct) s += 2;
        addScore(item.p.id, s);
      }
    }

    // 3. Location matching (boosts linked people + collects matching places)
    const locMatches = [];
    for (const li of locIndex) {
      let ls = 0;
      for (const bg of bigrams) if (li.blob.includes(bg)) ls += 16;
      for (const tok of rawTokens) if (li.blob.includes(tok)) ls += (tok.length >= 5 ? 6 : 3);
      if (ls > 0) {
        locMatches.push({ l: li.l, ls });
        for (const pl of (li.l.people_links || [])) {
          if (pl.id) addScore(pl.id, Math.min(10, ls));
        }
      }
    }
    locMatches.sort((a, b) => b.ls - a.ls);

    // 4. Rank top people & expand 1-hop family neighbors of top 5
    const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
    const selectedIds = [];
    const seen = new Set();
    for (const [id] of ranked.slice(0, 16)) {
      if (!seen.has(id)) { seen.add(id); selectedIds.push({ id, compact: false }); }
    }
    // Add immediate parents/spouses/children of top 4 hits as compact context
    for (const [id] of ranked.slice(0, 4)) {
      const nb = neighbors.get(id);
      if (!nb) continue;
      let added = 0;
      for (const nid of nb) {
        if (!seen.has(nid) && added < 4 && selectedIds.length < 24) {
          seen.add(nid);
          selectedIds.push({ id: nid, compact: true });
          added++;
        }
      }
    }

    // 5. Assemble grounded context (strictly capped under 38,000 chars)
    const sections = [buildCoreAnchor()];
    if (selectedIds.length) {
      sections.push('\nMATCHING FAMILY PROFILES:');
      let chars = sections[0].length;
      for (const entry of selectedIds) {
        const p = byId.get(entry.id);
        if (!p) continue;
        const block = formatPersonRecord(p, entry.compact || chars > 22000);
        if (chars + block.length > 32000) break;
        sections.push(block);
        chars += block.length;
      }
    }
    if (locMatches.length) {
      sections.push('\nMATCHING VERIFIED HERITAGE LOCATIONS:');
      for (const { l } of locMatches.slice(0, 10)) {
        const ppl = (l.people || []).slice(0, 4).join(', ');
        sections.push(`• ${l.name} (${l.region || ''}) — ${ppl}: ${String(l.summary || '').slice(0, 260)}`);
      }
    }

    return {
      contextText: sections.join('\n').slice(0, 38000),
      topPeople: selectedIds.slice(0, 6).map(e => byId.get(e.id)).filter(Boolean)
    };
  }

  // ---------------- 3. RENDER RICH TEXT WITH CLICKABLE RELATIVE CHIPS ----------------
  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatInline(text) {
    let html = text;
    // Replace valid [[id|Name]] tokens with clickable heirloom pills; strip unknown IDs cleanly!
    html = html.replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, (_, id, label) => {
      const cleanId = id.trim();
      if (byId.has(cleanId)) {
        return `<button type="button" class="ask-rel-chip" data-jump-id="${escapeHtml(cleanId)}" title="View ${label} on the family tree">✦ ${label} ↗</button>`;
      }
      return `<strong>${label}</strong>`;
    });
    // Bold before italic, avoiding stray bullets
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/(^|[\s(—–-])\*([^*\n]+)\*(?=$|[\s.,;:!?)'"—–-])/g, '$1<em>$2</em>');
    return html;
  }

  function formatAnswerHtml(rawText) {
    const escaped = escapeHtml(rawText || '');
    const lines = escaped.split('\n');
    const out = [];
    let inList = false;
    for (const line of lines) {
      const t = line.trim();
      if (!t) {
        if (inList) { out.push('</ul>'); inList = false; }
        continue;
      }
      const bulletMatch = t.match(/^(?:[-•*]|\d+\.)\s+(.*)$/);
      if (bulletMatch) {
        if (!inList) { out.push('<ul class="ask-list">'); inList = true; }
        out.push(`<li>${formatInline(bulletMatch[1])}</li>`);
      } else {
        if (inList) { out.push('</ul>'); inList = false; }
        out.push(`<p>${formatInline(t)}</p>`);
      }
    }
    if (inList) out.push('</ul>');
    return out.join('');
  }

  function stripForSpeech(rawText) {
    return String(rawText || '')
      .replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, '$1')
      .replace(/[*_`#]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // ---------------- 4. LOCAL OFFLINE FALLBACK ----------------
  function buildLocalFallback(question, topPeople) {
    if (!topPeople.length) {
      return "I couldn't reach the cloud historian right now, and I didn't find an exact local match for that phrase. Try asking about a surname like **Calvert**, **Macklam**, **Ogilvie**, **Sowerby**, **Linnell**, **Loughton**, **Kay**, or **Donnaven**, or tap any starter question below.";
    }
    const lines = [
      "I'm currently in offline quick-lookup mode, so here are the closest verified relatives from the tree:"
    ];
    for (const p of topPeople.slice(0, 5)) {
      const tag = p.tagline ? ' — ' + cleanBioText(p.tagline).slice(0, 170) : '';
      lines.push(`- [[${p.id}|${p.name}]] (${p.kinship || p.dates || ''})${tag}`);
    }
    return lines.join('\n');
  }

  // ---------------- 5. SPEECH SYNTHESIS (READ ALOUD) & VOICE INPUT ----------------
  let activeSpeakBtn = null;
  function stopSpeaking() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    if (activeSpeakBtn) {
      activeSpeakBtn.textContent = '🔊 Read aloud';
      activeSpeakBtn.classList.remove('speaking');
      activeSpeakBtn = null;
    }
  }

  function speakText(rawText, btn) {
    if (!('speechSynthesis' in window)) return;
    if (activeSpeakBtn === btn) {
      stopSpeaking();
      return;
    }
    stopSpeaking();
    const utter = new SpeechSynthesisUtterance(stripForSpeech(rawText));
    utter.lang = 'en-GB';
    utter.rate = 0.94;
    const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
    const ukVoice = voices.find(v => /en-GB/i.test(v.lang) && /female|serena|kate|martha|libby|sonia|google uk english female/i.test(v.name))
      || voices.find(v => /en-GB/i.test(v.lang))
      || voices.find(v => /^en/i.test(v.lang));
    if (ukVoice) utter.voice = ukVoice;
    activeSpeakBtn = btn;
    btn.textContent = '⏹ Stop reading';
    btn.classList.add('speaking');
    utter.onend = stopSpeaking;
    utter.onerror = stopSpeaking;
    window.speechSynthesis.speak(utter);
  }

  // ---------------- 6. MOUNT UI (HEADER BUTTON + FLOATING PILL + DRAWER) ----------------
  function initAskUI() {
    const STARTERS = [
      'Where does the middle name Ogilvie come from?',
      'Tell me about Capt. Derrick Calvert',
      'Tell me about Harry Charles Linnell in WWI',
      'How is the family connected to Charles Darwin’s illustrators?',
      'Who in the tree worked alongside Francis Crick?',
      'Tell me about Winifred Kay’s handbag and Uncle Frank Kay'
    ];

    // Add prominent gilded button in header navigation
    const nav = document.querySelector('.mode-switch');
    let headerBtn = null;
    if (nav) {
      headerBtn = document.createElement('button');
      headerBtn.id = 'btn-ask-tree-top';
      headerBtn.type = 'button';
      headerBtn.className = 'mode-btn ask-top-btn';
      headerBtn.innerHTML = '✦ Ask the Tree';
      nav.appendChild(headerBtn);
    }

    // Add gentle floating heirloom button (great on mobile / Android / iPad!)
    const fab = document.createElement('button');
    fab.id = 'ask-tree-fab';
    fab.type = 'button';
    fab.className = 'ask-fab';
    fab.setAttribute('aria-label', 'Ask the Family Tree');
    fab.innerHTML = '<span class="ask-fab-star" aria-hidden="true">✦</span><span>Ask the Tree</span>';
    document.body.appendChild(fab);

    // Backdrop + Drawer
    const backdrop = document.createElement('div');
    backdrop.id = 'ask-backdrop';
    backdrop.className = 'ask-backdrop hidden';
    document.body.appendChild(backdrop);

    const drawer = document.createElement('aside');
    drawer.id = 'ask-drawer';
    drawer.className = 'ask-drawer hidden';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-label', 'Ask the Family Tree Historian');
    drawer.innerHTML = `
      <div class="ask-head">
        <div class="ask-head-title-wrap">
          <div class="ask-kicker">✦ Family Historian · Powered by Gemini 4 Hydrogen</div>
          <h2 class="ask-title">Ask the Family Tree</h2>
        </div>
        <div class="ask-head-actions">
          <button id="ask-font-down" class="ask-icon-btn" type="button" title="Smaller text" aria-label="Smaller text">A−</button>
          <button id="ask-font-up" class="ask-icon-btn" type="button" title="Larger text" aria-label="Larger text">A+</button>
          <button id="ask-clear-btn" class="ask-icon-btn" type="button" title="Start new conversation">Reset</button>
          <button id="ask-close-btn" class="ask-close-btn" type="button" title="Close (Esc)" aria-label="Close">×</button>
        </div>
      </div>

      <div id="ask-messages" class="ask-messages" aria-live="polite"></div>

      <form id="ask-form" class="ask-form" autocomplete="off">
        <button id="ask-mic-btn" class="ask-mic-btn hidden" type="button" title="Tap and speak your question" aria-label="Speak your question">🎤</button>
        <textarea id="ask-input" class="ask-input" rows="1" placeholder="Ask a question…" aria-label="Ask a question about the family tree"></textarea>
        <button id="ask-send-btn" class="ask-send-btn" type="submit">Ask</button>
      </form>
      <div id="ask-voice-status" class="ask-voice-status hidden">🎤 Listening… speak your question now</div>
      <div class="ask-foot">Answers are grounded strictly in our ${PEOPLE.length} verified profiles &amp; ${LOCATIONS.length} locations. Tap any gilded name to jump there on the tree.</div>
    `;
    document.body.appendChild(drawer);

    const msgBox = drawer.querySelector('#ask-messages');
    const form = drawer.querySelector('#ask-form');
    const input = drawer.querySelector('#ask-input');
    const sendBtn = drawer.querySelector('#ask-send-btn');
    const micBtn = drawer.querySelector('#ask-mic-btn');
    const voiceStatus = drawer.querySelector('#ask-voice-status');
    const closeBtn = drawer.querySelector('#ask-close-btn');
    const clearBtn = drawer.querySelector('#ask-clear-btn');
    const fontUp = drawer.querySelector('#ask-font-up');
    const fontDown = drawer.querySelector('#ask-font-down');

    let chatHistory = [];
    let busy = false;

    // Text size preference (great for Tessa on phone, tablet, or PC!)
    let fontSize = Number(localStorage.getItem('heritage_ask_fontsize') || 17);
    if (!Number.isFinite(fontSize) || fontSize < 14 || fontSize > 23) fontSize = 17;
    function applyFontSize() {
      drawer.style.setProperty('--ask-font-size', fontSize + 'px');
      localStorage.setItem('heritage_ask_fontsize', String(fontSize));
    }
    applyFontSize();
    fontUp.addEventListener('click', () => { fontSize = Math.min(23, fontSize + 1.5); applyFontSize(); });
    fontDown.addEventListener('click', () => { fontSize = Math.max(14, fontSize - 1.5); applyFontSize(); });

    function renderWelcome() {
      stopSpeaking();
      chatHistory = [];
      msgBox.innerHTML = `
        <div class="ask-msg ask-msg-bot">
          <div class="ask-bubble">
            <p><strong>Welcome!</strong> Ask me anything about the Linnell, Calvert, Macklam, Ogilvie, Sowerby, Kay, Loughton, Aris, or Donnaven families — in plain English, by typing or tapping the microphone.</p>
            <p>Whenever I mention a relative, you can tap their gilded name to jump straight to them on the family tree.</p>
          </div>
        </div>
        <div class="ask-starters" aria-label="Suggested questions">
          <div class="ask-starters-label">Try tapping a question:</div>
          ${STARTERS.map(q => `<button type="button" class="ask-starter-btn">${escapeHtml(q)}</button>`).join('')}
        </div>
      `;
      msgBox.querySelectorAll('.ask-starter-btn').forEach(b => {
        b.addEventListener('click', () => submitQuestion(b.textContent));
      });
    }
    renderWelcome();

    function openDrawer() {
      drawer.classList.remove('hidden');
      backdrop.classList.remove('hidden');
      fab.classList.add('hidden');
      if (headerBtn) headerBtn.classList.add('active-ask');
      setTimeout(() => {
        if (window.innerWidth > 720) input.focus();
      }, 150);
    }

    function closeDrawer() {
      stopSpeaking();
      drawer.classList.add('hidden');
      backdrop.classList.add('hidden');
      fab.classList.remove('hidden');
      if (headerBtn) headerBtn.classList.remove('active-ask');
    }

    if (headerBtn) headerBtn.addEventListener('click', () => {
      if (drawer.classList.contains('hidden')) openDrawer(); else closeDrawer();
    });
    fab.addEventListener('click', openDrawer);
    closeBtn.addEventListener('click', closeDrawer);
    backdrop.addEventListener('click', closeDrawer);
    clearBtn.addEventListener('click', renderWelcome);

    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !drawer.classList.contains('hidden')) closeDrawer();
    });

    function navigateToPerson(pid) {
      if (typeof window.heritageJumpToPerson === 'function') {
        window.heritageJumpToPerson(pid);
        // On mobile/narrow viewports, close chat so the relative's full card & photos fill the screen
        if (window.innerWidth < 960) closeDrawer();
      } else {
        // Standalone map.html — open tree focused directly on that relative
        window.location.href = `index.html#person=${encodeURIComponent(pid)}`;
      }
    }

    function appendUserBubble(text) {
      const starters = msgBox.querySelector('.ask-starters');
      if (starters) starters.remove();
      const wrap = document.createElement('div');
      wrap.className = 'ask-msg ask-msg-user';
      wrap.innerHTML = `<div class="ask-bubble">${escapeHtml(text)}</div>`;
      msgBox.appendChild(wrap);
      msgBox.scrollTop = msgBox.scrollHeight;
    }

    function appendThinkingBubble() {
      const wrap = document.createElement('div');
      wrap.className = 'ask-msg ask-msg-bot ask-thinking';
      wrap.innerHTML = `<div class="ask-bubble"><span class="ask-dots"><span></span><span></span><span></span></span> Searching ${PEOPLE.length} relatives &amp; ${LOCATIONS.length} places…</div>`;
      msgBox.appendChild(wrap);
      msgBox.scrollTop = msgBox.scrollHeight;
      return wrap;
    }

    function appendBotBubble(rawAnswer, noteLabel) {
      const wrap = document.createElement('div');
      wrap.className = 'ask-msg ask-msg-bot';
      const hasSpeech = 'speechSynthesis' in window;
      wrap.innerHTML = `
        <div class="ask-bubble">${formatAnswerHtml(rawAnswer)}</div>
        <div class="ask-msg-tools">
          ${hasSpeech ? '<button type="button" class="ask-speak-btn">🔊 Read aloud</button>' : ''}
          ${noteLabel ? `<span class="ask-model-tag">${escapeHtml(noteLabel)}</span>` : ''}
        </div>
      `;
      wrap.querySelectorAll('.ask-rel-chip').forEach(chip => {
        chip.addEventListener('click', () => navigateToPerson(chip.dataset.jumpId));
      });
      const spBtn = wrap.querySelector('.ask-speak-btn');
      if (spBtn) spBtn.addEventListener('click', () => speakText(rawAnswer, spBtn));
      msgBox.appendChild(wrap);
      msgBox.scrollTop = msgBox.scrollHeight;
    }

    async function submitQuestion(qText) {
      const question = String(qText || '').trim();
      if (!question || busy) return;
      stopSpeaking();
      busy = true;
      sendBtn.disabled = true;
      input.value = '';
      input.style.height = 'auto';

      appendUserBubble(question);
      const thinking = appendThinkingBubble();

      const { contextText, topPeople } = retrieveContext(question, chatHistory);

      try {
        const resp = await fetch(API_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question,
            context: contextText,
            history: chatHistory.slice(-6)
          })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data.answer) {
          throw new Error(data.error || `HTTP ${resp.status}`);
        }
        thinking.remove();
        chatHistory.push({ role: 'user', text: question });
        chatHistory.push({ role: 'model', text: data.answer });
        appendBotBubble(data.answer, data.model === 'gemini-4-hydrogen' ? 'Gemini 4 Hydrogen' : 'Gemini Flash');
      } catch (err) {
        console.warn('Ask the Tree fallback:', err.message);
        thinking.remove();
        const fallback = buildLocalFallback(question, topPeople);
        appendBotBubble(fallback, 'Offline Quick Lookup');
      } finally {
        busy = false;
        sendBtn.disabled = false;
      }
    }

    form.addEventListener('submit', e => {
      e.preventDefault();
      submitQuestion(input.value);
    });

    // Auto-grow textarea & Enter-to-send on PC/Mac (Shift+Enter for newline)
    input.addEventListener('input', () => {
      input.style.height = 'auto';
      input.style.height = Math.min(110, input.scrollHeight) + 'px';
    });
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        submitQuestion(input.value);
      }
    });

    // Voice Input (Android Chrome, PC Chrome/Edge, Mac Safari/Chrome)
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRec) {
      micBtn.classList.remove('hidden');
      let rec = null;
      let listening = false;
      micBtn.addEventListener('click', () => {
        if (listening && rec) {
          rec.stop();
          return;
        }
        stopSpeaking();
        rec = new SpeechRec();
        rec.lang = 'en-GB';
        rec.interimResults = true;
        rec.maxAlternatives = 1;
        listening = true;
        micBtn.classList.add('listening');
        voiceStatus.classList.remove('hidden');
        let finalTranscript = '';

        rec.onresult = ev => {
          let interim = '';
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const tr = ev.results[i][0].transcript;
            if (ev.results[i].isFinal) finalTranscript += tr;
            else interim += tr;
          }
          input.value = (finalTranscript || interim).trim();
        };
        rec.onerror = () => {
          listening = false;
          micBtn.classList.remove('listening');
          voiceStatus.classList.add('hidden');
        };
        rec.onend = () => {
          listening = false;
          micBtn.classList.remove('listening');
          voiceStatus.classList.add('hidden');
          if (finalTranscript.trim()) submitQuestion(finalTranscript.trim());
        };
        try { rec.start(); } catch { rec.onerror(); }
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAskUI);
  } else {
    initAskUI();
  }
})();
