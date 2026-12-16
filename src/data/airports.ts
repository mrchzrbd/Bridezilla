/**
 * The airport each place is reached through, and the hubs that connect Paris to the world.
 * Routes themselves are read live from the airport's Wikipedia "Airlines and destinations" table.
 */

/** destination id -> IATA code of the airport couples fly into */
export const DEST_AIRPORT: Record<string, string> = {
  santorini: "JTR", amalfi: "NAP", sicily: "CTA", puglia: "BRI", tuscany: "FLR", "lake-como": "MXP", dolomites: "VCE",
  zermatt: "GVA", lisbon: "LIS", azores: "PDL", madeira: "FNC", mallorca: "PMI", andalusia: "SVQ", croatia: "DBV",
  corsica: "FSC", iceland: "KEF", norway: "BGO", maldives: "MLE", mauritius: "MRU", seychelles: "SEZ", bali: "DPS",
  "thailand-islands": "USM", "sri-lanka": "CMB", japan: "HND", vietnam: "DAD", marrakech: "RAK", tanzania: "ZNZ",
  "cape-town": "CPT", yucatan: "CUN", "costa-rica": "SJO", polynesia: "PPT", "new-york": "JFK", banff: "YYC",
  "cinque-terre": "PSA", venice: "VCE", rome: "FCO", sardinia: "OLB", "french-riviera": "NCE", provence: "MRS",
  barcelona: "BCN", "ibiza-formentera": "IBZ", menorca: "MAH", malta: "MLA", crete: "HER", milos: "MLO",
  "paros-naxos": "PAS", peloponnese: "KLX", kotor: "TIV", albania: "TIA", istanbul: "IST", "lycian-coast": "DLM",
  "basque-country": "BIO", "porto-douro": "OPO", algarve: "FAO", alentejo: "LIS", scotland: "INV", "ireland-west": "SNN",
  vienna: "VIE", budapest: "BUD", slovenia: "LJU", hallstatt: "SZG", chamonix: "GVA", lanzarote: "ACE", lofoten: "BOO",
  lapland: "RVN", "stockholm-archipelago": "ARN", faroe: "FAE", sahara: "FEZ", egypt: "LXR", jordan: "AMM", oman: "MCT",
  kenya: "NBO", botswana: "MUB", namibia: "WDH", reunion: "RUN", madagascar: "NOS", kerala: "COK", rajasthan: "JAI",
  palawan: "PPS", krabi: "KBV", "chiang-mai": "CNX", angkor: "SAI", langkawi: "LGK", borneo: "BKI", komodo: "LBJ",
  "raja-ampat": "SOQ", seoul: "ICN", taiwan: "TPE", okinawa: "OKA", patagonia: "PUQ", peru: "CUZ", galapagos: "GPS",
  cartagena: "CTG", oaxaca: "MEX", "st-lucia": "UVF", guadeloupe: "PTP", martinique: "FDF", hawaii: "OGG",
  california: "SFO", utah: "LAS", fiji: "NAN", "new-zealand": "AKL", whitsundays: "PPP",
};

export interface Hub {
  iata: string;
  city: { en: string; fr: string };
  lat: number;
  lon: number;
  /** words that identify the hub in a Wikipedia route list (link target or label) */
  match: RegExp;
  /** airlines that fly Paris to this hub */
  fromParis: string[];
}

