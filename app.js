/* ==========================================================================
   THE LINNELL & CALVERT GRAND PARCHMENT FAMILY TREE — INTERACTIVE ENGINE
   Traditional Centered Pedigree (Geoffrey & Tessa) + Single-Person Hover Card
   + Bottom Ancient Tabs + Standalone 175-Location World Map & Google Maps KML
   ========================================================================== */

(() => {
  const PEOPLE = window.HERITAGE_PEOPLE || window.FAMILY_PEOPLE || [];
  const LOCATIONS = window.HERITAGE_LOCATIONS || window.FAMILY_LOCATIONS || [];
  const peopleById = Object.fromEntries(PEOPLE.map(p => [p.id, p]));
  const locById = Object.fromEntries(LOCATIONS.map(l => [l.id, l]));

  // Exact kinship labels underneath every node (Linnell side -> Geoff, Calvert side -> Tessa)
  const RELATION_TO_CENTER = {
    // Paternal (Geoff's side)
    harry_wilfred_linnell: "Geoff's father",
    winifred_kay: "Geoff's mother",
    harry_donovan_linnell: "Geoff's brother",
    elsie_ruth_linnell: "Geoff's paternal aunt",
    neville_charles_linnell: "Geoff's paternal uncle",
    frank_kay_uncle_frank: "Geoff's maternal uncle",
    garth_kay: "Geoff's 1st cousins",
    marion_kay_perry: "Geoff's maternal aunt",
    frederick_kay_uncle_fred: "Geoff's 1st cousin · raised as uncle",
    mary_irene_kay: "Geoff's maternal aunt",
    maud_eleanor_kay: "Geoff's maternal aunt",
    robert_kay_uncle_bob: "Geoff's maternal uncle",
    beatrice_kay_cure: "Geoff's maternal aunt",
    harry_charles_linnell: "Geoff's paternal grandfather",
    sarah_ann_loughton: "Geoff's paternal grandmother",
    alfred_hilton_kay: "Geoff's maternal grandfather",
    eliza_ann_donnaven: "Geoff's maternal grandmother",
    harry_blythe_loughton: "Geoff's great-uncle",
    frederick_martha_loughton: "Geoff's great-uncles & aunt",
    robert_dawson_kay: "Geoff's great-uncle",
    albert_nicholas_donovan: "Geoff's great-uncle",
    henry_linnell: "Geoff's great-grandparents",
    james_adlard_loughton: "Geoff's great-grandfather",
    hilton_kay: "Geoff's great-grandfather",
    james_nicholas_donnaven: "Geoff's great-grandfather",
    edward_george_charles_linnell: "Geoff's 2× great-uncles & aunt",
    levi_watkins: "Geoff's 2× great-uncle",
    elisha_linnell_jr: "Geoff's 2× great-grandfather",
    charles_watkins: "Geoff's 2× great-grandfather",
    james_loughton_sr: "Geoff's 2× great-grandfather",
    john_hilton_kay: "Geoff's 2× great-grandfather",
    charles_linnell: "Geoff's 3× great-grandfather",
    ann_whitmell: "Geoff's 3× great-grandmother",
    joseph_john_edward_linnell: "Geoff's 3× great-uncles",
    hellidon_perkins_watkins_1700: "Geoff's 3×–5× great-grandparents",
    fenland_adlard_chapman_1700: "Geoff's 3×–4× great-grandparents",
    james_kay_heap: "Geoff's 3× great-grandfather",
    elisha_linnell_sr: "Geoff's 4× great-grandfather",
    edward_linnell_1803: "Geoff's 4× great-uncles & aunt",
    abraham_older_elisha_linnell: "Geoff's 5× great-kin & clan",
    amos_linnell_bugbrooke: "Geoff's 18th-c. collateral kin",
    christian_linnell_daventry: "Geoff's 18th-c. collateral kin",
    edward_whitmell_1653: "Geoff's 17th-c. Whitmell ancestor",

    // Maternal (Tessa's side)
    derrick_george_calvert: "Tessa's father",
    mary_macklam: "Tessa's mother",
    aubrey_cecil_calvert: "Tessa's paternal uncle",
    iris_clara_calvert: "Tessa's paternal aunt",
    adrian_bossey: "Tessa's 1st cousin once removed",
    jack_malcolm_calvert: "Tessa's paternal uncle",
    gordon_roland_calvert: "Tessa's paternal uncle",
    marjorie_joan_calvert: "Tessa's paternal aunt",
    joseph_macklam: "Tessa's maternal uncle",
    george_calvert: "Tessa's paternal grandfather",
    ideal_rose_bedford: "Tessa's paternal grandmother",
    james_macklam: "Tessa's maternal grandparents",
    gwendoline_schalleaux: "Tessa's grandfather's housekeeper",
    sweet_patience_bedford: "Tessa's great-aunt",
    violet_bedford: "Tessa's great-aunt",
    anthony_john_macklam: "Tessa's maternal great-uncle",
    edwin_ogilvie_macklam: "Tessa's maternal great-uncle",
    alfred_joseph_macklam: "Tessa's maternal great-uncle",
    edith_mary_eliza_macklam: "Tessa's maternal great-aunts",
    charles_norman_macklam: "Tessa's Durham Macklam cousin",
    gb_sowerby_3: "Tessa's great-grandfather",
    eliza_clara_easley: "Tessa's great-grandmother",
    walter_bedford: "Tessa's great-grandfather",
    stella_bedford: "Tessa's great-grandmother",
    anthony_macklam: "Tessa's maternal great-grandfather",
    sarah_livingston_ogilvie: "Tessa's maternal great-grandmother",
    david_aitken_ogilvie: "Tessa's maternal 2× great-grandparents",
    john_caselaw_newburn: "Tessa's maternal 3× great-grandparents",
    george_ogilvie_1808: "Tessa's maternal 3× great-grandparents",
    william_donaldson_1777: "Tessa's maternal 4× great-grandparents",
    john_bell_margaret_craig_1750: "Tessa's maternal 5× great-grandparents",
    jessie_sowerby_lacey: "Tessa's great-aunt & cousin",
    gb_sowerby_4: "Tessa's half-great-uncle",
    john_keith_sowerby_aif: "Tessa's 1st cousin once removed",
    roy_austin_sowerby: "Tessa's 1st cousin once removed",
    brett_sowerby_jr: "Tessa's 2nd cousin",
    grace_henrietta_easley: "Tessa's 2× great-aunt",
    john_frederick_calvert: "Tessa's 2× great-uncle (m.)",
    albert_frederick_calvert: "Tessa's 1st cousin 2× removed",
    cecil_f_h_calvert: "Tessa's 2nd cousin once removed",
    albert_cyril_calvert: "Tessa's 2nd cousin once removed",
    eudolphine_john_calvert: "Tessa's 1st cousin 2× removed",
    leonard_cecil_calvert: "Tessa's 1st cousin 2× removed",
    annie_easley_wallace: "Tessa's 2× great-aunt",
    john_alfred_wallace: "Tessa's 1st cousin 2× removed",
    herbert_albert_wallace: "Tessa's 2nd cousins once removed",
    gb_sowerby_2: "Tessa's 2× great-grandfather",
    john_calvert: "Tessa's Calvert circle patriarch",
    joseph_easley: "Tessa's 2× great-grandfather",
    thomas_aris: "Tessa's 2× great-grandfather",
    mary_macklam_sr: "Tessa's 2× great-grandmother",
    gb_sowerby_1: "Tessa's 3× great-grandfather",
    edward_calvert_artist: "St Winnow collateral artist",
    rowland_edward_calvert: "St Winnow collateral patriarch",
    thomas_easley_staines: "Tessa's 3× great-grandfather",
    james_sowerby: "Tessa's 4× great-grandfather",
    anne_brettingham_de_carle: "Tessa's 4× great-grandmother",
    john_sowerby_1718: "Tessa's 5× great-grandfather",
    de_carle_brettingham: "Tessa's 5×–6× great-kin (Holkham)"
  };

  // Canvas dimensions (Traditional Symmetrical Butterfly Pedigree)
  // Center = Geoffrey & Tessa at (2200, 1250)
  // Left wing = Paternal (Linnell/Loughton/Kay/Donnaven)
  // Right wing = Maternal (Calvert/Sowerby/Bossey/Macklam/Ogilvie)
  const STAGE_W = 4400;
  const STAGE_H = 2500;
  const CX = 2200;
  const CY = 1180;

  // Hand-crafted, zero-overlap traditional pedigree layout coordinates
  // Columns: Left (-1..-6) for Paternal, Right (+1..+6) for Maternal
  // Direct ancestral spine sits cleanly on primary horizontal rails;
  // collateral siblings/aunts/uncles/cousins sprout cleanly on nearby twigs.
  const LAYOUT = {
    // ================= PATERNAL WING (LEFT OF GEOFFREY) =================
    // Gen 1 (Parents + Siblings of Geoffrey & Kay Aunts/Uncles)
    harry_wilfred_linnell:        { x: CX - 340, y: CY - 155, direct: true },
    winifred_kay:                 { x: CX - 340, y: CY + 155, direct: true },
    harry_donovan_linnell:        { x: CX - 260, y: CY - 270, col: true },

    // Linnell siblings (Harry Wilfred's siblings)
    elsie_ruth_linnell:           { x: CX - 560, y: CY - 390, col: true },
    neville_charles_linnell:      { x: CX - 560, y: CY - 300, col: true },

    // Kay siblings (Winifred's remarkable Cheshire/Nuneaton circle)
    frank_kay_uncle_frank:        { x: CX - 520, y: CY + 310, col: true },
    garth_kay:                    { x: CX - 300, y: CY + 345, col: true },
    marion_kay_perry:             { x: CX - 520, y: CY + 410, col: true },
    frederick_kay_uncle_fred:     { x: CX - 300, y: CY + 445, col: true },
    mary_irene_kay:               { x: CX - 520, y: CY + 510, col: true },
    maud_eleanor_kay:             { x: CX - 520, y: CY + 605, col: true },
    robert_kay_uncle_bob:         { x: CX - 520, y: CY + 700, col: true },
    beatrice_kay_cure:            { x: CX - 520, y: CY + 795, col: true },

    // Gen 2 (Paternal Grandparents)
    harry_charles_linnell:        { x: CX - 780, y: CY - 560, direct: true },
    sarah_ann_loughton:           { x: CX - 780, y: CY - 150, direct: true },
    alfred_hilton_kay:            { x: CX - 780, y: CY + 230, direct: true },
    eliza_ann_donnaven:           { x: CX - 780, y: CY + 620, direct: true },

    // Collateral Gen 2
    harry_blythe_loughton:        { x: CX - 890, y: CY - 30,  col: true },
    frederick_martha_loughton:    { x: CX - 890, y: CY + 65,  col: true },
    robert_dawson_kay:            { x: CX - 960, y: CY + 355, col: true },
    albert_nicholas_donovan:      { x: CX - 890, y: CY + 755, col: true },

    // Gen 3 (Paternal Great-Grandparents)
    henry_linnell:                { x: CX - 1150, y: CY - 620, direct: true },
    james_adlard_loughton:        { x: CX - 1150, y: CY - 140, direct: true },
    hilton_kay:                   { x: CX - 1150, y: CY + 250, direct: true },
    james_nicholas_donnaven:      { x: CX - 1150, y: CY + 620, direct: true },

    // Collateral Gen 3
    edward_george_charles_linnell:{ x: CX - 1270, y: CY - 825, col: true },
    levi_watkins:                 { x: CX - 1270, y: CY - 455, col: true },

    // Gen 4 (Paternal 2x Great)
    elisha_linnell_jr:            { x: CX - 1490, y: CY - 745, direct: true },
    charles_watkins:              { x: CX - 1490, y: CY - 520, direct: true },
    james_loughton_sr:            { x: CX - 1490, y: CY - 140, direct: true },
    john_hilton_kay:              { x: CX - 1490, y: CY + 250, direct: true },

    // Gen 5 (Paternal 3x Great)
    charles_linnell:              { x: CX - 1770, y: CY - 865, direct: true },
    ann_whitmell:                 { x: CX - 1770, y: CY - 665, direct: true },
    joseph_john_edward_linnell:   { x: CX - 1650, y: CY - 970, col: true },
    hellidon_perkins_watkins_1700:{ x: CX - 1770, y: CY - 500, direct: true },
    fenland_adlard_chapman_1700:  { x: CX - 1770, y: CY - 140, direct: true },
    james_kay_heap:               { x: CX - 1770, y: CY + 250, direct: true },

    // Gen 6 (Paternal 4x-6x Great & Pre-1700)
    elisha_linnell_sr:            { x: CX - 2030, y: CY - 865, direct: true },
    edward_linnell_1803:          { x: CX - 2030, y: CY - 980, col: true },
    abraham_older_elisha_linnell: { x: CX - 2030, y: CY - 755, col: true },
    amos_linnell_bugbrooke:       { x: CX - 2030, y: CY - 655, col: true },
    christian_linnell_daventry:   { x: CX - 2030, y: CY - 555, col: true },
    edward_whitmell_1653:         { x: CX - 2030, y: CY - 430, direct: true },

    // ================= MATERNAL WING (RIGHT OF TESSA) =================
    // Gen 1 (Parents of Tessa + Siblings & Cousins)
    derrick_george_calvert:       { x: CX + 340, y: CY - 155, direct: true },
    mary_macklam:                 { x: CX + 340, y: CY + 155, direct: true },

    // Derrick's siblings (Children of George & Ideal Rose)
    aubrey_cecil_calvert:         { x: CX + 520, y: CY - 340, col: true },
    iris_clara_calvert:           { x: CX + 520, y: CY - 455, col: true },
    adrian_bossey:                { x: CX + 290, y: CY - 455, col: true },
    jack_malcolm_calvert:         { x: CX + 520, y: CY - 565, col: true },
    gordon_roland_calvert:        { x: CX + 520, y: CY - 665, col: true },
    marjorie_joan_calvert:        { x: CX + 520, y: CY - 765, col: true },

    // Mary's brother
    joseph_macklam:               { x: CX + 520, y: CY + 290, col: true },

    // Gen 2 (Maternal Grandparents)
    george_calvert:               { x: CX + 780, y: CY - 510, direct: true },
    ideal_rose_bedford:           { x: CX + 780, y: CY - 95,  direct: true },
    james_macklam:                { x: CX + 780, y: CY + 390, direct: true },

    // Collateral Gen 2 (Ludgershall, Camden Square sisters, Macklam WWI brothers)
    gwendoline_schalleaux:        { x: CX + 780, y: CY - 645, col: true },
    sweet_patience_bedford:       { x: CX + 900, y: CY + 45,  col: true },
    violet_bedford:               { x: CX + 900, y: CY + 145, col: true },

    anthony_john_macklam:         { x: CX + 900, y: CY + 530, col: true },
    edwin_ogilvie_macklam:        { x: CX + 900, y: CY + 625, col: true },
    alfred_joseph_macklam:        { x: CX + 900, y: CY + 720, col: true },
    edith_mary_eliza_macklam:     { x: CX + 900, y: CY + 815, col: true },
    charles_norman_macklam:       { x: CX + 900, y: CY + 910, col: true },

    // Gen 3 (Maternal Great-Grandparents & Sowerby/Calvert/Wallace Clusters)
    gb_sowerby_3:                 { x: CX + 1150, y: CY - 760, direct: true },
    eliza_clara_easley:           { x: CX + 1150, y: CY - 390, direct: true },
    walter_bedford:               { x: CX + 1150, y: CY - 155, direct: true },
    stella_bedford:               { x: CX + 1150, y: CY - 35,  direct: true },
    anthony_macklam:              { x: CX + 1150, y: CY + 420, direct: true },
    sarah_livingston_ogilvie:     { x: CX + 1150, y: CY + 600, direct: true },
    david_aitken_ogilvie:         { x: CX + 1440, y: CY + 600, direct: true },
    john_caselaw_newburn:         { x: CX + 1730, y: CY + 545, direct: true },
    george_ogilvie_1808:          { x: CX + 1730, y: CY + 715, direct: true },
    william_donaldson_1777:       { x: CX + 2015, y: CY + 670, direct: true },
    john_bell_margaret_craig_1750:{ x: CX + 2015, y: CY + 825, direct: true },

    // Sowerby III modern descendants (Jessie/Lacey + Australian/PNG branch!)
    jessie_sowerby_lacey:         { x: CX + 1060, y: CY - 915, col: true },
    gb_sowerby_4:                 { x: CX + 1290, y: CY - 965, col: true },
    john_keith_sowerby_aif:       { x: CX + 1060, y: CY - 1020, col: true },
    roy_austin_sowerby:           { x: CX + 1520, y: CY - 1025, col: true },
    brett_sowerby_jr:             { x: CX + 1520, y: CY - 920,  col: true },

    // Easley sisters -> Albert Calvert / Cecil / Cyril / Dolphe / Leonard / Stamp King Wallace!
    grace_henrietta_easley:       { x: CX + 1370, y: CY - 555, col: true },
    john_frederick_calvert:       { x: CX + 1570, y: CY - 555, col: true },
    albert_frederick_calvert:     { x: CX + 1370, y: CY - 430, col: true },
    cecil_f_h_calvert:            { x: CX + 1150, y: CY - 525, col: true },
    albert_cyril_calvert:         { x: CX + 1150, y: CY - 620, col: true },
    eudolphine_john_calvert:      { x: CX + 1370, y: CY - 325, col: true },
    leonard_cecil_calvert:        { x: CX + 1370, y: CY - 225, col: true },

    annie_easley_wallace:         { x: CX + 1370, y: CY - 110, col: true },
    john_alfred_wallace:          { x: CX + 1370, y: CY - 5,   col: true },
    herbert_albert_wallace:       { x: CX + 1370, y: CY + 100, col: true },

    // Gen 4 (Maternal 2x Great)
    gb_sowerby_2:                 { x: CX + 1510, y: CY - 760, direct: true },
    john_calvert:                 { x: CX + 1785, y: CY - 555, col: true },
    joseph_easley:                { x: CX + 1630, y: CY - 335, direct: true },
    thomas_aris:                  { x: CX + 1510, y: CY + 230, direct: true },
    mary_macklam_sr:              { x: CX + 1510, y: CY + 420, direct: true },

    // Gen 5 (Maternal 3x Great)
    gb_sowerby_1:                 { x: CX + 1785, y: CY - 760, direct: true },
    edward_calvert_artist:        { x: CX + 1995, y: CY - 460, col: true },
    rowland_edward_calvert:       { x: CX + 1995, y: CY - 565, col: true },
    thomas_easley_staines:        { x: CX + 1860, y: CY - 335, direct: true },

    // Gen 6 (Maternal 4x-6x Great & Pre-1700)
    james_sowerby:                { x: CX + 2030, y: CY - 890, direct: true },
    anne_brettingham_de_carle:    { x: CX + 2030, y: CY - 705, direct: true },
    john_sowerby_1718:            { x: CX + 2030, y: CY - 995, direct: true },
    de_carle_brettingham:         { x: CX + 2030, y: CY - 600, direct: true }
  };

  // Explicit clean pedigree edges [fromId, toId, style]
  // style: 'direct-p' (emerald solid), 'direct-m' (burgundy solid), 'couple' (gold), 'col' (dashed twig)
  const EDGES = [
    // Center -> Parents
    ['CENTER_GEOFF', 'harry_wilfred_linnell', 'direct-p'],
    ['CENTER_GEOFF', 'winifred_kay', 'direct-p'],
    ['CENTER_TESSA', 'derrick_george_calvert', 'direct-m'],
    ['CENTER_TESSA', 'mary_macklam', 'direct-m'],

    // Paternal spine
    ['harry_wilfred_linnell', 'harry_charles_linnell', 'direct-p'],
    ['harry_wilfred_linnell', 'sarah_ann_loughton', 'direct-p'],
    ['harry_wilfred_linnell', 'harry_donovan_linnell', 'col'],
    ['harry_charles_linnell', 'elsie_ruth_linnell', 'col'],
    ['harry_charles_linnell', 'neville_charles_linnell', 'col'],
    ['harry_charles_linnell', 'henry_linnell', 'direct-p'],
    ['henry_linnell', 'elisha_linnell_jr', 'direct-p'],
    ['henry_linnell', 'charles_watkins', 'direct-p'],
    ['elisha_linnell_jr', 'edward_george_charles_linnell', 'col'],
    ['charles_watkins', 'levi_watkins', 'col'],
    ['charles_watkins', 'hellidon_perkins_watkins_1700', 'direct-p'],
    ['elisha_linnell_jr', 'charles_linnell', 'direct-p'],
    ['elisha_linnell_jr', 'ann_whitmell', 'direct-p'],
    ['charles_linnell', 'joseph_john_edward_linnell', 'col'],
    ['charles_linnell', 'elisha_linnell_sr', 'direct-p'],
    ['elisha_linnell_sr', 'edward_linnell_1803', 'col'],
    ['elisha_linnell_sr', 'abraham_older_elisha_linnell', 'col'],
    ['abraham_older_elisha_linnell', 'amos_linnell_bugbrooke', 'col'],
    ['elisha_linnell_sr', 'christian_linnell_daventry', 'col'],
    ['ann_whitmell', 'edward_whitmell_1653', 'direct-p'],

    // Loughton spine
    ['sarah_ann_loughton', 'james_adlard_loughton', 'direct-p'],
    ['james_adlard_loughton', 'harry_blythe_loughton', 'col'],
    ['james_adlard_loughton', 'frederick_martha_loughton', 'col'],
    ['james_adlard_loughton', 'james_loughton_sr', 'direct-p'],
    ['james_loughton_sr', 'fenland_adlard_chapman_1700', 'direct-p'],

    // Kay & Donnaven spine
    ['winifred_kay', 'alfred_hilton_kay', 'direct-p'],
    ['winifred_kay', 'eliza_ann_donnaven', 'direct-p'],
    ['alfred_hilton_kay', 'frank_kay_uncle_frank', 'col'],
    ['frank_kay_uncle_frank', 'garth_kay', 'col'],
    ['alfred_hilton_kay', 'marion_kay_perry', 'col'],
    ['marion_kay_perry', 'frederick_kay_uncle_fred', 'col'],
    ['alfred_hilton_kay', 'mary_irene_kay', 'col'],
    ['alfred_hilton_kay', 'maud_eleanor_kay', 'col'],
    ['alfred_hilton_kay', 'robert_kay_uncle_bob', 'col'],
    ['alfred_hilton_kay', 'beatrice_kay_cure', 'col'],
    ['alfred_hilton_kay', 'hilton_kay', 'direct-p'],
    ['hilton_kay', 'robert_dawson_kay', 'col'],
    ['hilton_kay', 'john_hilton_kay', 'direct-p'],
    ['john_hilton_kay', 'james_kay_heap', 'direct-p'],
    ['eliza_ann_donnaven', 'james_nicholas_donnaven', 'direct-p'],
    ['james_nicholas_donnaven', 'albert_nicholas_donovan', 'col'],

    // Maternal Calvert / Sowerby / Easley / Bedford / Bossey spine
    ['derrick_george_calvert', 'george_calvert', 'direct-m'],
    ['derrick_george_calvert', 'ideal_rose_bedford', 'direct-m'],
    ['george_calvert', 'aubrey_cecil_calvert', 'col'],
    ['george_calvert', 'iris_clara_calvert', 'col'],
    ['iris_clara_calvert', 'adrian_bossey', 'col'],
    ['george_calvert', 'jack_malcolm_calvert', 'col'],
    ['george_calvert', 'gordon_roland_calvert', 'col'],
    ['george_calvert', 'marjorie_joan_calvert', 'col'],
    ['george_calvert', 'gwendoline_schalleaux', 'col'],
    ['george_calvert', 'gb_sowerby_3', 'direct-m'],
    ['george_calvert', 'eliza_clara_easley', 'direct-m'],
    ['gb_sowerby_3', 'jessie_sowerby_lacey', 'col'],
    ['gb_sowerby_3', 'gb_sowerby_4', 'col'],
    ['gb_sowerby_4', 'john_keith_sowerby_aif', 'col'],
    ['gb_sowerby_4', 'roy_austin_sowerby', 'col'],
    ['gb_sowerby_4', 'brett_sowerby_jr', 'col'],
    ['gb_sowerby_3', 'gb_sowerby_2', 'direct-m'],
    ['gb_sowerby_2', 'gb_sowerby_1', 'direct-m'],
    ['gb_sowerby_1', 'james_sowerby', 'direct-m'],
    ['gb_sowerby_1', 'anne_brettingham_de_carle', 'direct-m'],
    ['james_sowerby', 'john_sowerby_1718', 'direct-m'],
    ['anne_brettingham_de_carle', 'de_carle_brettingham', 'direct-m'],

    // Easley / St Winnow Calvert / Wallace web
    ['eliza_clara_easley', 'joseph_easley', 'direct-m'],
    ['joseph_easley', 'thomas_easley_staines', 'direct-m'],
    ['joseph_easley', 'grace_henrietta_easley', 'col'],
    ['joseph_easley', 'annie_easley_wallace', 'col'],
    ['grace_henrietta_easley', 'john_frederick_calvert', 'couple'],
    ['john_frederick_calvert', 'john_calvert', 'col'],
    ['john_calvert', 'rowland_edward_calvert', 'col'],
    ['rowland_edward_calvert', 'edward_calvert_artist', 'col'],
    ['grace_henrietta_easley', 'albert_frederick_calvert', 'col'],
    ['albert_frederick_calvert', 'cecil_f_h_calvert', 'col'],
    ['albert_frederick_calvert', 'albert_cyril_calvert', 'col'],
    ['grace_henrietta_easley', 'eudolphine_john_calvert', 'col'],
    ['grace_henrietta_easley', 'leonard_cecil_calvert', 'col'],
    ['annie_easley_wallace', 'john_alfred_wallace', 'col'],
    ['john_alfred_wallace', 'herbert_albert_wallace', 'col'],

    // Bedford / Aris spine
    ['ideal_rose_bedford', 'walter_bedford', 'direct-m'],
    ['ideal_rose_bedford', 'stella_bedford', 'direct-m'],
    ['stella_bedford', 'sweet_patience_bedford', 'col'],
    ['stella_bedford', 'violet_bedford', 'col'],
    ['stella_bedford', 'thomas_aris', 'direct-m'],

    // Macklam / Ogilvie spine
    ['mary_macklam', 'james_macklam', 'direct-m'],
    ['james_macklam', 'joseph_macklam', 'col'],
    ['james_macklam', 'anthony_macklam', 'direct-m'],
    ['james_macklam', 'sarah_livingston_ogilvie', 'direct-m'],
    ['anthony_macklam', 'anthony_john_macklam', 'col'],
    ['anthony_macklam', 'edwin_ogilvie_macklam', 'col'],
    ['anthony_macklam', 'alfred_joseph_macklam', 'col'],
    ['anthony_macklam', 'edith_mary_eliza_macklam', 'col'],
    ['anthony_macklam', 'charles_norman_macklam', 'col'],
    ['anthony_macklam', 'mary_macklam_sr', 'direct-m'],
    ['sarah_livingston_ogilvie', 'david_aitken_ogilvie', 'direct-m'],
    ['david_aitken_ogilvie', 'john_caselaw_newburn', 'direct-m'],
    ['david_aitken_ogilvie', 'george_ogilvie_1808', 'direct-m'],
    ['george_ogilvie_1808', 'william_donaldson_1777', 'direct-m'],
    ['william_donaldson_1777', 'john_bell_margaret_craig_1750', 'direct-m']
  ];

  // State
  let scale = 0.78;
  let tx = 0, ty = 0;
  let isDragging = false, dragStartX = 0, dragStartY = 0, startTx = 0, startTy = 0;
  let activePersonId = null;
  let isPinned = false;
  let hoverTimeout = null;
  let personMiniMap = null;
  let ancientMiniMap = null;
  let worldMap = null;
  let worldTileLayer = null;
  let worldMarkersLayer = null;
  let activeAncientId = null;

  const viewport = document.getElementById('parchment-viewport');
  const stage = document.getElementById('tree-stage');
  const svgLines = document.getElementById('tree-lines');
  const nodesWrap = document.getElementById('tree-nodes');
  const drawer = document.getElementById('person-drawer');
  const ancientDrawer = document.getElementById('ancient-drawer');

  // Helper: clean monogram initials
  function initialsOf(name) {
    const cleaned = name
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

  // Convert [[id|label]] inline relative links into clickable spans
  function formatRichText(text) {
    return escapeHtml(text).replace(/\[\[([a-z0-9_]+)\|([^\]]+)\]\]/gi, (_, pid, label) => {
      return `<span class="rel-link" data-jump="${pid}">${label}</span>`;
    });
  }

  // Google Maps direct search link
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
      { x: CX - 340, label: 'Parents' },
      { x: CX - 780, label: 'Grandparents' },
      { x: CX - 1150, label: 'Great-Grandparents' },
      { x: CX - 1490, label: '2× Great' },
      { x: CX - 1770, label: '3× Great' },
      { x: CX - 2030, label: '4×–6× Great · Pre-1700' },
      { x: CX + 340, label: 'Parents' },
      { x: CX + 780, label: 'Grandparents' },
      { x: CX + 1150, label: 'Great-Grandparents' },
      { x: CX + 1510, label: '2× Great' },
      { x: CX + 1785, label: '3× Great' },
      { x: CX + 2030, label: '4×–6× Great · Pre-1700' }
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
      let stroke = '#a57a2e', width = 1.6, dash = '';
      if (style === 'direct-p') { stroke = '#1e4d3b'; width = 2.1; }
      else if (style === 'direct-m') { stroke = '#7e2629'; width = 2.1; }
      else if (style === 'couple') { stroke = '#a57a2e'; width = 2.0; dash = '4 3'; }
      else { stroke = '#9b7b4c'; width = 1.25; dash = '3 4'; }
      svgFrag.push(`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" ${dash ? `stroke-dasharray="${dash}"` : ''} opacity="0.72" />`);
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
      sp.addEventListener('mouseenter', () => onNodeHover(pid));
      sp.addEventListener('mouseleave', () => onNodeLeave());
      sp.addEventListener('click', (e) => { e.stopPropagation(); openPerson(pid, true); });
    });

    // 3. Render every placed ancestor & collateral node
    Object.entries(LAYOUT).forEach(([id, pos]) => {
      const p = peopleById[id];
      if (!p) return;
      const el = document.createElement('div');
      el.className = `tree-node branch-${p.branch} ${pos.col ? 'is-collateral' : ''}`;
      el.dataset.pid = id;
      el.style.left = `${pos.x}px`;
      el.style.top = `${pos.y}px`;

      const photos = p.photos || [];
      const locs = p.locations || [];
      const firstImg = photos.find(ph => !ph.src.includes('/clippings/')) || photos[0];
      const avatarHtml = firstImg
        ? `<img src="${escapeHtml(firstImg.src)}" alt="${escapeHtml(p.name)}" loading="lazy" />`
        : initialsOf(p.name);

      // Clean short display name (keep readable inside card) + kinship bracket underneath!
      const shortName = p.name.replace(/\s*\([^)]*\)\s*$/, '');
      const relLabel = RELATION_TO_CENTER[id] ? `(${RELATION_TO_CENTER[id]})` : '';

      el.innerHTML = `
        <div class="node-avatar">${avatarHtml}</div>
        <div class="node-text">
          <div class="node-name">${escapeHtml(shortName)}</div>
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

      el.addEventListener('mouseenter', () => onNodeHover(id));
      el.addEventListener('mouseleave', () => onNodeLeave());
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        openPerson(id, true);
      });

      nodesWrap.appendChild(el);
    });

    // 4. Build Bottom Ancient & Medieval Tabs
    const ancientList = [
      { id: 'ancient_linnell', label: 'Ancient Linnell (de Lunel, 1181–1654)' },
      { id: 'ancient_calvert', label: 'Ancient Calvert (Calveherd, 1269–1813)' },
      { id: 'ancient_sowerby_ogilvie_macklam', label: 'Sowerby · Brettingham · Ogilvie · Macklam' },
      { id: 'ancient_paternal_allied', label: 'Ó Donnabháin · Kay · Loughton · Whitmell' },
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

  // ================= PAN, PINCH-ZOOM & MOBILE/LAPTOP NAVIGATION =================
  const dragHintEl = document.getElementById('drag-hint');
  const zoomPctEl = document.getElementById('zoom-pct');
  const navPadEl = document.getElementById('nav-pad');
  let hasDragged = false;
  let suppressClickUntil = 0;
  let lastTouchTime = 0;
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
    return Math.max(0.08, Math.min(0.18, getFitScale() * 0.85));
  }

  function getDefaultScale() {
    const r = viewport.getBoundingClientRect();
    if (r.width < 720) {
      return Math.max(0.36, Math.min(0.56, r.width / 1050));
    }
    return 0.72;
  }

  function clampScale(s) {
    return Math.max(getMinScale(), Math.min(1.85, s));
  }

  function applyTransform() {
    stage.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
    if (zoomPctEl) zoomPctEl.textContent = `${Math.round(scale * 100)}%`;
  }

  function stopAnim() {
    if (animFrame) {
      cancelAnimationFrame(animFrame);
      animFrame = null;
    }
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
      velX *= 0.91;
      velY *= 0.91;
      tx += velX * 16;
      ty += velY * 16;
      applyTransform();
      if (Math.hypot(velX, velY) > 0.12) {
        animFrame = requestAnimationFrame(glide);
      } else {
        animFrame = null;
      }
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
      scale = s;
      tx = targetTx;
      ty = targetTy;
      applyTransform();
    }
  }

  function centerDefault(smooth = false) {
    centerOn(CX, CY - 15, getDefaultScale(), smooth);
  }

  function fitAll(smooth = true) {
    centerOn(CX, CY - 30, getFitScale(), smooth);
  }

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

  // --- Mouse Drag ANYWHERE (even starting on top of a person card!) ---
  viewport.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('.nav-pad')) return;
    stopAnim();
    isDragging = true;
    hasDragged = false;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    startTx = tx;
    startTy = ty;
    velX = 0; velY = 0;
    lastMoveX = e.clientX; lastMoveY = e.clientY; lastMoveTime = performance.now();
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    if (!hasDragged && Math.hypot(dx, dy) >= 6) {
      hasDragged = true;
      viewport.classList.add('dragging');
      fadeHintOnce();
      clearTimeout(hoverTimeout);
    }
    if (hasDragged) {
      const now = performance.now();
      const dt = Math.max(8, now - lastMoveTime);
      velX = (e.clientX - lastMoveX) / dt;
      velY = (e.clientY - lastMoveY) / dt;
      lastMoveX = e.clientX; lastMoveY = e.clientY; lastMoveTime = now;
      tx = startTx + dx;
      ty = startTy + dy;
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

  // --- Native Touch: 1-Finger Pan ANYWHERE + 2-Finger Pinch-to-Zoom ---
  let touchMode = 'none'; // 'pan' | 'pinch'
  let pinchStartDist = 0, pinchStartScale = 1;
  let pinchWorldX = 0, pinchWorldY = 0;

  viewport.addEventListener('touchstart', (e) => {
    if (e.target.closest('.nav-pad')) return;
    lastTouchTime = performance.now();
    stopAnim();
    if (e.touches.length === 1) {
      touchMode = 'pan';
      hasDragged = false;
      const t = e.touches[0];
      dragStartX = t.clientX;
      dragStartY = t.clientY;
      startTx = tx;
      startTy = ty;
      velX = 0; velY = 0;
      lastMoveX = t.clientX; lastMoveY = t.clientY; lastMoveTime = performance.now();
    } else if (e.touches.length === 2) {
      e.preventDefault();
      touchMode = 'pinch';
      hasDragged = true;
      fadeHintOnce();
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
    if (e.target.closest('.nav-pad')) return;
    lastTouchTime = performance.now();
    if (touchMode === 'pan' && e.touches.length === 1) {
      const t = e.touches[0];
      const dx = t.clientX - dragStartX;
      const dy = t.clientY - dragStartY;
      if (!hasDragged && Math.hypot(dx, dy) >= 7) {
        hasDragged = true;
        fadeHintOnce();
      }
      if (hasDragged) {
        e.preventDefault();
        const now = performance.now();
        const dt = Math.max(8, now - lastMoveTime);
        velX = (t.clientX - lastMoveX) / dt;
        velY = (t.clientY - lastMoveY) / dt;
        lastMoveX = t.clientX; lastMoveY = t.clientY; lastMoveTime = now;
        tx = startTx + dx;
        ty = startTy + dy;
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
    lastTouchTime = performance.now();
    if (e.touches.length === 1 && touchMode === 'pinch') {
      // Seamless handoff from 2-finger pinch back to 1-finger pan
      touchMode = 'pan';
      const t = e.touches[0];
      dragStartX = t.clientX;
      dragStartY = t.clientY;
      startTx = tx;
      startTy = ty;
      hasDragged = true;
      return;
    }
    if (e.touches.length === 0) {
      if (hasDragged) {
        suppressClickUntil = performance.now() + 300;
        if (touchMode === 'pan') startInertia();
      }
      hasDragged = false;
      touchMode = 'none';
    }
  });

  // --- Mouse Wheel & Laptop Trackpad (Pinch-Zoom + Two-Finger Horizontal Swipe + Wheel Zoom) ---
  viewport.addEventListener('wheel', (e) => {
    e.preventDefault();
    fadeHintOnce();
    const r = viewport.getBoundingClientRect();
    const mx = e.clientX - r.left;
    const my = e.clientY - r.top;

    if (e.ctrlKey) {
      // Laptop trackpad pinch-to-zoom!
      const factor = Math.exp(-e.deltaY * 0.01);
      zoomAroundPoint(mx, my, factor);
      return;
    }

    // Two-finger horizontal trackpad pan (e.g. swiping left/right across Linnell & Calvert branches!)
    if (Math.abs(e.deltaX) > 1.5 || e.shiftKey) {
      stopAnim();
      const panDx = e.shiftKey && e.deltaX === 0 ? e.deltaY : e.deltaX;
      const panDy = e.shiftKey && e.deltaX === 0 ? 0 : e.deltaY;
      tx -= panDx;
      ty -= panDy;
      applyTransform();
      return;
    }

    // Mouse wheel or vertical scroll -> smooth zoom anchored on cursor (all the way out to full tree!)
    const factor = Math.exp(-e.deltaY * 0.0022);
    zoomAroundPoint(mx, my, factor);
  }, { passive: false });

  // --- Top Bar & Floating Navigator Pad Controls ---
  function zoomStep(mult) {
    const r = viewport.getBoundingClientRect();
    const wx = (r.width / 2 - tx) / scale;
    const wy = (r.height / 2 - ty) / scale;
    centerOn(wx, wy, scale * mult, true);
  }

  document.getElementById('btn-zoom-in').addEventListener('click', () => zoomStep(1.28));
  document.getElementById('btn-zoom-out').addEventListener('click', () => zoomStep(1 / 1.28));
  document.getElementById('btn-zoom-center').addEventListener('click', () => centerDefault(true));
  document.getElementById('btn-zoom-fit').addEventListener('click', () => fitAll(true));

  if (navPadEl) {
    document.getElementById('nav-btn-in').addEventListener('click', () => zoomStep(1.28));
    document.getElementById('nav-btn-out').addEventListener('click', () => zoomStep(1 / 1.28));
    document.getElementById('nav-btn-center').addEventListener('click', () => centerDefault(true));
    document.getElementById('nav-btn-full').addEventListener('click', () => fitAll(true));
    navPadEl.querySelectorAll('[data-pan]').forEach(btn => {
      btn.addEventListener('click', () => {
        fadeHintOnce();
        const [dx, dy] = btn.dataset.pan.split(',').map(Number);
        animateTo(tx + dx, ty + dy, scale, 220);
      });
    });
  }

  // Keyboard Arrow / WASD Pan + Zoom Shortcuts (when not typing in search)
  window.addEventListener('keydown', (e) => {
    if (document.activeElement && ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    if (treeView.classList.contains('hidden')) return;
    if (e.key === 'ArrowLeft' || e.key === 'a') { e.preventDefault(); animateTo(tx + 320, ty, scale, 180); }
    else if (e.key === 'ArrowRight' || e.key === 'd') { e.preventDefault(); animateTo(tx - 320, ty, scale, 180); }
    else if (e.key === 'ArrowUp' || e.key === 'w') { e.preventDefault(); animateTo(tx, ty + 240, scale, 180); }
    else if (e.key === 'ArrowDown' || e.key === 's') { e.preventDefault(); animateTo(tx, ty - 240, scale, 180); }
    else if (e.key === '+' || e.key === '=') { zoomStep(1.25); }
    else if (e.key === '-' || e.key === '_') { zoomStep(1 / 1.25); }
    else if (e.key === '0') { centerDefault(true); }
    else if (e.key === 'f' || e.key === 'F') { fitAll(true); }
  });

  // Suppress accidental clicks right after dragging across a card!
  viewport.addEventListener('click', (e) => {
    if (performance.now() < suppressClickUntil) {
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    if (!e.target.closest('.tree-node, .center-spouse, .nav-pad')) {
      closeDrawer();
      closeAncient();
    }
  }, true);

  // ================= CLICK-TO-OPEN / SWITCH SINGLE-PERSON DOSSIER =================
  // Clean click/tap interaction (no intrusive hover popups while dragging across parchment!)
  function onNodeHover() {}
  function onNodeLeave() {}

  drawer.addEventListener('mouseenter', () => clearTimeout(hoverTimeout));
  drawer.addEventListener('mouseleave', () => {
    if (!isPinned) {
      hoverTimeout = setTimeout(() => { if (!isPinned) closeDrawer(); }, 280);
    }
  });

  function renderMiniMap(containerId, existingMap, locIds, branchColor) {
    const locs = (locIds || []).map(id => locById[id]).filter(Boolean);
    if (existingMap) {
      existingMap.remove();
    }
    const map = L.map(containerId, { zoomControl: true, attributionControl: false });
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/NatGeo_World_Map/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 16
    }).addTo(map);

    const coords = [];
    locs.forEach((loc, i) => {
      coords.push([loc.lat, loc.lon]);
      const icon = L.divIcon({
        className: '',
        html: `<div class="custom-pin" style="background:${branchColor}">${i + 1}</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });
      L.marker([loc.lat, loc.lon], { icon })
        .bindPopup(`<strong>${escapeHtml(loc.name)}</strong><br/><a href="${gmapsUrl(loc)}" target="_blank" rel="noopener">Open in Google Maps ↗</a>`)
        .addTo(map);
    });

    if (coords.length > 1) {
      L.polyline(coords, { color: branchColor, weight: 2, dashArray: '5 5', opacity: 0.75 }).addTo(map);
      map.fitBounds(coords, { padding: [26, 26], maxZoom: 11 });
    } else if (coords.length === 1) {
      map.setView(coords[0], 11);
    } else {
      map.setView([53.0, -1.5], 5);
    }
    setTimeout(() => map.invalidateSize(), 120);
    return map;
  }

  function openPerson(pid, pin) {
    const p = peopleById[pid];
    if (!p) return;
    if (p.branch === 'ancient') {
      toggleAncientTab(pid, true);
      return;
    }
    closeAncient();
    activePersonId = pid;
    if (pin) isPinned = true;

    document.querySelectorAll('.tree-node.active').forEach(n => n.classList.remove('active'));
    const nodeEl = document.querySelector(`.tree-node[data-pid="${pid}"]`);
    if (nodeEl) nodeEl.classList.add('active');

    // Header tag
    const tag = document.getElementById('drawer-branch-tag');
    tag.className = `branch-tag tag-${p.branch}`;
    tag.textContent = p.branch === 'paternal' ? 'Paternal · Linnell Lineage'
      : p.branch === 'maternal' ? 'Maternal · Calvert Lineage'
      : 'Central Union';
    document.getElementById('drawer-pin-badge').classList.toggle('hidden', !isPinned);

    document.getElementById('drawer-name').textContent = p.name;
    const relStr = RELATION_TO_CENTER[pid] ? `(${RELATION_TO_CENTER[pid]}) · ` : '';
    document.getElementById('drawer-dates').textContent = `${relStr}${p.dates || ''}`;
    document.getElementById('drawer-tagline').textContent = p.tagline || '';

    // Gallery (exclude living family photos strictly just in case)
    const gal = document.getElementById('drawer-gallery');
    const photos = (p.photos || []);
    if (photos.length && !['geoffrey_frank_linnell', 'tessa_mary_calvert', 'philip_and_kristian'].includes(pid)) {
      gal.classList.remove('hidden');
      gal.innerHTML = photos.map(ph => {
        const isClip = ph.src.includes('/clippings/');
        return `
          <figure class="media-card ${isClip ? 'is-clipping' : ''}" data-src="${escapeHtml(ph.src)}" data-cap="${escapeHtml(ph.caption || '')}">
            <img src="${escapeHtml(ph.src)}" alt="${escapeHtml(ph.caption || p.name)}" />
            <figcaption>${escapeHtml(ph.caption || '')}</figcaption>
          </figure>
        `;
      }).join('');
      gal.querySelectorAll('.media-card').forEach(card => {
        card.addEventListener('click', () => openLightbox(card.dataset.src, card.dataset.cap));
      });
    } else {
      gal.classList.add('hidden');
      gal.innerHTML = '';
    }

    // Biography
    const bioEl = document.getElementById('drawer-bio');
    bioEl.innerHTML = (p.bio || []).map(para => `<p>${formatRichText(para)}</p>`).join('');
    bioEl.querySelectorAll('.rel-link').forEach(a => {
      a.addEventListener('click', () => jumpToPerson(a.dataset.jump));
    });

    // Primary Sources
    const srcWrap = document.getElementById('drawer-sources-wrap');
    const srcEl = document.getElementById('drawer-sources');
    const sources = p.sources || [];
    if (sources.length) {
      srcWrap.classList.remove('hidden');
      srcEl.innerHTML = sources.map(s => `<a class="source-pill" href="${escapeHtml(s.url)}" target="_blank" rel="noopener">${escapeHtml(s.label)} ↗</a>`).join('');
    } else {
      srcWrap.classList.add('hidden');
    }

    // ONLY This One Person's Locations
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
          <a class="gmap-link" href="${gmapsUrl(loc)}" target="_blank" rel="noopener">Google Maps ↗</a>
        </li>
      `).join('');
      personMiniMap = renderMiniMap('person-mini-map', personMiniMap, p.locations, branchColor);
    } else {
      mapWrap.classList.add('hidden');
    }
  }

  function closeDrawer() {
    isPinned = false;
    activePersonId = null;
    drawer.classList.add('hidden');
    document.querySelectorAll('.tree-node.active').forEach(n => n.classList.remove('active'));
  }

  document.getElementById('btn-close-drawer').addEventListener('click', closeDrawer);

  function jumpToPerson(pid) {
    const p = peopleById[pid];
    if (!p) return;
    if (p.branch === 'ancient') {
      toggleAncientTab(pid, true);
      return;
    }
    const pos = LAYOUT[pid] || { x: CX, y: CY };
    centerOn(pos.x, pos.y, Math.max(0.85, scale));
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

    document.querySelectorAll('.ancient-tab').forEach(b => {
      b.classList.toggle('active', b.dataset.aid === aid);
    });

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
        <a class="gmap-link" href="${gmapsUrl(loc)}" target="_blank" rel="noopener">Google Maps ↗</a>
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
    const hits = PEOPLE.filter(p => (p.name + ' ' + (p.tagline || '') + ' ' + (p.dates || '')).toLowerCase().includes(q)).slice(0, 12);
    if (!hits.length) {
      searchDropdown.innerHTML = `<div class="search-item"><span>No match found</span></div>`;
    } else {
      searchDropdown.innerHTML = hits.map(p => `
        <div class="search-item" data-pid="${p.id}">
          <strong>${escapeHtml(p.name)}</strong>
          <span>${escapeHtml(p.dates || p.branch)}</span>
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

  // ================= VIEW 2: STANDALONE WORLD MAP (175 LOCATIONS + KML) =================
  const TILE_LAYERS = {
    natgeo: 'https://server.arcgisonline.com/ArcGIS/rest/services/NatGeo_World_Map/MapServer/tile/{z}/{y}/{x}',
    osm: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    sat: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
  };

  function initWorldMap() {
    if (worldMap) {
      setTimeout(() => worldMap.invalidateSize(), 100);
      return;
    }
    worldMap = L.map('full-world-map').setView([49.5, 4.0], 4);
    worldTileLayer = L.tileLayer(TILE_LAYERS.natgeo, { maxZoom: 17 }).addTo(worldMap);
    worldMarkersLayer = L.layerGroup().addTo(worldMap);

    // Populate regions
    const regions = [...new Set(LOCATIONS.map(l => l.region))].sort();
    const sel = document.getElementById('map-region-filter');
    regions.forEach(reg => {
      const opt = document.createElement('option');
      opt.value = reg;
      opt.textContent = reg;
      sel.appendChild(opt);
    });

    sel.addEventListener('change', renderWorldPins);
    document.getElementById('map-search').addEventListener('input', renderWorldPins);

    ['natgeo', 'osm', 'sat'].forEach(key => {
      document.getElementById(`layer-${key}`).addEventListener('click', (e) => {
        document.querySelectorAll('.map-layer-group .pill-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        worldMap.removeLayer(worldTileLayer);
        worldTileLayer = L.tileLayer(TILE_LAYERS[key], { maxZoom: 17 }).addTo(worldMap);
      });
    });

    document.getElementById('btn-export-kml').addEventListener('click', exportKml);
    renderWorldPins();
  }

  function renderWorldPins() {
    const q = document.getElementById('map-search').value.trim().toLowerCase();
    const reg = document.getElementById('map-region-filter').value;
    const filtered = LOCATIONS.filter(l => {
      if (reg !== 'all' && l.region !== reg) return false;
      if (!q) return true;
      return (l.name + ' ' + l.region + ' ' + (l.summary || '') + ' ' + (l.people || []).join(' ')).toLowerCase().includes(q);
    });

    document.getElementById('map-showing-badge').textContent = `Showing ${filtered.length} of ${LOCATIONS.length} pins`;
    worldMarkersLayer.clearLayers();
    const bounds = [];
    const dirList = document.getElementById('map-dir-list');
    dirList.innerHTML = '';

    filtered.forEach(loc => {
      bounds.push([loc.lat, loc.lon]);
      const isMat = /calvert|sowerby|macklam|ogilvie|wallace|bedford|bossey|brettingham|athens|phaleron|gazala|cassino|ushaw|esh|cook|roebourne/i
        .test(loc.name + ' ' + (loc.people || []).join(' '));
      const color = isMat ? '#7e2629' : '#1e4d3b';
      const m = L.circleMarker([loc.lat, loc.lon], {
        radius: 6.5, fillColor: color, color: '#fffdf8', weight: 1.8, fillOpacity: 0.92
      }).bindPopup(`
        <div style="font-family:'EB Garamond',serif;max-width:250px;">
          <strong style="font-size:14px;">${escapeHtml(loc.name)}</strong><br/>
          <em style="font-size:11.5px;color:#7a6249;">${escapeHtml(loc.region)}</em><br/>
          <div style="margin:5px 0;font-size:12.5px;">${escapeHtml(loc.summary || (loc.people || []).join(', '))}</div>
          <a href="${gmapsUrl(loc)}" target="_blank" rel="noopener" style="color:#1e4d3b;font-weight:bold;">Open Pinpoint in Google Maps ↗</a>
        </div>
      `);
      m.addTo(worldMarkersLayer);

      const row = document.createElement('div');
      row.className = 'dir-item';
      row.innerHTML = `
        <div class="dir-item-title">${escapeHtml(loc.name)}</div>
        <div class="dir-item-sub">${escapeHtml((loc.people || []).slice(0, 3).join(' · '))}</div>
        <div class="dir-item-foot">
          <span style="font-size:10.5px;color:#7a6249;">${loc.lat.toFixed(4)}, ${loc.lon.toFixed(4)}</span>
          <a class="gmap-link" href="${gmapsUrl(loc)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Google Maps ↗</a>
        </div>
      `;
      row.addEventListener('click', () => {
        worldMap.setView([loc.lat, loc.lon], 12, { animate: true });
        m.openPopup();
      });
      dirList.appendChild(row);
    });

    if (bounds.length > 0 && (q || reg !== 'all')) {
      worldMap.fitBounds(bounds, { padding: [36, 36], maxZoom: 10 });
    }
  }

  function exportKml() {
    const placemarks = LOCATIONS.map(l => `
      <Placemark>
        <name>${escapeHtml(l.name)}</name>
        <description>${escapeHtml((l.people || []).join(', ') + ' — ' + (l.summary || ''))}</description>
        <Point><coordinates>${l.lon.toFixed(5)},${l.lat.toFixed(5)},0</coordinates></Point>
      </Placemark>`).join('');
    const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Linnell &amp; Calvert-Sowerby-Macklam Family Heritage (${LOCATIONS.length} Locations)</name>
    ${placemarks}
  </Document>
</kml>`;
    const blob = new Blob([kml], { type: 'application/vnd.google-earth.kml+xml' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'linnell_calvert_190_locations.kml';
    a.click();
  }

  // ================= VIEW SWITCHING & LIGHTBOX =================
  const btnTree = document.getElementById('btn-view-tree');
  const btnMap = document.getElementById('btn-view-map');
  const treeView = document.getElementById('tree-view');
  const mapView = document.getElementById('world-map-view');
  const treeControls = document.getElementById('tree-controls');

  btnTree.addEventListener('click', () => {
    btnTree.classList.add('active');
    btnMap.classList.remove('active');
    treeView.classList.remove('hidden');
    treeControls.classList.remove('hidden');
    mapView.classList.add('hidden');
  });

  btnMap.addEventListener('click', () => {
    btnMap.classList.add('active');
    btnTree.classList.remove('active');
    treeView.classList.add('hidden');
    treeControls.classList.add('hidden');
    mapView.classList.remove('hidden');
    initWorldMap();
  });

  const lightbox = document.getElementById('lightbox');
  const lbImg = document.getElementById('lightbox-img');
  const lbCap = document.getElementById('lightbox-caption');

  function openLightbox(src, cap) {
    lbImg.src = src;
    lbCap.textContent = cap || '';
    lightbox.classList.remove('hidden');
  }
  function closeLightbox() {
    lightbox.classList.add('hidden');
    lbImg.removeAttribute('src');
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

  // Boot!
  document.getElementById('map-count-pill').textContent = LOCATIONS.length;
  renderTree();
  centerDefault(false);
})();
