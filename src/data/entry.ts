import type { Localized } from "@/lib/model";

/**
 * Entry procedures per country: what to apply for, where, how much, how long.
 * Hand-checked against official portals and France Diplomatie, December 2026.
 * The live Passport Index dataset decides who needs what; this layer explains
 * the procedure and overrides it where the dataset is known to be out of date.
 */
export const ENTRY_CHECKED = "2026-12-15";

export interface Link { label: string; url: string }

export interface EntryInfo {
  /** Official place to apply (e-visa, ETA, arrival card). */
  portal?: Link;
  /** Mandatory arrival or health declaration, for everyone. */
  arrival?: Link & { when: Localized };
  fee?: Localized;
  time?: Localized;
  /** Months the passport must stay valid after the trip (0 = for the stay). */
  passportMonths?: number;
  /** Visa waived for holders of a Schengen or French residence permit. */
  residentWaiver?: boolean;
  /** Facts that override or add to the dataset, shown as they are. */
  notes: Localized[];
  /** Dataset value to use for French passports when the dataset is out of date. */
  frOverride?: string;
}

const L = (en: string, fr: string): Localized => ({ en, fr });

export const SCHENGEN_ENTRY: EntryInfo = {
  passportMonths: 0,
  notes: [
    L("French citizens travel on their ID card or passport.", "Les Français voyagent avec leur carte d'identité ou leur passeport."),
    L("Non-EU passport holders who live in France travel with their passport and their valid titre de séjour, for up to 90 days in any 180.", "Les titulaires d'un passeport hors UE résidant en France voyagent avec passeport et titre de séjour valide, 90 jours sur 180 au maximum."),
    L("The EU Entry/Exit System (EES) records non-EU visitors at the border, but a valid French titre de séjour exempts its holder.", "Le système européen d'entrée/sortie (EES) enregistre les visiteurs hors UE, mais le titre de séjour français valide en exempte son titulaire."),
  ],
};

