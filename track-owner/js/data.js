// Track Owner — static game data
const VERSION = '0.3';
const CHANGELOG = [
  '0.3 — Your track grows on the map: grandstands, lights, SAFER walls and catch fence, pit road and garages, suites, parking and camping, concessions, scoreboard and drainage are drawn around the track by level. Projects show as scaffolding with a crane and % done. New Track History gallery saves a snapshot every time a project finishes.',
  '0.2 — Career mode: every career starts at a small dirt bullring. Track reshapes, paving and every facility upgrade are construction projects that take weeks, close or limit the track, and use build crews. New track types unlock with cash, prestige and seasons owned.',
  '0.1 — First playable: 5 categories, templates, track editor, ratings, contract ladders, weekly season loop, race-day sim + watch view, save/export.'
];
const SEASON_WEEKS = 24;
const SEATS = [1500, 4000, 10000, 25000, 50000, 90000, 150000];

const CATEGORIES = {
  dirt:   { name: 'Dirt Oval', kind: 'oval', cash: 900000, cpm: 600000, scale: 0.6, len: [0.2, 1.0], bankMax: 30, bankSweet: [10, 20],
    surfaces: [{ id: 'clay', name: 'Red Clay', q: 10, cost: 1.15, color: '#b5602b' }, { id: 'sandclay', name: 'Sand-Clay', q: 4, cost: 1.0, color: '#a0703f' }],
    fac: { seats: 0, lights: 1, safety: 1, pits: 1, conc: 1, parking: 1, suites: 0 }, prestige: 5,
    templates: [
      { name: 'County Fair Bullring', shape: 'oval', length: 0.25, banking: 10, width: 50, surface: 'sandclay' },
      { name: 'Fairgrounds Half', shape: 'oval', length: 0.5, banking: 14, width: 55, surface: 'clay' },
      { name: 'High-Bank D', shape: 'd', length: 0.375, banking: 22, width: 50, surface: 'clay' },
      { name: 'Egg Bowl', shape: 'egg', length: 0.4, banking: 12, width: 48, surface: 'sandclay' }] },
  short:  { name: 'Paved Short Track', kind: 'oval', cash: 1500000, cpm: 1500000, scale: 0.8, len: [0.2, 0.75], bankMax: 33, bankSweet: [12, 26],
    surfaces: [{ id: 'asphalt', name: 'Asphalt', q: 8, cost: 1.0, color: '#3a3c41' }, { id: 'concrete', name: 'Concrete', q: 5, cost: 1.2, color: '#6b6d70' }],
    fac: { seats: 1, lights: 1, safety: 1, pits: 1, conc: 1, parking: 1, suites: 0 }, prestige: 5,
    templates: [
      { name: 'Quarter-Mile Bullring', shape: 'oval', length: 0.25, banking: 8, width: 45, surface: 'asphalt' },
      { name: 'Paperclip Half', shape: 'paperclip', length: 0.526, banking: 12, width: 50, surface: 'asphalt' },
      { name: 'Tri-Short', shape: 'tri', length: 0.6, banking: 16, width: 55, surface: 'asphalt' },
      { name: 'Concrete Bowl', shape: 'oval', length: 0.533, banking: 26, width: 45, surface: 'concrete' }] },
  oval:   { name: 'Speedway Oval', kind: 'oval', cash: 6000000, cpm: 4000000, scale: 1.5, len: [0.75, 2.7], bankMax: 33, bankSweet: [14, 30],
    surfaces: [{ id: 'asphalt', name: 'Asphalt', q: 8, cost: 1.0, color: '#3a3c41' }, { id: 'concrete', name: 'Concrete', q: 5, cost: 1.2, color: '#6b6d70' }],
    fac: { seats: 3, lights: 0, safety: 2, pits: 2, conc: 2, parking: 2, suites: 1 }, prestige: 10,
    templates: [
      { name: 'Mile Flat', shape: 'oval', length: 1.0, banking: 10, width: 55, surface: 'asphalt' },
      { name: 'Tri-Oval Intermediate', shape: 'tri', length: 1.5, banking: 24, width: 60, surface: 'asphalt' },
      { name: 'D-Shaped Speedway', shape: 'd', length: 2.0, banking: 18, width: 60, surface: 'asphalt' },
      { name: 'Superspeedway', shape: 'tri', length: 2.5, banking: 31, width: 65, surface: 'asphalt' }] },
  road:   { name: 'Road Course', kind: 'spline', cash: 4000000, cpm: 2500000, scale: 1.2, len: [1.5, 5.5], corners: [10, 16], lenSweet: [2.5, 4],
    surfaces: [{ id: 'asphalt', name: 'Asphalt', q: 8, cost: 1.0, color: '#3a3c41' }],
    fac: { seats: 1, lights: 0, safety: 2, pits: 2, conc: 1, parking: 2, suites: 0 }, prestige: 8,
    templates: [
      { name: 'Club Circuit', length: 2.0, width: 40, surface: 'asphalt', points: [[20,20],[110,15],[170,25],[185,55],[160,80],[120,70],[90,85],[40,85],[15,60]] },
      { name: 'Grand Prix Park', length: 2.6, width: 45, surface: 'asphalt', points: [[15,15],[90,12],[120,30],[150,12],[188,20],[190,60],[150,88],[110,70],[80,88],[30,85],[12,50]] },
      { name: 'Hillside Esses', length: 3.1, width: 40, surface: 'asphalt', points: [[25,30],[60,12],[100,25],[140,10],[180,30],[170,60],[185,85],[130,88],[100,65],[70,88],[20,75]] },
      { name: 'Endurance Ring', length: 3.6, width: 50, surface: 'asphalt', points: [[10,50],[30,15],[100,10],[175,15],[192,45],[170,70],[120,60],[100,88],[40,90]] }] },
  street: { name: 'Street Circuit', kind: 'spline', cash: 3000000, cpm: 1200000, scale: 1.0, len: [1.0, 3.0], corners: [8, 14], lenSweet: [1.6, 2.3],
    surfaces: [{ id: 'streets', name: 'City Streets', q: 2, cost: 1.0, color: '#4a4a4e' }, { id: 'repaved', name: 'Repaved Streets', q: 7, cost: 1.4, color: '#38393d' }],
    fac: { seats: 1, lights: 1, safety: 1, pits: 1, conc: 1, parking: 0, suites: 0 }, prestige: 8,
    templates: [
      { name: 'Harbor Streets', length: 1.8, width: 40, surface: 'streets', points: [[20,15],[120,15],[125,35],[180,35],[185,85],[60,85],[55,60],[20,60]] },
      { name: 'Downtown Loop', length: 1.6, width: 38, surface: 'streets', points: [[30,20],[170,20],[175,50],[140,55],[135,85],[25,85],[20,50],[35,45]] },
      { name: 'Waterfront Sprint', length: 2.1, width: 42, surface: 'streets', points: [[15,30],[100,15],[190,20],[185,45],[120,50],[110,80],[40,85],[15,70]] }] }
};

