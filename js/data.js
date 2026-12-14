/* Royal Doors Australia — shared site data.
   Facts marked VERIFY are not confirmed by the business yet: check with RDA before going live. */
window.RDA = window.RDA || {};

RDA.config = {
  company: 'Royal Doors Australia Pty Limited',
  short: 'Royal Doors Australia',
  contactName: 'Bala Murugan.T',
  address: ['6/114 Gilba Road', 'Girraween NSW 2145'],
  phone: '+61 412 634 322',
  phoneHref: 'tel:+61412634322',
  email: 'royaldoorsaustralia@hotmail.com',
  yearsExperience: '20+',         // 'at least 20 years' per a family friend of the owner; swap in the exact figure if known
  warrantyYears: 1,               // from the current site's terms
  leadTime: '8–12 weeks',         // from the current site's terms (from purchase order)
};

/* Door range. Real designs and sizes are from RDA's current product pages (royaldoors.com.au, Dec 2026).
   `concept: true` = new designs proposed for RDA's planned range expansion (not yet RDA products).
   `designTBC: true` = real RDA code whose photo was missing on the old site; drawing is our best interpretation.
   defaultSize = [height, width] in mm used for drawings; sizes = every size RDA lists for that door. */
const SZ = (...xs) => xs.map(x => x.replace(/x/g, ' x ') + ' mm');
RDA.doors = [
  // ── Premium entrance (real)
  { code: 'RDA HPK', hand: 'right', cat: 'premium', pattern: 'slatted-pull', name: 'Horizontal Slats', defaultSize: [2340, 1000],
    sizes: SZ('2040x820x40', '2040x920x40', '2040x1000x40', '2040x1200x40', '2340x920x40', '2340x1000x40', '2340x1200x40'),
    blurb: 'Horizontal hardwood slats between solid stiles, with a long stainless pull handle.' },
  { code: 'RDA 1LG', cat: 'premium', pattern: 'grooved-slot', name: 'Grooved, Slim Lite', defaultSize: [2340, 920],
    sizes: SZ('2040x920x40', '2040x1000x40', '2040x1100x40', '2040x1200x40', '2340x920x40', '2340x1000x40', '2340x1100x40', '2340x1200x40'),
    blurb: 'A flush timber face with horizontal grooves and a slim full-height glass lite.' },
  { code: 'RDA VW', cat: 'premium', pattern: 'slanted-lites', lites: 5, name: 'Slanted Lites', defaultSize: [2040, 1100], timber: 'white-oak',
    blurb: 'A wide door with five narrow lites set at a slant.' },

  // ── Entrance (real)
  { code: 'RDA 1L', cat: 'entrance', pattern: 'full-lite', lites: 1, name: 'Full Lite', defaultSize: [2040, 820],
    sizes: SZ('2040x620x35', '2040x720x35', '2040x770x35', '2040x820x35', '2040x820x40', '2340x720x35', '2340x770x35', '2340x820x35'),
    blurb: 'One full-length frosted lite.' },
  { code: 'RDA 3V', cat: 'entrance', pattern: 'vertical-lites', lites: 3, name: 'Three Vertical', defaultSize: [2040, 820],
    sizes: SZ('2040x820x40', '2040x920x40', '2040x1000x40', '2040x1200x40', '2340x920x40', '2340x1000x40', '2340x1200x40'),
    blurb: 'Three narrow vertical lites.' },
  { code: 'RDA 5V', cat: 'entrance', pattern: 'vertical-lites', lites: 5, name: 'Five Vertical', defaultSize: [2040, 1200],
    sizes: SZ('2040x1000x40', '2040x1200x40', '2340x1000x40', '2340x1100x40', '2340x1200x40'),
    blurb: 'Five narrow vertical lites on a wide door.' },
  { code: 'RDA 4BH', cat: 'entrance', pattern: 'horizontal-lites', lites: 4, size: 'broad', name: 'Four Broad Horizontal', defaultSize: [2040, 1200],
    sizes: SZ('2040x820x40', '2040x920x40', '2040x1200x40', '2340x820x40', '2340x920x40', '2340x1200x40'),
    blurb: 'Four broad horizontal lites.' },
  { code: 'RDA 6H', cat: 'entrance', pattern: 'horizontal-lites', lites: 6, name: 'Six Horizontal', defaultSize: [2040, 1200],
    sizes: SZ('2040x820x40', '2040x920x40', '2040x1000x40', '2040x1200x40', '2340x820x40', '2340x920x40', '2340x1000x40', '2340x1100x40', '2340x1200x40'),
    blurb: 'Six evenly spaced horizontal lites.' },
  { code: 'RDA 7H', cat: 'entrance', pattern: 'horizontal-lites', lites: 7, size: 'slot', name: 'Seven Slot', defaultSize: [2040, 1200],
    sizes: SZ('2040x820x40', '2040x920x40', '2040x1000x40', '2040x1200x40', '2340x820x40', '2340x920x40', '2340x1000x40', '2340x1100x40', '2340x1200x40'),
    blurb: 'Seven slim clear slots in a mostly solid door.' },
  { code: 'RDA 4W', cat: 'entrance', pattern: 'wave-lites', lites: 4, name: 'Four Wave', defaultSize: [2040, 1200], timber: 'white-oak',
    sizes: SZ('2040x820x40', '2040x920x40', '2040x1000x40', '2040x1200x40', '2340x920x40', '2340x1000x40', '2340x1200x40'),
    blurb: 'Four wave-shaped openings, shown in a light timber.' },
  { code: 'RDA JST1', cat: 'entrance', pattern: 'narrow-lite', lites: 1, name: 'Narrow Lite', defaultSize: [2040, 820], designTBC: true,
    blurb: 'One narrow full-height lite, centred.' },
  { code: 'RDA SDA1', cat: 'entrance', pattern: 'offset-lite', lites: 1, name: 'Offset Lite', defaultSize: [2040, 820], designTBC: true,
    blurb: 'One full-height lite set to the hinge side.' },

  // ── Interior (real code)
  { code: 'RDA 4P', cat: 'interior', pattern: 'four-panel', name: 'Four Panel', defaultSize: [2040, 820], designTBC: true,
    blurb: 'A four-panel interior door.' },

  // ── Concepts for the new range (proposed designs, not yet RDA products)
  { code: 'RDA LG',   cat: 'entrance', concept: true, pattern: 'leadlight-oval', name: 'Leadlight Oval', defaultSize: [2040, 820],
    blurb: 'Solid timber with a leadlight oval at eye level.' },
  { code: 'RDA LGSS', cat: 'premium',  concept: true, pattern: 'leadlight-sidelights', name: 'Leadlight with Sidelights', defaultSize: [2040, 820],
    blurb: 'A full leadlight door with a matching sidelight each side.' },
  { code: 'RDA 1LL',  cat: 'premium',  concept: true, pattern: 'full-lite-leadlight', lites: 1, name: 'Full Lite Leadlight', defaultSize: [2040, 820],
    blurb: 'A full-height leadlight pane in a timber frame.' },
  { code: 'RDA 4PL',  cat: 'premium',  concept: true, pattern: 'raised-panel-toplite', name: 'Panel with Leadlight Top', defaultSize: [2040, 820],
    blurb: 'Raised timber panels below a leadlight top lite.' },
  { code: 'RDA 4V',   cat: 'entrance', concept: true, pattern: 'vertical-lites', lites: 4, name: 'Four Vertical', defaultSize: [2040, 1000],
    blurb: 'Four narrow vertical lites.' },
  { code: 'RDA SQD',  cat: 'entrance', concept: true, pattern: 'square-lites', lites: 4, name: 'Square Design', defaultSize: [2040, 820],
    blurb: 'A column of square lites.' },
  { code: 'RDA HPKG', hand: 'right', cat: 'premium',  concept: true, pattern: 'slatted-pull', glassSlot: true, name: 'Slats with Glass Slot', defaultSize: [2340, 1200],
    blurb: 'The HPK slatted door with a full-height glass slot beside the pull handle.' },
  { code: 'RDA VWW',  cat: 'entrance', concept: true, pattern: 'vertical-wave', lites: 1, name: 'Vertical Wave', defaultSize: [2040, 920],
    blurb: 'A single wave-shaped lite running the height of the door.' },
];

