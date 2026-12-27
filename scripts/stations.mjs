// What the map does not say by itself: the order of the stations, the names the operators use, and the names people
// use. `osm` lists the spellings found in OpenStreetMap when they differ from the operator's.

export const BRT = {
  id: 'BRT',
  name: 'SunuBRT, ligne B1',
  relations: [19961937, 19961993],
  // From Guédiawaye to the city centre. OpenStreetMap maps Petersen and Papa Gueye Fall as two stops 100 metres
  // apart; for the operator and the press they are one station, which gives the 23 stations of the network.
  stations: [
    { name: 'Préfecture de Guédiawaye', aliases: ['Guédiawaye'] },
    { name: 'Gueule Tapée', aliases: ['Gueule Tapée Guédiawaye'] },
    { name: 'Golf Nord' },
    { name: 'Fith Mith' },
    { name: 'Dalal Jamm', aliases: ['Hôpital Dalal Jamm'] },
    { name: 'Golf Sud' },
    { name: 'Ndingala' },
    { name: 'Parcelles', aliases: ['Parcelles Assainies'] },
    { name: 'Croisement 22' },
    { name: 'Police des Parcelles' },
    { name: 'Grand Médine' },
    { name: 'Cardinal Hyacinthe Thiandoum', osm: ['Cardinal Hyancinthe Thiandoum', 'Cardinal Hyacinthe Thiandoum'], aliases: ['Cardinal Thiandoum'] },
    { name: 'Scat Urbam' },
    { name: 'Khar Yalla' },
    { name: 'Liberté 6' },
    { name: 'Liberté 5' },
    { name: 'Sacré-Cœur', osm: ['Sacré Coeur', 'Sacré-Cœur'] },
    { name: 'Liberté 1' },
    { name: 'Grand Dakar' },
    { name: 'Dial Diop' },
    { name: 'Place de la Nation', aliases: ["Place de l'Obélisque", 'Obélisque'] },
    { name: 'Grande Mosquée' },
    { name: 'Papa Gueye Fall', osm: ['Papa Gueye Fall', 'Petersen'], aliases: ['Petersen', 'Gare Petersen'] },
  ],
};

export const TER = {
  id: 'TER',
  name: 'Train Express Régional',
  relations: [13645076, 13645077],
  stations: [
    { name: 'Dakar', aliases: ['Gare de Dakar', 'Gare TER de Dakar'] },
    { name: 'Colobane' },
    { name: 'Hann' },
    { name: 'Dalifort' },
    { name: 'Baux Maraîchers', aliases: ['Beaux Maraîchers', 'Gare routière Baux Maraîchers'] },
    { name: 'Pikine' },
    { name: 'Thiaroye' },
    { name: 'Yeumbeul' },
    { name: 'Keur Mbaye Fall', osm: ['Mbao', 'Keur Mbaye Fall'], aliases: ['Mbao'] },
    { name: 'PNR' },
    { name: 'Rufisque' },
    { name: 'Bargny' },
    { name: 'Diamniadio' },
    { name: 'AIBD', aliases: [] },
  ],
};

export const AIRPORT_ALIASES = [
  'Aéroport', 'Airport', 'Aéroport Blaise Diagne', 'Aéroport international Blaise Diagne', 'Blaise Diagne',
];