const SHAPES = [['oval', 'Oval'], ['d', 'D-Oval'], ['tri', 'Tri-Oval'], ['paperclip', 'Paperclip'], ['egg', 'Egg']];

// weeks[i] = build weeks to reach level i+1. Facility work runs with the track open at reduced capacity.
const FACILITIES = {
  seats:   { name: 'Grandstands', max: 6, desc: 'Seat capacity', weeks: [5, 8, 12, 16, 22, 30] },
  lights:  { name: 'Lights', max: 2, desc: 'Night racing / TV lighting', costs: [250000, 900000], weeks: [4, 8] },
  safety:  { name: 'SAFER & Catch Fence', max: 5, desc: 'SAFER barrier, catch fence, medical', weeks: [3, 5, 7, 10, 14] },
  pits:    { name: 'Pit Road & Garages', max: 5, desc: 'Pit road, garages, haulers', weeks: [3, 5, 8, 11, 15] },
  conc:    { name: 'Concessions', max: 5, desc: 'Food, drink, merch', weeks: [2, 3, 5, 7, 9] },
  parking: { name: 'Parking & Camping', max: 5, desc: 'Access for big crowds', weeks: [2, 4, 6, 8, 11] },
  suites:  { name: 'Suites & Media', max: 5, desc: 'Hospitality, press box, TV', weeks: [5, 8, 11, 15, 20] },
  board:   { name: 'Scoreboard & PA', max: 3, desc: 'Fan experience + sponsor money', weeks: [3, 5, 8] },
  drain:   { name: 'Drainage', max: 3, desc: 'Fewer rainouts', weeks: [3, 6, 9] }
};
const FAC_COST = [60000, 150000, 350000, 800000, 1800000];
function facCost(cat, key, level) { // cost to reach `level`
  if (key === 'seats') return (SEATS[level] - SEATS[level - 1]) * 90;
  if (key === 'lights') return Math.round(FACILITIES.lights.costs[level - 1] * CATEGORIES[cat].scale);
  const m = key === 'board' || key === 'drain' ? 0.6 : 1;
  return Math.round(FAC_COST[level - 1] * CATEGORIES[cat].scale * m);
}
function facWeeks(key, level) { return FACILITIES[key].weeks[level - 1]; }