export const ENTRY: Record<string, EntryInfo> = {
  GB: {
    portal: { label: "UK ETA (GOV.UK)", url: "https://www.gov.uk/guidance/apply-for-an-electronic-travel-authorisation-eta" },
    fee: L("£16 per person (a rise to £20 is announced)", "16 £ par personne (hausse à 20 £ annoncée)"),
    time: L("Usually within 3 working days", "En général sous 3 jours ouvrés"),
    passportMonths: 0,
    notes: [
      L("French citizens need an ETA and a passport: the ID card is no longer accepted.", "Les Français ont besoin d'une ETA et d'un passeport : la carte d'identité n'est plus acceptée."),
      L("The UK is outside Schengen: a French titre de séjour does not replace a UK visa.", "Le Royaume-Uni est hors Schengen : un titre de séjour français ne remplace pas un visa britannique."),
    ],
  },
  IE: {
    portal: { label: "Irish Immigration Service", url: "https://www.irishimmigration.ie/coming-to-visit-ireland/" },
    notes: [
      L("French citizens travel on their ID card.", "Les Français voyagent avec leur carte d'identité."),
      L("Ireland is outside Schengen: a French titre de séjour does not waive an Irish visa. Visa applications are online, then the passport is sent to the embassy in Paris.", "L'Irlande est hors Schengen : le titre de séjour français ne dispense pas du visa irlandais. Demande en ligne, puis envoi du passeport à l'ambassade à Paris."),
    ],
    time: L("Allow 8 weeks for a visa", "Comptez 8 semaines pour un visa"),
  },
  FO: {
    notes: [
      L("The Faroe Islands belong to Denmark but sit outside Schengen and the EU. French citizens travel on their ID card or passport.", "Les Féroé dépendent du Danemark mais sont hors Schengen et hors UE. Carte d'identité ou passeport pour les Français."),
      L("Holders of other passports may need a separate visa marked valid for the Faroe Islands: check with the Danish embassy.", "Les autres passeports peuvent nécessiter un visa portant la mention « valable pour les Féroé » : vérifiez auprès de l'ambassade du Danemark."),
    ],
  },
  AL: {
    residentWaiver: true,
    notes: [L("Holders of a valid Schengen residence permit can visit without a visa, for up to 90 days.", "Les titulaires d'un titre de séjour Schengen valide entrent sans visa, jusqu'à 90 jours.")],
  },
  ME: {
    residentWaiver: true,
    notes: [L("Holders of a valid Schengen residence permit can visit without a visa, for up to 30 days.", "Les titulaires d'un titre de séjour Schengen valide entrent sans visa, jusqu'à 30 jours.")],
  },
  TR: {
    portal: { label: "Türkiye e-Visa", url: "https://www.evisa.gov.tr/" },
    passportMonths: 6,
    fee: L("Free for French citizens; e-visa fees vary by passport", "Gratuit pour les Français ; le prix de l'e-visa dépend du passeport"),
    notes: [L("French citizens: no visa for 90 days, ID card accepted. Use only evisa.gov.tr, never paid look-alike sites.", "Français : sans visa 90 jours, carte d'identité acceptée. Utilisez uniquement evisa.gov.tr, jamais les sites payants qui l'imitent.")],
  },
  MA: { passportMonths: 0, notes: [L("French citizens: no visa for 90 days, passport required.", "Français : sans visa 90 jours, passeport obligatoire.")] },
  EG: {
    portal: { label: "Egypt e-Visa", url: "https://visa2egypt.gov.eg/" },
    fee: L("US$25 for a single entry", "25 $ US pour une entrée"),
    time: L("Apply at least 7 days ahead", "Demandez au moins 7 jours avant"),
    passportMonths: 6,
    notes: [L("French citizens can also buy the visa on arrival at the airport bank counter.", "Les Français peuvent aussi acheter le visa à l'arrivée, au guichet de banque de l'aéroport.")],
  },
  JO: {
    portal: { label: "Jordan Pass", url: "https://www.jordanpass.jo/" },
    fee: L("Jordan Pass from 70 JOD: visa fee plus Petra and 40 sites", "Jordan Pass dès 70 JOD : visa plus Pétra et 40 sites"),
    passportMonths: 6,
    notes: [L("Buy the Jordan Pass before flying: it waives the 40 JOD visa fee if you stay at least 3 nights, and includes Petra.", "Achetez le Jordan Pass avant le départ : il remplace le visa de 40 JOD si vous restez au moins 3 nuits, et inclut Pétra.")],
  },
  OM: {
    portal: { label: "Royal Oman Police e-Visa", url: "https://evisa.rop.gov.om/" },
    passportMonths: 6,
    notes: [L("French citizens: no visa for up to 14 days with a return ticket and hotel booking. Longer stays need an e-visa.", "Français : sans visa jusqu'à 14 jours avec billet retour et hôtel réservé. Au-delà, e-visa.")],
  },
  MV: {
    arrival: { label: "IMUGA traveller declaration", url: "https://imuga.immigration.gov.mv/", when: L("within 96 hours before landing", "dans les 96 heures avant l'arrivée") },
    passportMonths: 1,
    notes: [L("Every nationality gets a free 30-day visa on arrival with a confirmed resort booking and a return ticket.", "Toutes les nationalités reçoivent un visa gratuit de 30 jours à l'arrivée, avec réservation confirmée et billet retour.")],
  },
  MU: {
    arrival: { label: "Mauritius All-in-One Travel Form", url: "https://safemauritius.govmu.org/", when: L("before landing", "avant l'arrivée") },
    passportMonths: 6,
    notes: [L("French citizens: no visa for up to 90 days. Return ticket and accommodation address required.", "Français : sans visa jusqu'à 90 jours. Billet retour et adresse d'hébergement exigés.")],
  },
  SC: {
    portal: { label: "Seychelles Travel Authorisation", url: "https://seychelles.govtas.com/" },
    time: L("Usually within 24 to 72 hours", "En général sous 24 à 72 heures"),
    passportMonths: 0,
    notes: [L("Every visitor needs a Travel Authorisation before flying. Only use seychelles.govtas.com.", "Chaque visiteur a besoin d'une autorisation de voyage avant le vol. Utilisez uniquement seychelles.govtas.com.")],
  },
  MG: {
    portal: { label: "Madagascar e-Visa", url: "https://www.evisamada.gov.mg/" },
    passportMonths: 6,
    notes: [L("Tourist visa bought online before travel or on arrival; the fee depends on the length of stay.", "Visa touristique en ligne avant le départ ou à l'arrivée ; le prix dépend de la durée.")],
  },
  RE: { notes: [L("French territory outside Schengen. French citizens travel on their ID card; other passports need a visa unless their titre de séjour mentions the territory.", "Territoire français hors Schengen. Carte d'identité pour les Français ; les autres passeports ont besoin d'un visa sauf si leur titre mentionne ce territoire.")] },
  GP: { notes: [L("French territory outside Schengen. French citizens travel on their ID card; other passports need a visa unless their titre de séjour mentions the territory.", "Territoire français hors Schengen. Carte d'identité pour les Français ; les autres passeports ont besoin d'un visa sauf si leur titre mentionne ce territoire.")] },
  MQ: { notes: [L("French territory outside Schengen. French citizens travel on their ID card; other passports need a visa unless their titre de séjour mentions the territory.", "Territoire français hors Schengen. Carte d'identité pour les Français ; les autres passeports ont besoin d'un visa sauf si leur titre mentionne ce territoire.")] },
  PF: {
    notes: [
      L("French territory outside Schengen. French citizens travel on their ID card.", "Territoire français hors Schengen. Carte d'identité pour les Français."),
      L("Other passports usually need a visa from the French consulate or prefecture, valid for French Polynesia. Flights often connect through the US, which needs an ESTA or US visa.", "Les autres passeports ont en général besoin d'un visa valable pour la Polynésie. Les vols passent souvent par les États-Unis : ESTA ou visa américain."),
    ],
  },
  ID: {
    portal: { label: "Indonesia e-Visa on Arrival", url: "https://evisa.imigrasi.go.id/" },
    arrival: { label: "All Indonesia arrival card", url: "https://allindonesia.imigrasi.go.id/", when: L("within 3 days before landing", "dans les 3 jours avant l'arrivée") },
    fee: L("IDR 500,000 (about €28) per person, plus the Bali tourist levy of IDR 150,000", "500 000 IDR (≈ 28 €) par personne, plus la taxe touristique de Bali de 150 000 IDR"),
    time: L("Usually within 1 to 3 days", "En général 1 à 3 jours"),
    passportMonths: 6,
    notes: [L("Apply for the e-VOA online to skip the airport queue. Your passport needs at least one blank page.", "Demandez l'e-VOA en ligne pour éviter la file à l'aéroport. Le passeport doit avoir une page vierge.")],
  },
  TH: {
    portal: { label: "Thai e-Visa", url: "https://www.thaievisa.go.th/" },
    arrival: { label: "Thailand Digital Arrival Card (TDAC)", url: "https://tdac.immigration.go.th/", when: L("within 3 days before landing", "dans les 3 jours avant l'arrivée") },
    passportMonths: 6,
    notes: [
      L("Since 15 September 2026 the visa exemption is 30 days (it was 60).", "Depuis le 15 septembre 2026, l'exemption de visa est de 30 jours (contre 60 auparavant)."),
      L("Passports without the exemption apply for an e-visa on thaievisa.go.th, usually 2 to 3 weeks ahead.", "Les passeports sans exemption demandent un e-visa sur thaievisa.go.th, en général 2 à 3 semaines avant."),
    ],
    frOverride: "30",
  },
  LK: {
    portal: { label: "Sri Lanka ETA", url: "https://eta.gov.lk/" },
    fee: L("Free for French citizens since May 2026 (40 countries); standard fee for other passports", "Gratuite pour les Français depuis mai 2026 (40 pays) ; tarif normal pour les autres passeports"),
    time: L("Usually within 48 hours", "En général sous 48 heures"),
    passportMonths: 6,
    notes: [L("The ETA stays mandatory even when it's free. It covers 30 days from arrival.", "L'ETA reste obligatoire même gratuite. Elle couvre 30 jours après l'arrivée.")],
    frOverride: "eta",
  },
  JP: {
    passportMonths: 0,
    arrival: { label: "Visit Japan Web", url: "https://www.vjw.digital.go.jp/", when: L("before landing, for faster immigration and customs", "avant l'arrivée, pour accélérer immigration et douane") },
    notes: [L("French citizens: no visa for 90 days. Japan plans an online pre-authorisation (JESTA) from 2028.", "Français : sans visa 90 jours. Le Japon prévoit une autorisation en ligne (JESTA) à partir de 2028.")],
  },
  VN: {
    portal: { label: "Vietnam e-Visa", url: "https://evisa.gov.vn/" },
    fee: L("e-visa US$25 single entry", "e-visa 25 $ US une entrée"),
    time: L("3 working days", "3 jours ouvrés"),
    passportMonths: 6,
    notes: [L("French citizens: no visa for 45 days, until at least March 2028. Other passports use the e-visa, valid up to 90 days.", "Français : sans visa 45 jours, au moins jusqu'en mars 2028. Les autres passeports passent par l'e-visa, jusqu'à 90 jours.")],
  },
  KH: {
    portal: { label: "Cambodia e-Visa", url: "https://www.evisa.gov.kh/" },
    arrival: { label: "Cambodia e-Arrival", url: "https://www.arrival.gov.kh/", when: L("within 7 days before landing", "dans les 7 jours avant l'arrivée") },
    fee: L("About US$36", "Environ 36 $ US"),
    time: L("3 working days", "3 jours ouvrés"),
    passportMonths: 6,
    notes: [],
  },
  MY: {
    arrival: { label: "Malaysia Digital Arrival Card (MDAC)", url: "https://imigresen-online.imi.gov.my/mdac/main", when: L("within 3 days before landing", "dans les 3 jours avant l'arrivée") },
    passportMonths: 6,
    notes: [L("French citizens: no visa for 90 days.", "Français : sans visa 90 jours.")],
  },
  PH: {
    arrival: { label: "eTravel Philippines", url: "https://etravel.gov.ph/", when: L("within 72 hours before landing", "dans les 72 heures avant l'arrivée") },
    passportMonths: 6,
    notes: [L("French citizens: no visa for 30 days, with an onward ticket.", "Français : sans visa 30 jours, avec billet de sortie.")],
  },
  TW: {
    arrival: { label: "Taiwan Arrival Card", url: "https://twac.immigration.gov.tw/", when: L("before landing", "avant l'arrivée") },
    passportMonths: 0,
    notes: [L("French citizens: no visa for 90 days.", "Français : sans visa 90 jours.")],
  },
  KR: {
    portal: { label: "K-ETA", url: "https://www.k-eta.go.kr/" },
    arrival: { label: "Korea e-Arrival Card", url: "https://www.e-arrivalcard.go.kr/", when: L("within 3 days before landing", "dans les 3 jours avant l'arrivée") },
    notes: [L("French citizens are exempt from the K-ETA until the end of 2027 and stay 90 days without a visa.", "Les Français sont exemptés de K-ETA jusqu'à fin 2027 et restent 90 jours sans visa.")],
  },
  IN: {
    portal: { label: "Indian e-Visa", url: "https://indianvisaonline.gov.in/evisa/" },
    fee: L("From about US$25 for 30 days (varies by passport and season)", "À partir d'environ 25 $ US pour 30 jours (selon passeport et saison)"),
    time: L("Apply at least 4 days ahead; it can take longer", "Au moins 4 jours avant ; parfois plus"),
    passportMonths: 6,
    notes: [L("Upload a passport scan and a square photo on a white background.", "Téléversez le scan du passeport et une photo carrée sur fond blanc.")],
  },
  TZ: {
    portal: { label: "Tanzania e-Visa", url: "https://visa.immigration.go.tz/" },
    fee: L("US$50 single entry", "50 $ US une entrée"),
    time: L("Up to 10 working days", "Jusqu'à 10 jours ouvrés"),
    passportMonths: 6,
    notes: [
      L("Zanzibar requires its own travel insurance (about US$44) bought on visitzanzibar.go.tz.", "Zanzibar exige sa propre assurance voyage (≈ 44 $ US) à acheter sur visitzanzibar.go.tz."),
      L("A yellow fever certificate is required if you transit more than 12 hours through a risk country (for example Kenya).", "Certificat de fièvre jaune exigé après un transit de plus de 12 h dans un pays à risque (par exemple le Kenya)."),
    ],
  },
  KE: {
    portal: { label: "Kenya eTA", url: "https://etakenya.go.ke/" },
    fee: L("US$30 per person", "30 $ US par personne"),
    time: L("Usually within 3 working days", "En général sous 3 jours ouvrés"),
    passportMonths: 6,
    notes: [L("Every visitor needs an approved eTA before boarding.", "Chaque voyageur doit avoir son eTA approuvée avant l'embarquement.")],
  },
  ZA: { passportMonths: 1, notes: [L("French citizens: no visa for 90 days. The passport needs 2 blank pages.", "Français : sans visa 90 jours. Le passeport doit avoir 2 pages vierges.")] },
  NA: {
    portal: { label: "Namibia e-Visa", url: "https://eservices.mhaiss.gov.na/" },
    fee: L("N$1,600 (about €82) per person", "1 600 N$ (≈ 82 €) par personne"),
    passportMonths: 6,
    notes: [L("Since April 2025 French citizens need a visa: online before travel, or on arrival at Windhoek airport.", "Depuis avril 2025, les Français ont besoin d'un visa : en ligne avant le départ ou à l'arrivée à Windhoek.")],
    frOverride: "e-visa",
  },
  BW: { passportMonths: 6, notes: [L("French citizens: no visa for 90 days. The passport needs 2 blank pages.", "Français : sans visa 90 jours. Le passeport doit avoir 2 pages vierges.")] },
  MX: {
    residentWaiver: true,
    passportMonths: 0,
    notes: [L("People who need a Mexican visa are exempt with a valid residence permit from a Schengen country.", "Les personnes soumises au visa mexicain en sont dispensées avec un titre de séjour valide d'un pays Schengen.")],
  },
  CR: { passportMonths: 0, notes: [L("French citizens: no visa. Return ticket required.", "Français : sans visa. Billet retour exigé.")] },
  PE: { passportMonths: 6, notes: [L("French citizens: no visa for up to 90 days.", "Français : sans visa jusqu'à 90 jours.")] },
  CL: { passportMonths: 0, notes: [L("French citizens: no visa for 90 days.", "Français : sans visa 90 jours.")] },
  CO: {
    arrival: { label: "Check-MIG", url: "https://apps.migracioncolombia.gov.co/pre-registro/", when: L("within 72 hours before landing", "dans les 72 heures avant l'arrivée") },
    passportMonths: 0,
    notes: [L("French citizens: no visa for 90 days.", "Français : sans visa 90 jours.")],
  },
  EC: { passportMonths: 6, notes: [L("French citizens: no visa for 90 days. Galápagos adds a transit card and park fee.", "Français : sans visa 90 jours. Les Galápagos ajoutent une carte de transit et un droit d'entrée au parc.")] },
  LC: { passportMonths: 6, notes: [L("French citizens: no visa for 6 weeks.", "Français : sans visa 6 semaines.")] },
  US: {
    portal: { label: "ESTA (official CBP site)", url: "https://esta.cbp.dhs.gov/" },
    fee: L("US$40 per person (US$40.62 from 16 October 2026)", "40 $ US par personne (40,62 $ US depuis le 16 octobre 2026)"),
    time: L("Usually within 72 hours", "En général sous 72 heures"),
    passportMonths: 0,
    notes: [
      L("French citizens with an electronic passport need an ESTA, valid 2 years.", "Les Français avec passeport électronique ont besoin d'un ESTA, valable 2 ans."),
      L("Passports outside the Visa Waiver Program need a B-2 visa, with an interview at the US embassy in Paris. Waits can be months.", "Les passeports hors programme d'exemption ont besoin d'un visa B-2, avec entretien à l'ambassade à Paris. L'attente peut se compter en mois."),
    ],
  },
  CA: {
    portal: { label: "Canada eTA", url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/eta.html" },
    fee: L("CA$7 per person", "7 $ CA par personne"),
    time: L("Usually minutes, sometimes days", "En général quelques minutes, parfois quelques jours"),
    passportMonths: 0,
    notes: [L("Visitor visas for other passports need biometrics at a VFS centre in Paris.", "Les visas visiteurs des autres passeports exigent des données biométriques dans un centre VFS à Paris.")],
  },
  AU: {
    portal: { label: "Australian ETA app / eVisitor", url: "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/electronic-travel-authority-601" },
    fee: L("eVisitor is free for EU passports", "eVisitor gratuit pour les passeports UE"),
    time: L("Usually within a few days", "En général quelques jours"),
    passportMonths: 0,
    notes: [L("French citizens apply for the free eVisitor (subclass 651) online. Other passports usually need a Visitor visa (subclass 600).", "Les Français demandent l'eVisitor gratuit (sous-classe 651). Les autres passeports ont en général besoin d'un Visitor visa (600).")],
  },
  NZ: {
    portal: { label: "NZeTA", url: "https://www.immigration.govt.nz/new-zealand-visas/visas/visa/nzeta" },
    fee: L("NZ$17 on the app plus NZ$100 tourism levy", "17 NZ$ via l'appli plus 100 NZ$ de taxe touristique"),
    time: L("Allow 72 hours", "Comptez 72 heures"),
    passportMonths: 3,
    notes: [],
  },
  FJ: { passportMonths: 6, notes: [L("French citizens: no visa for 4 months, with a return ticket.", "Français : sans visa 4 mois, avec billet retour.")] },
};

/** Generic how-to per kind of requirement. */
export const STEPS: Record<"easy" | "online" | "arrival" | "hard", { title: Localized; weeks: number }[]> = {
  easy: [
    { title: L("Check the passport or ID card is valid for the whole trip", "Vérifier la validité du passeport ou de la carte pour tout le séjour"), weeks: 12 },
    { title: L("Fill in any arrival card online", "Remplir la carte d'arrivée en ligne si elle existe"), weeks: 0 },
  ],
  online: [
    { title: L("Check passport validity and blank pages", "Vérifier la validité du passeport et les pages vierges"), weeks: 12 },
    { title: L("Apply online on the official site only", "Faire la demande en ligne, uniquement sur le site officiel"), weeks: 6 },
    { title: L("Print or save the approval", "Imprimer ou enregistrer l'autorisation"), weeks: 4 },
    { title: L("Fill in any arrival card", "Remplir la carte d'arrivée"), weeks: 0 },
  ],
  arrival: [
    { title: L("Check passport validity and blank pages", "Vérifier la validité du passeport et les pages vierges"), weeks: 12 },
    { title: L("Pre-register online when possible to skip the queue", "Se pré-enregistrer en ligne quand c'est possible"), weeks: 2 },
    { title: L("Carry the fee in cash or card, return ticket and hotel proof", "Prévoir les frais, billet retour et réservation d'hôtel"), weeks: 1 },
    { title: L("Pay and get the stamp at the airport", "Payer et obtenir le tampon à l'aéroport"), weeks: 0 },
  ],
  hard: [
    { title: L("Check passport validity: at least 6 months, 2 blank pages", "Vérifier le passeport : au moins 6 mois et 2 pages vierges"), weeks: 16 },
    { title: L("Book flights and hotels you can cancel, needed for the file", "Réserver vols et hôtels annulables, exigés pour le dossier"), weeks: 13 },
    { title: L("Gather documents and book the appointment", "Réunir les pièces et prendre rendez-vous"), weeks: 12 },
    { title: L("Submit the application and biometrics", "Déposer le dossier et les empreintes"), weeks: 10 },
    { title: L("Collect the passport with the visa", "Récupérer le passeport avec le visa"), weeks: 4 },
  ],
};

export interface DocItem { key: string; label: Localized; who: "all" | "nonEU" | "visa" }

export const DOCS: DocItem[] = [
  { key: "passport", label: L("Passport, valid long enough", "Passeport en cours de validité suffisante"), who: "all" },
  { key: "titre", label: L("French titre de séjour, valid on return", "Titre de séjour français, valide au retour"), who: "nonEU" },
  { key: "return", label: L("Return or onward flight booking", "Réservation du vol retour"), who: "all" },
  { key: "stay", label: L("Hotel bookings for every night", "Réservations d'hôtel pour chaque nuit"), who: "all" },
  { key: "insurance", label: L("Travel insurance certificate", "Attestation d'assurance voyage"), who: "all" },
  { key: "photo", label: L("Recent ID photo (digital and printed)", "Photo d'identité récente (numérique et papier)"), who: "visa" },
  { key: "funds", label: L("Bank statements, last 3 months", "Relevés bancaires des 3 derniers mois"), who: "visa" },
  { key: "work", label: L("Employer letter or proof of leave", "Attestation employeur ou de congés"), who: "visa" },
  { key: "marriage", label: L("Marriage certificate (handy if names differ)", "Acte de mariage (utile si les noms diffèrent)"), who: "all" },
];