// Landmarks people name as a destination. The rest of the hospitals, schools and markets on the map stay out: many are
// unnamed, misspelt or closed, and a wrong match sends someone to the wrong side of the city.
export const LANDMARKS = [
  { name: 'Université Cheikh Anta Diop', kind: 'université', osm: ['Université Cheikh Anta Diop', 'Université cheikh Anta Diop de Dakar'], aliases: ['UCAD', 'Université de Dakar'] },
  { name: 'Université Amadou Mahtar Mbow', kind: 'université', osm: ['Université Amadou Mahtar Mbow'], aliases: ['UAM', 'UAM Diamniadio'] },
  { name: 'Hôpital Principal', kind: 'hôpital', osm: ['Hopital Principal de Dakar'], aliases: ['Principal'] },
  { name: 'Hôpital de Fann', kind: 'hôpital', osm: ['Hopital de Fann', 'Hopital de fann'], aliases: ['CHU de Fann'] },
  { name: 'Hôpital Général de Grand Yoff', kind: 'hôpital', osm: ['Hôpital Général de Grand Yoff'], aliases: ['HOGGY', 'Idrissa Pouye'] },
  { name: 'Hôpital de Pikine', kind: 'hôpital', osm: ['Centre Hospitalier National de Pikine'] },
  { name: 'Marché Sandaga', kind: 'marché', osm: ['Marché Sandaga'], aliases: ['Sandaga'] },
  { name: 'Marché Kermel', kind: 'marché', osm: ['Marché Kermel'], aliases: ['Kermel'] },
  { name: 'Marché Tilène', kind: 'marché', osm: ['Marché Tilène'], aliases: ['Tilène'] },
  { name: 'Marché HLM', kind: 'marché', osm: ['Marché HLM 5'], aliases: ['Marché HLM 5'] },
  { name: 'Marché de Colobane', kind: 'marché', osm: ['Marché Colobane', 'Marché de Colobane'] },
  { name: 'Marché de Grand Yoff', kind: 'marché', osm: ['Marché de Grand Yoff'] },
  { name: 'Marché Thiaroye', kind: 'marché', osm: ['Marché Thiaroye'], aliases: ['Marché de Thiaroye'] },
  { name: 'Marché de Rufisque', kind: 'marché', osm: ['Marché de Rufisque'] },
  { name: 'Village artisanal de Soumbédioune', kind: 'marché', osm: ['Village Artisanal de Soumbédioune'], aliases: ['Soumbédioune'] },
  { name: 'Stade Léopold Sédar Senghor', kind: 'stade', osm: ['Stade Léopold Sédar Senghor'], aliases: ['Stade LSS', 'Stade Senghor'] },
  { name: 'Stade Iba Mar Diop', kind: 'stade', osm: ['Stade Iba Mar Diop'] },
  { name: 'Stade Demba Diop', kind: 'stade', osm: ['Stade Demba Diop'] },
  { name: 'Stade Abdoulaye Wade', kind: 'stade', osm: ['Stade Abdoulaye Wade'], aliases: ['Stade du Sénégal', 'Stade de Diamniadio'] },
  { name: 'Dakar Arena', kind: 'stade', osm: ['Dakar Arena'], aliases: ['Arena de Diamniadio'] },
  { name: 'Musée des Civilisations noires', kind: 'musée', osm: ['Musée des Civilisations Noires'], aliases: ['MCN'] },
  { name: 'Musée Théodore-Monod', kind: 'musée', osm: ["Musée Théodore-Monod d'Art africain"], aliases: ['Musée IFAN', 'Musée Théodore Monod'] },
  { name: 'Sea Plaza', kind: 'centre commercial', osm: ['Sea Plaza Shopping Mall'] },
];

export const PLACE_ALIASES = {
  'Dakar-Plateau': ['Plateau', 'Centre-ville', 'Downtown', 'Centre ville de Dakar'],
  'Fann-Point E-Amitié': ['Fann Point E Amitié'],
  Médina: ['Medina'],
};

// Spellings of the map that differ from the usual ones.
export const RENAMED = {
  Medina: 'Médina',
  Sebikotane: 'Sébikotane',
  'Golf Sud(Cité Aliou SOW)': 'Cité Aliou Sow',
  'Citée Total': 'Cité Total',
  'Cite Avion': 'Cité Avion',
  'Almadie 2': 'Almadies 2',
  Gorom2: 'Gorom 2',
};

// Entries that would answer in place of the right one: the city as a whole stands for its station, some names are
// notes a mapper left, and some appear twice.
export const SKIPPED_PLACES = new Set([
  'Dakar', "Lotissement de Finkone/Pour les demandes de parcelles s'adresser au secrétariat du Maire",
  'Chef de quartier Bagdad', 'Quartier Demba Seck', 'KBM (KAXAN BAAP MBAYE)', 'Miname', 'Gardien', 'Bayal',
]);