// Career start: always a small dirt bullring with a tiny grandstand and thin cash.
const STARTER = { cat: 'dirt', name: 'Hometown Speedway', shape: 'oval', length: 0.375, banking: 10, width: 48, surface: 'sandclay', cash: 300000, prestige: 5,
  fac: { seats: 0, lights: 0, safety: 1, pits: 1, conc: 1, parking: 1, suites: 0, board: 0, drain: 0 } };
// Converting to another track type is a big construction project. Needs prestige + full seasons owned + cash.
const UNLOCKS = {
  dirt:   { from: ['short'], prestige: 0, seasons: 0, weeks: 8, tpl: 1, desc: 'Cover the pavement with clay' },
  short:  { from: ['dirt'], prestige: 35, seasons: 2, weeks: 16, tpl: 0, desc: 'Pave the dirt oval' },
  street: { from: ['dirt', 'short'], prestige: 40, seasons: 3, weeks: 20, tpl: 1, desc: 'Downtown street-circuit deal' },
  road:   { from: ['dirt', 'short'], prestige: 50, seasons: 4, weeks: 36, tpl: 0, desc: 'Build a road course on new land' },
  oval:   { from: ['short', 'road'], prestige: 60, seasons: 5, weeks: 44, tpl: 1, desc: 'Build an intermediate speedway' }
};
const CREW2_COST = 180000, CREW_WEEKLY = 3000; // second build crew: hire fee + weekly wages

