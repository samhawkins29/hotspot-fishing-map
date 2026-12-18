// Florida inlets and passes used as route start and end points.
// Positions are just outside each inlet mouth (approximate, from NOAA charts).
// Fishing aid only: run the inlet itself by eye and by chart.
export const INLETS = [
  // Atlantic, north to south
  { id: 'stmarys', name: 'St. Marys Entrance', lat: 30.700, lon: -81.375 },
  { id: 'nassau', name: 'Nassau Sound', lat: 30.505, lon: -81.405 },
  { id: 'mayport', name: 'Mayport (St. Johns River)', lat: 30.400, lon: -81.375 },
  { id: 'staug', name: 'St. Augustine Inlet', lat: 29.910, lon: -81.270 },
  { id: 'matanzas', name: 'Matanzas Inlet', lat: 29.705, lon: -81.220 },
  { id: 'ponce', name: 'Ponce Inlet', lat: 29.070, lon: -80.900 },
  { id: 'canaveral', name: 'Port Canaveral', lat: 28.408, lon: -80.575 },
  { id: 'sebastian', name: 'Sebastian Inlet', lat: 27.861, lon: -80.440 },
  { id: 'ftpierce', name: 'Fort Pierce Inlet', lat: 27.471, lon: -80.280 },
  { id: 'stlucie', name: 'St. Lucie Inlet', lat: 27.165, lon: -80.140 },
  { id: 'jupiter', name: 'Jupiter Inlet', lat: 26.944, lon: -80.060 },
  { id: 'palmbeach', name: 'Palm Beach Inlet', lat: 26.772, lon: -80.025 },
  { id: 'boynton', name: 'Boynton Inlet', lat: 26.545, lon: -80.035 },
  { id: 'boca', name: 'Boca Raton Inlet', lat: 26.336, lon: -80.060 },
  { id: 'hillsboro', name: 'Hillsboro Inlet', lat: 26.257, lon: -80.070 },
  { id: 'evergl', name: 'Port Everglades', lat: 26.093, lon: -80.095 },
  { id: 'haulover', name: 'Haulover Inlet', lat: 25.900, lon: -80.110 },
  { id: 'govcut', name: 'Government Cut (Miami)', lat: 25.760, lon: -80.115 },
  // Keys
  { id: 'largo', name: 'Key Largo (Port Largo)', lat: 25.080, lon: -80.410 },
  { id: 'islamorada', name: 'Islamorada (Whale Harbor)', lat: 24.935, lon: -80.600 },
  { id: 'marathon', name: 'Marathon (Sister Creek)', lat: 24.690, lon: -81.075 },
  { id: 'keywest', name: 'Key West (Main Ship Channel)', lat: 24.520, lon: -81.800 },
  // Gulf, south to north
  { id: 'marco', name: 'Marco Island (Capri Pass)', lat: 25.970, lon: -81.745 },
  { id: 'naples', name: 'Naples (Gordon Pass)', lat: 26.093, lon: -81.810 },
  { id: 'fmb', name: 'Fort Myers Beach', lat: 26.445, lon: -81.965 },
  { id: 'bocagrande', name: 'Boca Grande Pass', lat: 26.705, lon: -82.270 },
  { id: 'venice', name: 'Venice Inlet', lat: 27.112, lon: -82.475 },
  { id: 'sarasota', name: 'Big Sarasota Pass', lat: 27.280, lon: -82.575 },
  { id: 'longboat', name: 'Longboat Pass', lat: 27.440, lon: -82.700 },
  { id: 'tampa', name: 'Tampa Bay (Egmont Channel)', lat: 27.595, lon: -82.790 },
  { id: 'johns', name: "John's Pass", lat: 27.778, lon: -82.790 },
  { id: 'clearwater', name: 'Clearwater Pass', lat: 27.960, lon: -82.840 },
  { id: 'anclote', name: 'Anclote (Tarpon Springs)', lat: 28.170, lon: -82.860 },
  { id: 'crystal', name: 'Crystal River', lat: 28.900, lon: -82.770 },
  { id: 'cedarkey', name: 'Cedar Key', lat: 29.110, lon: -83.060 },
  { id: 'steinhatchee', name: 'Steinhatchee', lat: 29.660, lon: -83.420 },
  { id: 'stmarks', name: 'St. Marks', lat: 30.040, lon: -84.180 },
  { id: 'carrabelle', name: 'Carrabelle (East Pass)', lat: 29.800, lon: -84.640 },
  { id: 'apalach', name: 'Apalachicola (West Pass)', lat: 29.610, lon: -85.100 },
  { id: 'stjoe', name: 'Port St. Joe', lat: 29.900, lon: -85.420 },
  { id: 'panamacity', name: 'Panama City (St. Andrew Pass)', lat: 30.115, lon: -85.735 },
  { id: 'destin', name: 'Destin (East Pass)', lat: 30.380, lon: -86.515 },
  { id: 'pensacola', name: 'Pensacola Pass', lat: 30.310, lon: -87.310 },
];

export const DEFAULT_INLET = 'mayport';