RDA.categories = [
  { id: 'premium',  label: 'Premium Entrance', tagline: 'Our prime collection' },
  { id: 'entrance', label: 'Entrance',         tagline: 'Our classic collection' },
  { id: 'interior', label: 'Interior',         tagline: 'Our designer collection' },
];

/* Timbers listed on the current site. Colours are for illustrations only. */
RDA.timbers = [
  { id: 'merbau',      name: 'Merbau',       base: '#a8642f', light: '#c98444', dark: '#6e3517', note: 'Dense, reddish-brown hardwood. Often used for entrances.' },
  { id: 'red-oak',     name: 'Red Oak',      base: '#a8673f', light: '#c98a5e', dark: '#6e3d22', note: 'Reddish tone with an open grain.' },
  { id: 'white-oak',   name: 'White Oak',    base: '#b8986e', light: '#d6bb92', dark: '#7d6243', note: 'Pale, honey-coloured and hard-wearing.' },
  { id: 'walnut',      name: 'Walnut',       base: '#5a3a26', light: '#7d5638', dark: '#33200f', note: 'Dark brown with a fine, even grain.' },
  { id: 'knotty-alder',name: 'Knotty Alder', base: '#b97a4e', light: '#d89a6c', dark: '#7c4b2b', note: 'A light, soft hardwood with a uniform texture, knots and a gently wavy grain.' },
  { id: 'okume',       name: 'Okume',        base: '#c08a64', light: '#dcaa84', dark: '#85583a', note: 'Light and stable, pinkish-brown.' },
  { id: 'eucalyptus',  name: 'Eucalyptus',   base: '#9b5a3c', light: '#bf7b58', dark: '#633520', note: 'A hard, strong timber with a reddish tone.' },
];

/* Resellers listed on the current site. */
RDA.resellers = [
  { name: 'Natural Doors NSW',            address: '1430 Canterbury Road, Punchbowl NSW 2196', phone: '(02) 9791 9962' },
  { name: 'HR Doors & Building Supplies', address: '70–74 Violet Street, Revesby NSW 2212',     phone: '0450 540 023 · 0402 358 852' },
  { name: 'Five Rivers Building Supplies',address: '28/38/62 Hume Hwy, Lansvale NSW 2166',      phone: '0434 042 389' },
  { name: 'Goraya Building Supplies NSW', address: 'Denham Court NSW 2565',                     phone: '0432 256 865' },
];