// Contract ladders. tier 0 = local (instant accept, recurring every `freq` weeks). Others need a bid.
// cost = sanction fee + purse paid by the track per event. tv = media money to the track per event.
const LADDERS = {
  dirt: [
    { id: 'd_local', name: 'Saturday Night Weekly Shows', tier: 0, freq: 1, field: 20, laps: 25, cost: 6000, ticket: 15, draw: 2600, req: { seats: 1500 } },
    { id: 'd_ump', name: 'DIRTcar UMP Modified Series', tier: 1, events: 3, field: 24, laps: 30, cost: 22000, ticket: 22, draw: 3600, req: { seats: 4000, lights: 1, safety: 2, prestige: 15 } },
    { id: 'd_imca', name: 'IMCA Modified Tour Night', tier: 1, events: 3, field: 24, laps: 30, cost: 20000, ticket: 20, draw: 3400, req: { seats: 4000, pits: 2, prestige: 15 } },
    { id: 'd_uslm', name: 'Ultimate Super Late Model Series', tier: 1, events: 2, field: 24, laps: 40, cost: 30000, ticket: 28, draw: 4200, req: { seats: 4000, safety: 2, pits: 2, prestige: 25 } },
    { id: 'd_woo', name: 'World of Outlaws Sprint Car Series', tier: 2, events: 2, field: 26, laps: 40, cost: 70000, ticket: 40, draw: 9500, req: { seats: 10000, lights: 1, safety: 3, pits: 3, fac: 40, prestige: 40 } },
    { id: 'd_lucas', name: 'Lucas Oil Late Model Dirt Series', tier: 2, events: 2, field: 26, laps: 50, cost: 65000, ticket: 38, draw: 8500, req: { seats: 10000, lights: 1, safety: 3, pits: 3, fac: 40, prestige: 40 } },
    { id: 'd_hlr', name: 'High Limit Racing', tier: 2, events: 1, field: 28, laps: 40, cost: 90000, ticket: 45, draw: 11000, req: { seats: 10000, lights: 2, safety: 3, pits: 3, prestige: 50 } },
    { id: 'd_truck', name: 'NASCAR Craftsman Truck Series (dirt)', tier: 3, events: 1, field: 36, laps: 150, cost: 450000, ticket: 60, draw: 24000, tv: 900000, req: { seats: 25000, lights: 2, safety: 4, pits: 4, fac: 60, prestige: 65, minLen: 0.4 } },
    { id: 'd_cup', name: 'NASCAR Cup Series (dirt race)', tier: 4, events: 1, field: 36, laps: 250, cost: 1200000, ticket: 90, draw: 52000, tv: 3500000, req: { seats: 50000, lights: 2, safety: 5, pits: 5, fac: 75, prestige: 80, minLen: 0.4 } }],
  short: [
    { id: 's_weekly', name: 'NASCAR Weekly Series', tier: 0, freq: 1, field: 22, laps: 50, cost: 7000, ticket: 15, draw: 2800, req: { seats: 1500, lights: 1 } },
    { id: 's_cars', name: 'CARS Tour', tier: 1, events: 3, field: 26, laps: 150, cost: 30000, ticket: 25, draw: 4500, req: { seats: 4000, lights: 1, safety: 2, prestige: 15 } },
    { id: 's_arcae', name: 'ARCA Menards Series East', tier: 1, events: 2, field: 24, laps: 150, cost: 40000, ticket: 28, draw: 5000, req: { seats: 4000, safety: 2, pits: 2, prestige: 20 } },
    { id: 's_arca', name: 'ARCA Menards Series', tier: 2, events: 2, field: 26, laps: 200, cost: 90000, ticket: 35, draw: 9000, tv: 60000, req: { seats: 10000, safety: 3, pits: 3, fac: 40, prestige: 40 } },
    { id: 's_truck', name: 'NASCAR Craftsman Truck Series', tier: 2, events: 1, field: 36, laps: 250, cost: 300000, ticket: 50, draw: 18000, tv: 600000, req: { seats: 25000, lights: 2, safety: 4, pits: 4, fac: 50, prestige: 55 } },
    { id: 's_cup', name: 'NASCAR Cup Series (short track)', tier: 3, events: 1, field: 36, laps: 500, cost: 1500000, ticket: 95, draw: 60000, tv: 4000000, req: { seats: 50000, lights: 2, safety: 5, pits: 5, fac: 70, prestige: 75, minLen: 0.5, maxLen: 0.75 } }],
  oval: [
    { id: 'o_reg', name: 'Regional Super Late Model Series', tier: 0, freq: 2, field: 24, laps: 100, cost: 25000, ticket: 20, draw: 5000, req: { seats: 4000 } },
    { id: 'o_arca', name: 'ARCA Menards Series', tier: 1, events: 2, field: 30, laps: 100, cost: 120000, ticket: 35, draw: 14000, tv: 80000, req: { seats: 10000, safety: 2, pits: 2, prestige: 15 } },
    { id: 'o_truck', name: 'NASCAR Craftsman Truck Series', tier: 2, events: 1, field: 36, laps: 134, cost: 400000, ticket: 45, draw: 22000, tv: 800000, req: { seats: 25000, safety: 3, pits: 3, prestige: 30 } },
    { id: 'o_oreilly', name: "NASCAR O'Reilly Auto Parts Series", tier: 2, events: 1, field: 38, laps: 200, cost: 600000, ticket: 55, draw: 30000, tv: 1200000, req: { seats: 25000, safety: 3, pits: 3, fac: 45, prestige: 35 } },
    { id: 'o_cup', name: 'NASCAR Cup Series points race', tier: 3, events: 1, field: 38, laps: 267, cost: 2500000, ticket: 100, draw: 70000, tv: 6000000, req: { seats: 50000, safety: 4, pits: 4, fac: 60, prestige: 60, rating: 55 } },
    { id: 'o_500', name: 'NASCAR Cup Series crown-jewel 500', tier: 4, events: 1, field: 40, laps: 200, cost: 5000000, ticket: 150, draw: 125000, tv: 14000000, req: { seats: 90000, safety: 5, pits: 5, fac: 80, prestige: 85, minLen: 1.5 } }],
  road: [
    { id: 'r_scca', name: 'SCCA Regional Weekend', tier: 0, freq: 2, field: 30, laps: 15, cost: 6000, ticket: 10, draw: 1800, req: { seats: 1500 } },
    { id: 'r_ta', name: 'Trans Am Series', tier: 1, events: 2, field: 30, laps: 40, cost: 45000, ticket: 30, draw: 7000, req: { seats: 4000, safety: 3, pits: 2, prestige: 15, minLen: 1.8 } },
    { id: 'r_sro', name: 'SRO GT America', tier: 1, events: 1, field: 28, laps: 30, cost: 60000, ticket: 35, draw: 8000, req: { seats: 4000, safety: 3, pits: 3, prestige: 20, minLen: 2.0 } },
    { id: 'r_pcc', name: 'Porsche Carrera Cup North America', tier: 1, events: 1, field: 30, laps: 25, cost: 50000, ticket: 32, draw: 7500, req: { seats: 4000, safety: 3, pits: 3, prestige: 20 } },
    { id: 'r_imsa', name: 'IMSA WeatherTech SportsCar Championship', tier: 2, events: 1, field: 40, laps: 110, cost: 900000, ticket: 75, draw: 40000, tv: 1500000, req: { seats: 25000, safety: 4, pits: 4, fac: 55, prestige: 45, minLen: 2.2 } },
    { id: 'r_wec', name: 'FIA World Endurance Championship', tier: 3, events: 1, field: 40, laps: 220, cost: 3500000, ticket: 120, draw: 80000, tv: 6000000, req: { seats: 50000, lights: 1, safety: 5, pits: 5, fac: 75, prestige: 75, minLen: 3.0 } }],
  street: [
    { id: 'st_fest', name: 'Downtown Motor Festival', tier: 0, freq: 4, field: 20, laps: 20, cost: 40000, ticket: 20, draw: 6000, req: { seats: 1500, safety: 1 } },
    { id: 'st_ta', name: 'Trans Am Series street round', tier: 1, events: 1, field: 28, laps: 45, cost: 90000, ticket: 30, draw: 12000, req: { seats: 4000, safety: 2, prestige: 10 } },
    { id: 'st_nxt', name: 'Indy NXT by Firestone', tier: 1, events: 1, field: 20, laps: 45, cost: 150000, ticket: 35, draw: 15000, req: { seats: 4000, safety: 3, pits: 2, prestige: 15, minLen: 1.5 } },
    { id: 'st_indy', name: 'NTT IndyCar Series street race', tier: 2, events: 1, field: 27, laps: 90, cost: 2000000, ticket: 85, draw: 65000, tv: 3500000, req: { seats: 25000, safety: 5, pits: 4, fac: 55, prestige: 50, minLen: 1.7 } }]
};
const TIER_NAMES = ['Local', 'Regional', 'National', 'Top Series', 'Crown Jewel'];

const FIRST = ['Cody','Rhett','Dale','Jace','Mason','Tanner','Brody','Kyle','Wyatt','Colt','Danny','Ricky','Trey','Austin','Logan','Hunter','Luca','Mateo','Sam','Nico','Ellie','Jordan','Casey','Reese','Bo','Gage','Owen','Rafa','Kenzie','Tate'];
const LAST = ['Hollister','Vance','Redd','Callahan','Boone','Kessler','Marlow','Dunbar','Pruitt','Stroud','Halvorsen','Okafor','Brandt','Castellano','Mercer','Tolliver','Ashby','Quintero','Fenwick','Lockhart','Rourke','Sorensen','Whitaker','Yates','Pickett','Dorsey','Lavigne','Mattox','Crandall','Ybarra'];
const CAR_COLORS = ['#ffd21f','#a6e22e','#ff7a2f','#4fc3f7','#ff4f6d','#ffffff','#b388ff','#00e5a0','#ffab40','#e0e0e0'];