/** Hubs with daily flights from Paris (CDG or Orly). Order = how often couples actually route through them. */
export const HUBS: Hub[] = [
  { iata: "CDG", city: { en: "Paris", fr: "Paris" }, lat: 49.01, lon: 2.55, match: /Charles de Gaulle|Paris[–-]Orly|Orly Airport|\bParis\b/, fromParis: [] },
  { iata: "AMS", city: { en: "Amsterdam", fr: "Amsterdam" }, lat: 52.31, lon: 4.76, match: /Schiphol|Amsterdam/, fromParis: ["Air France", "KLM"] },
  { iata: "FRA", city: { en: "Frankfurt", fr: "Francfort" }, lat: 50.03, lon: 8.57, match: /Frankfurt Airport|Frankfurt\b(?!.*Hahn)/, fromParis: ["Lufthansa", "Air France"] },
  { iata: "MUC", city: { en: "Munich", fr: "Munich" }, lat: 48.35, lon: 11.79, match: /Munich/, fromParis: ["Lufthansa", "Air France"] },
  { iata: "LHR", city: { en: "London", fr: "Londres" }, lat: 51.47, lon: -0.45, match: /Heathrow/, fromParis: ["British Airways", "Air France"] },
  { iata: "ZRH", city: { en: "Zurich", fr: "Zurich" }, lat: 47.46, lon: 8.55, match: /Zurich Airport|Zürich/, fromParis: ["Swiss International Air Lines", "Air France"] },
  { iata: "MAD", city: { en: "Madrid", fr: "Madrid" }, lat: 40.47, lon: -3.56, match: /Madrid/, fromParis: ["Iberia", "Air France", "Air Europa"] },
  { iata: "LIS", city: { en: "Lisbon", fr: "Lisbonne" }, lat: 38.77, lon: -9.13, match: /Lisbon/, fromParis: ["TAP Air Portugal", "Air France", "easyJet", "Transavia"] },
  { iata: "BCN", city: { en: "Barcelona", fr: "Barcelone" }, lat: 41.3, lon: 2.08, match: /Barcelona[–-]El Prat|Josep Tarradellas|^Barcelona$/, fromParis: ["Vueling", "Air France"] },
  { iata: "FCO", city: { en: "Rome", fr: "Rome" }, lat: 41.8, lon: 12.25, match: /Fiumicino|Rome[–-]Fiumicino/, fromParis: ["ITA Airways", "Air France"] },
  { iata: "MXP", city: { en: "Milan", fr: "Milan" }, lat: 45.63, lon: 8.72, match: /Malpensa|Linate/, fromParis: ["easyJet", "Air France", "ITA Airways"] },
  { iata: "ATH", city: { en: "Athens", fr: "Athènes" }, lat: 37.94, lon: 23.94, match: /Athens/, fromParis: ["Aegean Airlines", "Air France", "Transavia"] },
  { iata: "VIE", city: { en: "Vienna", fr: "Vienne" }, lat: 48.11, lon: 16.57, match: /Vienna/, fromParis: ["Austrian Airlines", "Air France"] },
  { iata: "CPH", city: { en: "Copenhagen", fr: "Copenhague" }, lat: 55.62, lon: 12.65, match: /Copenhagen|Kastrup/, fromParis: ["SAS", "Air France"] },
  { iata: "OSL", city: { en: "Oslo", fr: "Oslo" }, lat: 60.19, lon: 11.1, match: /Oslo/, fromParis: ["Norwegian", "SAS", "Air France"] },
  { iata: "ARN", city: { en: "Stockholm", fr: "Stockholm" }, lat: 59.65, lon: 17.92, match: /Arlanda|Stockholm/, fromParis: ["SAS", "Air France"] },
  { iata: "HEL", city: { en: "Helsinki", fr: "Helsinki" }, lat: 60.32, lon: 24.96, match: /Helsinki/, fromParis: ["Finnair", "Air France"] },
  { iata: "DUB", city: { en: "Dublin", fr: "Dublin" }, lat: 53.43, lon: -6.25, match: /Dublin/, fromParis: ["Aer Lingus", "Air France", "Ryanair"] },
  { iata: "IST", city: { en: "Istanbul", fr: "Istanbul" }, lat: 41.26, lon: 28.74, match: /Istanbul Airport|^Istanbul$|Sabiha/, fromParis: ["Turkish Airlines", "Pegasus Airlines"] },
  { iata: "DOH", city: { en: "Doha", fr: "Doha" }, lat: 25.27, lon: 51.61, match: /Hamad|Doha/, fromParis: ["Qatar Airways"] },
  { iata: "DXB", city: { en: "Dubai", fr: "Dubaï" }, lat: 25.25, lon: 55.36, match: /Dubai International|Dubai[–-]International|^Dubai$/, fromParis: ["Emirates"] },
  { iata: "AUH", city: { en: "Abu Dhabi", fr: "Abou Dabi" }, lat: 24.43, lon: 54.65, match: /Abu Dhabi|Zayed International/, fromParis: ["Etihad Airways"] },
  { iata: "CAI", city: { en: "Cairo", fr: "Le Caire" }, lat: 30.12, lon: 31.41, match: /Cairo/, fromParis: ["EgyptAir", "Air France"] },
  { iata: "CMN", city: { en: "Casablanca", fr: "Casablanca" }, lat: 33.37, lon: -7.59, match: /Mohammed V|Casablanca/, fromParis: ["Royal Air Maroc", "Air France"] },
  { iata: "ADD", city: { en: "Addis Ababa", fr: "Addis-Abeba" }, lat: 8.98, lon: 38.8, match: /Bole|Addis Ababa/, fromParis: ["Ethiopian Airlines"] },
  { iata: "NBO", city: { en: "Nairobi", fr: "Nairobi" }, lat: -1.32, lon: 36.93, match: /Jomo Kenyatta|Nairobi/, fromParis: ["Kenya Airways", "Air France"] },
  { iata: "JNB", city: { en: "Johannesburg", fr: "Johannesburg" }, lat: -26.14, lon: 28.25, match: /O\. ?R\. Tambo|Johannesburg/, fromParis: ["Air France"] },
  { iata: "RUN", city: { en: "Réunion", fr: "La Réunion" }, lat: -20.89, lon: 55.52, match: /Roland Garros Airport|Saint-Denis de la Réunion|St\. Denis de la Réunion/, fromParis: ["Air Austral", "Air France", "Corsair"] },
  { iata: "MRU", city: { en: "Mauritius", fr: "Maurice" }, lat: -20.43, lon: 57.68, match: /Ramgoolam|Mauritius/, fromParis: ["Air Mauritius", "Air France"] },
  { iata: "DEL", city: { en: "Delhi", fr: "Delhi" }, lat: 28.56, lon: 77.1, match: /Indira Gandhi|Delhi/, fromParis: ["Air France", "Air India"] },
  { iata: "BOM", city: { en: "Mumbai", fr: "Bombay" }, lat: 19.09, lon: 72.87, match: /Shivaji|Mumbai/, fromParis: ["Air France", "Air India"] },
  { iata: "BKK", city: { en: "Bangkok", fr: "Bangkok" }, lat: 13.69, lon: 100.75, match: /Suvarnabhumi/, fromParis: ["Thai Airways International", "Air France"] },
  { iata: "SIN", city: { en: "Singapore", fr: "Singapour" }, lat: 1.36, lon: 103.99, match: /Changi|^Singapore$/, fromParis: ["Singapore Airlines", "Air France"] },
  { iata: "KUL", city: { en: "Kuala Lumpur", fr: "Kuala Lumpur" }, lat: 2.74, lon: 101.7, match: /Kuala Lumpur International|Kuala Lumpur[–-]International/, fromParis: ["Malaysia Airlines"] },
  { iata: "CGK", city: { en: "Jakarta", fr: "Jakarta" }, lat: -6.13, lon: 106.66, match: /Soekarno/, fromParis: ["Garuda Indonesia"] },
  { iata: "HKG", city: { en: "Hong Kong", fr: "Hong Kong" }, lat: 22.31, lon: 113.92, match: /Hong Kong International|^Hong Kong$/, fromParis: ["Cathay Pacific", "Air France"] },
  { iata: "SGN", city: { en: "Ho Chi Minh City", fr: "Hô Chi Minh-Ville" }, lat: 10.82, lon: 106.65, match: /Tan Son Nhat|Ho Chi Minh/, fromParis: ["Vietnam Airlines", "Air France"] },
  { iata: "HAN", city: { en: "Hanoi", fr: "Hanoï" }, lat: 21.22, lon: 105.81, match: /Noi Bai|Hanoi/, fromParis: ["Vietnam Airlines", "Air France"] },
  { iata: "MNL", city: { en: "Manila", fr: "Manille" }, lat: 14.51, lon: 121.02, match: /Ninoy Aquino|Manila/, fromParis: [] },
  { iata: "TPE", city: { en: "Taipei", fr: "Taipei" }, lat: 25.08, lon: 121.23, match: /Taoyuan|Taipei/, fromParis: ["EVA Air", "China Airlines"] },
  { iata: "ICN", city: { en: "Seoul", fr: "Séoul" }, lat: 37.46, lon: 126.44, match: /Incheon/, fromParis: ["Korean Air", "Air France", "Asiana Airlines"] },
  { iata: "HND", city: { en: "Tokyo", fr: "Tokyo" }, lat: 35.55, lon: 139.78, match: /Haneda|Narita|^Tokyo/, fromParis: ["Air France", "Japan Airlines", "All Nippon Airways"] },
  { iata: "PVG", city: { en: "Shanghai", fr: "Shanghai" }, lat: 31.14, lon: 121.8, match: /Pudong/, fromParis: ["China Eastern Airlines", "Air France"] },
  { iata: "PEK", city: { en: "Beijing", fr: "Pékin" }, lat: 40.08, lon: 116.58, match: /Beijing Capital/, fromParis: ["Air China", "Air France"] },
  { iata: "SYD", city: { en: "Sydney", fr: "Sydney" }, lat: -33.94, lon: 151.18, match: /Sydney Airport|Kingsford Smith/, fromParis: [] },
  { iata: "BNE", city: { en: "Brisbane", fr: "Brisbane" }, lat: -27.38, lon: 153.12, match: /Brisbane/, fromParis: [] },
  { iata: "AKL", city: { en: "Auckland", fr: "Auckland" }, lat: -37.01, lon: 174.79, match: /Auckland/, fromParis: [] },
  { iata: "LAX", city: { en: "Los Angeles", fr: "Los Angeles" }, lat: 33.94, lon: -118.41, match: /Los Angeles International/, fromParis: ["Air France", "Air Tahiti Nui"] },
  { iata: "SFO", city: { en: "San Francisco", fr: "San Francisco" }, lat: 37.62, lon: -122.38, match: /San Francisco International/, fromParis: ["Air France", "United Airlines", "French Bee"] },
  { iata: "JFK", city: { en: "New York", fr: "New York" }, lat: 40.64, lon: -73.78, match: /John F\. Kennedy|Newark/, fromParis: ["Air France", "Delta Air Lines", "United Airlines"] },
  { iata: "ATL", city: { en: "Atlanta", fr: "Atlanta" }, lat: 33.64, lon: -84.43, match: /Hartsfield/, fromParis: ["Delta Air Lines", "Air France"] },
  { iata: "YUL", city: { en: "Montreal", fr: "Montréal" }, lat: 45.47, lon: -73.74, match: /Montréal[–-]Trudeau|Montreal/, fromParis: ["Air Canada", "Air France", "Air Transat"] },
  { iata: "YYZ", city: { en: "Toronto", fr: "Toronto" }, lat: 43.68, lon: -79.63, match: /Toronto Pearson|Toronto[–-]Pearson/, fromParis: ["Air Canada", "Air France"] },
  { iata: "MEX", city: { en: "Mexico City", fr: "Mexico" }, lat: 19.44, lon: -99.07, match: /Benito Juárez|Mexico City[–-]International|^Mexico City$/, fromParis: ["Air France", "Aeroméxico"] },
  { iata: "BOG", city: { en: "Bogotá", fr: "Bogota" }, lat: 4.7, lon: -74.15, match: /El Dorado|Bogotá/, fromParis: ["Air France", "Avianca"] },
  { iata: "LIM", city: { en: "Lima", fr: "Lima" }, lat: -12.02, lon: -77.11, match: /Jorge Chávez|Lima/, fromParis: ["Air France"] },
  { iata: "SCL", city: { en: "Santiago", fr: "Santiago" }, lat: -33.39, lon: -70.79, match: /Arturo Merino|Santiago/, fromParis: ["Air France", "LATAM Chile"] },
  { iata: "UIO", city: { en: "Quito", fr: "Quito" }, lat: -0.13, lon: -78.36, match: /Mariscal Sucre|Quito/, fromParis: [] },
  { iata: "GYE", city: { en: "Guayaquil", fr: "Guayaquil" }, lat: -2.16, lon: -79.88, match: /José Joaquín de Olmedo|Guayaquil/, fromParis: [] },
  { iata: "PTY", city: { en: "Panama City", fr: "Panama" }, lat: 9.07, lon: -79.38, match: /Tocumen/, fromParis: ["Air France"] },
  { iata: "PTP", city: { en: "Pointe-à-Pitre", fr: "Pointe-à-Pitre" }, lat: 16.27, lon: -61.53, match: /Pointe-à-Pitre/, fromParis: ["Air France", "Air Caraïbes", "Corsair"] },
  { iata: "FDF", city: { en: "Fort-de-France", fr: "Fort-de-France" }, lat: 14.59, lon: -61.0, match: /Martinique Aimé Césaire|Fort-de-France/, fromParis: ["Air France", "Air Caraïbes", "Corsair"] },
  { iata: "LGW", city: { en: "London Gatwick", fr: "Londres-Gatwick" }, lat: 51.15, lon: -0.18, match: /Gatwick/, fromParis: ["easyJet"] },
];

/** IATA airline codes, for logos and airline-specific searches. Names as Wikipedia writes them. */
export const AIRLINE_CODE: Record<string, string> = {
  "Air France": "AF", KLM: "KL", Transavia: "TO", "Transavia France": "TO", easyJet: "U2", Ryanair: "FR", Vueling: "VY", Volotea: "V7", Lufthansa: "LH",
  "British Airways": "BA", "Swiss International Air Lines": "LX", Swiss: "LX", Iberia: "IB", "Iberia Express": "I2", "Air Europa": "UX", "TAP Air Portugal": "TP",
  "ITA Airways": "AZ", "Aegean Airlines": "A3", "Sky Express": "GQ", "Olympic Air": "OA", "Austrian Airlines": "OS", SAS: "SK", "Scandinavian Airlines": "SK",
  Norwegian: "DY", "Norwegian Air Shuttle": "DY", Finnair: "AY", "Aer Lingus": "EI", Icelandair: "FI", PLAY: "OG", "Atlantic Airways": "RC", Widerøe: "WF",
  "Turkish Airlines": "TK", "Pegasus Airlines": "PC", AJet: "VF", SunExpress: "XQ", "Qatar Airways": "QR", Emirates: "EK", "Etihad Airways": "EY",
  flydubai: "FZ", "Saudia": "SV", "Royal Jordanian": "RJ", "Oman Air": "WY", SalamAir: "OV", EgyptAir: "MS", "Royal Air Maroc": "AT", "Air Arabia": "G9",
  "Ethiopian Airlines": "ET", "Kenya Airways": "KQ", "South African Airways": "SA", Airlink: "4Z", "Air Botswana": "BP", "Air Namibia": "SW", FlySafair: "FA",
  "Air Tanzania": "TC", "Precision Air": "PW", "Air Austral": "UU", "Air Mauritius": "MK", "Air Seychelles": "HM", "Air Madagascar": "MD", Corsair: "SS",
  "Corsair International": "SS", "Air Caraïbes": "TX", "French Bee": "BF", "Air Tahiti Nui": "TN", "Air Tahiti": "VT", "Air Canada": "AC", "Air Transat": "TS",
  WestJet: "WS", "Delta Air Lines": "DL", "United Airlines": "UA", "American Airlines": "AA", "Alaska Airlines": "AS", "Hawaiian Airlines": "HA",
  "JetBlue": "B6", "Southwest Airlines": "WN", Aeroméxico: "AM", Volaris: "Y4", "Viva Aerobus": "VB", Avianca: "AV", "LATAM Airlines": "LA",
  "LATAM Chile": "LA", "LATAM Perú": "LA", "LATAM Brasil": "LA", "LATAM Airlines Ecuador": "XL", "Sky Airline": "H2", JetSMART: "JA", "Copa Airlines": "CM",
  "Avianca Ecuador": "2K", "Air India": "AI", IndiGo: "6E", "Air India Express": "IX", Vistara: "UK", "SriLankan Airlines": "UL", "Maldivian": "Q2",
  "Thai Airways International": "TG", "Thai AirAsia": "FD", "Bangkok Airways": "PG", "Thai Lion Air": "SL", "Thai Smile": "WE", "Nok Air": "DD",
  "Singapore Airlines": "SQ", Scoot: "TR", "Malaysia Airlines": "MH", AirAsia: "AK", "Batik Air": "ID", "Batik Air Malaysia": "OD", "Firefly": "FY",
  "Garuda Indonesia": "GA", "Lion Air": "JT", Citilink: "QG", "Indonesia AirAsia": "QZ", "Super Air Jet": "IU", "Wings Air": "IW", "TransNusa": "8B",
  "NAM Air": "IN", "Sriwijaya Air": "SJ", "Pelita Air": "6D", "Vietnam Airlines": "VN", "VietJet Air": "VJ", "Bamboo Airways": "QH",
  "Cebu Pacific": "5J", "Philippine Airlines": "PR", "AirSWIFT": "T6", "Cathay Pacific": "CX", "Hong Kong Airlines": "HX", "EVA Air": "BR",
  "China Airlines": "CI", "Starlux Airlines": "JX", "Korean Air": "KE", "Asiana Airlines": "OZ", "Jeju Air": "7C", "Jin Air": "LJ", "T'way Air": "TW",
  "Japan Airlines": "JL", "All Nippon Airways": "NH", Peach: "MM", "Air China": "CA", "China Eastern Airlines": "MU", "China Southern Airlines": "CZ",
  "Hainan Airlines": "HU", "Sichuan Airlines": "3U", XiamenAir: "MF", "Juneyao Air": "HO", Qantas: "QF", Jetstar: "JQ", "Virgin Australia": "VA",
  "Air New Zealand": "NZ", "Fiji Airways": "FJ", "Cambodia Angkor Air": "K6", "Lao Airlines": "QV", "Air Astana": "KC", "Uzbekistan Airways": "HY",
  "Croatia Airlines": "OU", "Air Serbia": "JU", "Air Montenegro": "4O", "Wizz Air": "W6", "Jet2.com": "LS", TUI: "BY", "TUI Airways": "BY", "TUI fly Belgium": "TB",
  Condor: "DE", Eurowings: "EW", "Brussels Airlines": "SN", "Binter Canarias": "NT", "Air Corsica": "XK", "Air Malta": "KM", "KM Malta Airlines": "KM",
  "LOT Polish Airlines": "LO", Aeroitalia: "XZ", "Neos": "NO", "Loganair": "LM", "Air Seoul": "RS", "Vietravel Airlines": "VU", "Myanmar Airways International": "8M",
  "Air Algérie": "AH", Tunisair: "TU", "Nouvelair": "BJ", "Air Senegal": "HC", "Air Côte d'Ivoire": "HF", "RwandAir": "WB", "Uganda Airlines": "UR",
  "Air Peace": "P4", "Arajet": "DM", "Caribbean Airlines": "BW", "InterCaribbean Airways": "JY", "LIAT": "LI", "Winair": "WM", "Sunwing Airlines": "WG",
  "Avelo Airlines": "XP", "Frontier Airlines": "F9", "Spirit Airlines": "NK", "Sun Country Airlines": "SY", "Allegiant Air": "G4", "Porter Airlines": "PD",
};

/** Great-circle distance in km. */
export function gcKm(a: [number, number], b: [number, number]) {
  const R = 6371;
  const toR = (x: number) => (x * Math.PI) / 180;
  const dLat = toR(b[0] - a[0]);
  const dLon = toR(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a[0])) * Math.cos(toR(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Block time for one leg: taxi and climb plus cruise at about 830 km/h over a slightly longer-than-great-circle path. */
export const legHours = (km: number) => 0.5 + (km * 1.03) / 850;
