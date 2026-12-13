import type { IconName } from "@/components/Icon";

type L = { en: string; fr: string };
export interface Guide {
  id: string;
  icon: IconName;
  stage: "dream" | "narrow" | "choose" | "plan" | "ready";
  minutes: number;
  title: L;
  summary: L;
  sections: { h: L; p: L[] }[];
  sources?: { label: string; url: string }[];
}

/**
 * The how-to library. Rules that change (fees, launch dates) are never
 * hard-coded here: each guide links the official page to check.
 */
export const GUIDES: Guide[] = [
  {
    id: "timeline",
    icon: "calendar",
    stage: "dream",
    minutes: 4,
    title: { en: "What to book when", fr: "Quoi réserver, et quand" },
    summary: { en: "A month-by-month countdown from first ideas to boarding", fr: "Le compte à rebours mois par mois, des premières idées à l'embarquement" },
    sections: [
      {
        h: { en: "9 to 12 months before", fr: "9 à 12 mois avant" },
        p: [
          { en: "Agree on the shape of the trip: how long, roughly how much, beach or adventure, one place or two. Shortlist three to five destinations and check the weather for your exact dates.", fr: "Mettez-vous d'accord sur la forme du voyage : la durée, le budget à peu près, plage ou aventure, une ou deux étapes. Gardez trois à cinq destinations et vérifiez la météo à vos dates exactes." },
          { en: "Check passports now. Many countries want six months of validity after your return, and renewals take weeks in spring.", fr: "Vérifiez les passeports dès maintenant. Beaucoup de pays exigent six mois de validité après le retour, et les renouvellements prennent des semaines au printemps." },
        ],
      },
      {
        h: { en: "6 to 9 months before", fr: "6 à 9 mois avant" },
        p: [
          { en: "Lock the destination and the dates, then book long-haul flights: summer fares from Paris rise steadily. Book the one or two stays that make the trip (the overwater villa, the safari camp) because the best rooms go first.", fr: "Validez la destination et les dates, puis réservez les vols long-courriers : les prix de l'été depuis Paris montent régulièrement. Réservez les un ou deux hébergements qui font le voyage (la villa sur pilotis, le camp de safari) car les plus belles chambres partent en premier." },
          { en: "Prefer flexible or free-cancellation rates while plans can still move.", fr: "Privilégiez les tarifs flexibles ou annulables tant que les plans peuvent encore bouger." },
        ],
      },
      {
        h: { en: "3 to 6 months before", fr: "3 à 6 mois avant" },
        p: [
          { en: "Book the rest of the stays, internal flights and transfers. Apply for visas or e-visas that need time, and look at vaccinations with your doctor.", fr: "Réservez le reste des hébergements, les vols intérieurs et les transferts. Faites les demandes de visa qui prennent du temps et voyez les vaccins avec votre médecin." },
          { en: "Take travel insurance as soon as the first big payment is made: cancellation cover only protects what is booked after you are covered.", fr: "Prenez l'assurance voyage dès le premier gros paiement : la garantie annulation ne couvre que ce qui est réservé après la souscription." },
        ],
      },
      {
        h: { en: "1 to 3 months before", fr: "1 à 3 mois avant" },
        p: [
          { en: "Reserve the special things: the tasting menu, the sunset sail, the spa day. Apply for online authorisations (ESTA, ETA, eTA) that take a few days. Tell every hotel it is your honeymoon.", fr: "Réservez les moments spéciaux : le menu dégustation, la sortie en voilier au coucher du soleil, le spa. Faites les autorisations en ligne (ESTA, ETA, AVE) qui prennent quelques jours. Prévenez chaque hôtel que c'est votre lune de miel." },
        ],
      },
      {
        h: { en: "The last two weeks", fr: "Les deux dernières semaines" },
        p: [
          { en: "Check in online, download offline maps and every booking, set up an eSIM, order some local currency if useful, and pack the day before the wedding so the morning after is easy.", fr: "Enregistrez-vous en ligne, téléchargez les cartes hors ligne et toutes les réservations, installez une eSIM, prenez un peu de devises si utile, et faites la valise avant le mariage pour que le lendemain soit facile." },
        ],
      },
    ],
  },
  {
    id: "names-and-tickets",
    icon: "passport",
    stage: "plan",
    minutes: 2,
    title: { en: "Names on tickets after the wedding", fr: "Les noms sur les billets après le mariage" },
    summary: { en: "Book in the exact name printed on the passport you will travel with", fr: "Réservez au nom exact du passeport avec lequel vous voyagerez" },
    sections: [
      {
        h: { en: "The rule", fr: "La règle" },
        p: [
          { en: "Airlines and border police compare the ticket with the passport, letter by letter. If a passport will not be renewed before the trip, book in the name that is on it today, even if you plan to use a married name later.", fr: "Les compagnies et la police aux frontières comparent le billet au passeport, lettre par lettre. Si un passeport n'est pas renouvelé avant le départ, réservez au nom qui y figure aujourd'hui, même si vous comptez utiliser un nom d'usage plus tard." },
          { en: "In France, marriage does not change anyone's legal name. A married name (nom d'usage) is optional and only appears on a passport if you ask for it at renewal.", fr: "En France, le mariage ne change le nom légal de personne. Le nom d'usage est facultatif et n'apparaît sur un passeport que si vous le demandez au renouvellement." },
        ],
      },
      {
        h: { en: "Honeymoon perks", fr: "Les attentions « lune de miel »" },
        p: [
          { en: "Hotels often ask for proof of the wedding for honeymoon offers. A photo of the livret de famille or the marriage certificate on your phone is usually enough.", fr: "Les hôtels demandent souvent une preuve du mariage pour les offres lune de miel. Une photo du livret de famille ou de l'acte de mariage sur le téléphone suffit en général." },
        ],
      },
    ],
    sources: [{ label: "Service-Public: nom d'usage", url: "https://www.service-public.fr/particuliers/vosdroits/F10276" }],
  },
  {
    id: "entry-rules",
    icon: "shield",
    stage: "narrow",
    minutes: 5,
    title: { en: "Visas, ETAs and the titre de séjour", fr: "Visas, autorisations et titre de séjour" },
    summary: { en: "How entry rules work for a couple with different passports living in France", fr: "Les règles d'entrée pour un couple aux passeports différents qui vit en France" },
    sections: [
      {
        h: { en: "The stricter passport decides", fr: "C'est le passeport le plus strict qui décide" },
        p: [
          { en: "You travel together, so plan around whichever of you has the harder rule for a country. The app shows both, and a visa never removes a destination: it becomes a task with a lead time on your trip board.", fr: "Vous voyagez ensemble : prévoyez selon celui de vous deux qui a la règle la plus stricte. L'appli montre les deux, et un visa n'élimine jamais une destination : il devient une tâche avec un délai sur votre tableau." },
        ],
      },
      {
        h: { en: "Inside Schengen with a titre de séjour", fr: "Dans Schengen avec un titre de séjour" },
        p: [
          { en: "A valid French residence permit plus a passport lets its holder visit other Schengen countries for up to 90 days in any 180 without a visa. A récépissé does not always count for travel: check before booking if a renewal is in progress.", fr: "Un titre de séjour français valide et un passeport permettent de séjourner dans les autres pays Schengen jusqu'à 90 jours sur 180, sans visa. Un récépissé ne vaut pas toujours pour voyager : vérifiez avant de réserver si un renouvellement est en cours." },
          { en: "French overseas territories (Réunion, Guadeloupe, Martinique, Polynesia) are outside Schengen: a titre de séjour does not automatically open them. Check the overseas entry rules for the non-EU passport.", fr: "Les territoires d'outre-mer (Réunion, Guadeloupe, Martinique, Polynésie) sont hors Schengen : le titre de séjour n'y donne pas accès automatiquement. Vérifiez les règles d'entrée outre-mer pour le passeport non européen." },
        ],
      },
      {
        h: { en: "Online authorisations", fr: "Les autorisations en ligne" },
        p: [
          { en: "Many visa-free countries now want a short online form before you fly: ESTA for the United States, the ETA for the United Kingdom, eTA for Canada, NZeTA for New Zealand and the ETA for Australia. They take minutes to a few days and cost a small fee. Use only the official sites: lookalike agencies charge much more.", fr: "Beaucoup de pays sans visa demandent un formulaire en ligne avant le vol : ESTA pour les États-Unis, ETA pour le Royaume-Uni, AVE pour le Canada, NZeTA pour la Nouvelle-Zélande, ETA pour l'Australie. Comptez de quelques minutes à quelques jours et un petit montant. Passez uniquement par les sites officiels : les agences copies facturent beaucoup plus." },
          { en: "The EU's own ETIAS for visa-exempt visitors has been postponed several times. It never applies to EU citizens or to holders of a valid titre de séjour.", fr: "L'ETIAS européen pour les visiteurs exemptés de visa a été repoussé plusieurs fois. Il ne concerne jamais les citoyens européens ni les titulaires d'un titre de séjour valide." },
        ],
      },
    ],
    sources: [
      { label: "France Diplomatie: Conseils aux voyageurs", url: "https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs/" },
      { label: "ESTA (official)", url: "https://esta.cbp.dhs.gov/" },
      { label: "UK ETA (official)", url: "https://www.gov.uk/guidance/apply-for-an-electronic-travel-authorisation-eta" },
      { label: "ETIAS (official)", url: "https://travel-europe.europa.eu/etias_en" },
    ],
  },
  {
    id: "july-weather",
    icon: "sun",
    stage: "dream",
    minutes: 3,
    title: { en: "Where's good in July and August", fr: "Où partir en juillet et en août" },
    summary: { en: "Monsoons, hurricanes and heatwaves: the summer map of the world", fr: "Moussons, cyclones et canicules : la carte du monde en été" },
    sections: [
      {
        h: { en: "Great in summer", fr: "Parfait en été" },
        p: [
          { en: "Northern Europe and the Alps at their best, the Mediterranean (hot and busy in August), Japan's north, Canada, the safari parks of East and Southern Africa (dry season), Polynesia, Fiji, Bali and the east coast of Sri Lanka.", fr: "L'Europe du Nord et les Alpes à leur meilleur, la Méditerranée (chaude et fréquentée en août), le nord du Japon, le Canada, les parcs de safari d'Afrique de l'Est et australe (saison sèche), la Polynésie, Fidji, Bali et la côte est du Sri Lanka." },
        ],
      },
      {
        h: { en: "Think twice", fr: "À réfléchir" },
        p: [
          { en: "The Maldives, Thailand's Andaman coast, India and most of Southeast Asia get the southwest monsoon. The Caribbean and Mexico are in hurricane season from June, with the peak in September. The Gulf and Egypt are extremely hot.", fr: "Les Maldives, la côte d'Andaman en Thaïlande, l'Inde et une bonne partie de l'Asie du Sud-Est sont sous la mousson. Les Caraïbes et le Mexique sont en saison cyclonique dès juin, avec un pic en septembre. Le Golfe et l'Égypte sont brûlants." },
          { en: "None of these is a no: monsoon often means a short daily downpour and far lower prices. Each destination page shows the real rain and temperatures from the last three years.", fr: "Rien d'interdit : la mousson, c'est souvent une averse par jour et des prix bien plus bas. Chaque fiche montre les vraies pluies et températures des trois dernières années." },
        ],
      },
    ],
  },
  {
    id: "budget",
    icon: "wallet",
    stage: "narrow",
    minutes: 4,
    title: { en: "Building a honeymoon budget", fr: "Construire le budget" },
    summary: { en: "Where the money goes, and how to make it go further", fr: "Où part l'argent, et comment le faire durer" },
    sections: [
      {
        h: { en: "The usual split", fr: "La répartition habituelle" },
        p: [
          { en: "For a long-haul honeymoon, flights are often 20 to 30 percent, stays 40 to 50 percent, and food, activities and transport the rest. Keep 10 percent aside for surprises and treats.", fr: "Pour un long-courrier, les vols pèsent souvent 20 à 30 %, l'hébergement 40 à 50 %, et les repas, activités et transports le reste. Gardez 10 % de côté pour les imprévus et les folies." },
        ],
      },
      {
        h: { en: "Make it go further", fr: "Le faire durer" },
        p: [
          { en: "Mix: two nights somewhere unforgettable and the rest somewhere simply lovely. Travel just outside peak weeks. Half-board in remote resorts often saves more than it costs. Pay in local currency with a card without foreign fees.", fr: "Mélangez : deux nuits dans un lieu inoubliable et le reste dans un lieu simplement charmant. Décalez-vous des semaines de pointe. La demi-pension dans les resorts isolés fait souvent économiser. Payez en devise locale avec une carte sans frais à l'étranger." },
          { en: "A honeymoon fund (cagnotte) on the wedding list is common in France: guests love paying for a specific experience. Your trip board can show each item's cost to share.", fr: "La cagnotte lune de miel sur la liste de mariage est courante : les invités adorent offrir une expérience précise. Le tableau du voyage montre le coût de chaque élément à partager." },
        ],
      },
    ],
  },
  {
    id: "flights",
    icon: "plane",
    stage: "plan",
    minutes: 4,
    title: { en: "Booking flights well", fr: "Bien réserver ses vols" },
    summary: { en: "Direct or not, when to buy, open-jaw tickets and seats", fr: "Direct ou non, quand acheter, billets multi-destinations et sièges" },
    sections: [
      {
        h: { en: "Search wide, book direct", fr: "Chercher large, réserver en direct" },
        p: [
          { en: "Compare on Google Flights or a similar search, then book on the airline's own site: changes and problems are much easier to fix. Check both Paris airports.", fr: "Comparez sur Google Flights ou équivalent, puis réservez sur le site de la compagnie : changements et soucis se règlent bien plus facilement. Regardez les deux aéroports parisiens." },
          { en: "For two-stop trips, an open-jaw ticket (into one city, home from another) saves a backtrack.", fr: "Pour un voyage en deux étapes, un billet « open-jaw » (arrivée dans une ville, retour d'une autre) évite de revenir sur ses pas." },
        ],
      },
      {
        h: { en: "Comfort on long flights", fr: "Le confort en long-courrier" },
        p: [
          { en: "On night flights, choose two seats together on a side pair if the plane has one. Premium economy is often the best value upgrade for a 10-hour flight. Keep a change of clothes in the cabin bag.", fr: "En vol de nuit, choisissez deux sièges côte à côte sur une paire latérale si l'avion en a. La premium economy est souvent le meilleur surclassement pour 10 heures de vol. Gardez une tenue de rechange en cabine." },
        ],
      },
    ],
  },
  {
    id: "stays",
    icon: "bed",
    stage: "plan",
    minutes: 3,
    title: { en: "Choosing where to stay", fr: "Choisir où dormir" },
    summary: { en: "Reading reviews, picking rooms and cancellation terms", fr: "Lire les avis, choisir la chambre et les conditions d'annulation" },
    sections: [
      {
        h: { en: "How to read reviews", fr: "Comment lire les avis" },
        p: [
          { en: "Read the most recent three-star reviews: they tell you what is really wrong. Look for couples' reviews, noise, and whether photos match the room category you are booking.", fr: "Lisez les avis trois étoiles les plus récents : ils disent ce qui cloche vraiment. Cherchez les avis de couples, le bruit, et si les photos correspondent à la catégorie de chambre réservée." },
        ],
      },
      {
        h: { en: "Ask, don't hope", fr: "Demander plutôt qu'espérer" },
        p: [
          { en: "Email after booking: say it is your honeymoon, ask for a quiet room with the view, and mention arrival time. Many places upgrade or add a gesture when asked kindly.", fr: "Écrivez après la réservation : dites que c'est votre lune de miel, demandez une chambre calme avec vue, et indiquez l'heure d'arrivée. Beaucoup d'établissements surclassent ou ajoutent une attention si on le demande gentiment." },
        ],
      },
    ],
  },
  {
    id: "insurance-health",
    icon: "shield",
    stage: "plan",
    minutes: 3,
    title: { en: "Insurance and health", fr: "Assurance et santé" },
    summary: { en: "What your bank card covers, the EHIC card, vaccinations and jet lag", fr: "Ce que couvre la carte bancaire, la CEAM, les vaccins et le décalage" },
    sections: [
      {
        h: { en: "Insurance", fr: "Assurance" },
        p: [
          { en: "Premium bank cards often include travel insurance if the trip is paid with them. Check the limits for medical costs abroad and cancellation, and buy separate cover if the trip is expensive or far away.", fr: "Les cartes bancaires haut de gamme incluent souvent une assurance si le voyage est payé avec. Vérifiez les plafonds des frais médicaux à l'étranger et de l'annulation, et prenez une assurance à part si le voyage est cher ou lointain." },
          { en: "Inside Europe, order the free European Health Insurance Card (CEAM) from Ameli two weeks before.", fr: "En Europe, commandez la carte européenne d'assurance maladie (CEAM) sur Ameli deux semaines avant." },
        ],
      },
      {
        h: { en: "Health", fr: "Santé" },
        p: [
          { en: "See a doctor or a travel vaccination centre six to eight weeks before a tropical trip. Jet lag eases if you get daylight at your destination's morning and stay up until local bedtime the first night.", fr: "Voyez un médecin ou un centre de vaccinations internationales six à huit semaines avant un voyage tropical. Le décalage passe mieux avec la lumière du matin sur place et en tenant jusqu'au coucher local le premier soir." },
        ],
      },
    ],
    sources: [{ label: "Ameli: carte européenne d'assurance maladie", url: "https://www.ameli.fr/assure/droits-demarches/europe-international/protection-sociale-europe/carte-europeenne-d-assurance-maladie-ceam" }],
  },
  {
    id: "two-stops",
    icon: "route",
    stage: "choose",
    minutes: 2,
    title: { en: "One place or two?", fr: "Une étape ou deux ?" },
    summary: { en: "How to combine destinations without spending the trip in transit", fr: "Combiner des destinations sans passer le voyage en transit" },
    sections: [
      {
        h: { en: "The rule of four nights", fr: "La règle des quatre nuits" },
        p: [
          { en: "Each move costs about half a day. Aim for at least four nights per stop, and finish with the most relaxing place: city or adventure first, beach last.", fr: "Chaque déplacement coûte environ une demi-journée. Visez au moins quatre nuits par étape, et finissez par le plus reposant : ville ou aventure d'abord, plage en dernier." },
          { en: "Classic pairs: Tokyo and Kyoto, safari and Zanzibar, Lisbon and the Azores, Bali and the Gilis, New York and the Caribbean.", fr: "Les duos classiques : Tokyo et Kyoto, safari et Zanzibar, Lisbonne et les Açores, Bali et les Gili, New York et les Caraïbes." },
        ],
      },
    ],
  },
  {
    id: "money-phone",
    icon: "euro",
    stage: "ready",
    minutes: 2,
    title: { en: "Money and phones abroad", fr: "Argent et téléphone à l'étranger" },
    summary: { en: "Cards, cash, eSIMs and roaming", fr: "Cartes, espèces, eSIM et itinérance" },
    sections: [
      {
        h: { en: "Money", fr: "L'argent" },
        p: [
          { en: "Bring two cards from different networks, kept in different places. When a terminal asks, always pay in the local currency, never in euros: the conversion it offers is worse.", fr: "Prenez deux cartes de réseaux différents, rangées séparément. Quand un terminal demande, payez toujours en devise locale, jamais en euros : sa conversion est moins bonne." },
        ],
      },
      {
        h: { en: "Phone", fr: "Le téléphone" },
        p: [
          { en: "Inside the EU, French plans work like at home. Elsewhere, a travel eSIM bought before leaving is usually far cheaper than roaming. Download offline maps for every stop.", fr: "Dans l'UE, les forfaits français marchent comme à la maison. Ailleurs, une eSIM de voyage achetée avant le départ coûte en général bien moins que l'itinérance. Téléchargez les cartes hors ligne de chaque étape." },
        ],
      },
    ],
  },
  {
    id: "after-the-wedding",
    icon: "ring",
    stage: "dream",
    minutes: 2,
    title: { en: "Leaving right after the wedding?", fr: "Partir juste après le mariage ?" },
    summary: { en: "Straight away, a few days later, or a mini-moon first", fr: "Tout de suite, quelques jours après, ou une mini-lune de miel d'abord" },
    sections: [
      {
        h: { en: "Give yourselves a buffer", fr: "Prévoir une marge" },
        p: [
          { en: "Most couples leave two to four days after the wedding: time to sleep, return suits, open gifts and see family who travelled. If you leave the next day, choose a short first flight and a first stay with nothing to do.", fr: "La plupart des couples partent deux à quatre jours après le mariage : le temps de dormir, rendre les costumes, ouvrir les cadeaux et voir la famille venue de loin. Pour partir le lendemain, choisissez un premier vol court et une première étape sans rien à faire." },
        ],
      },
    ],
  },
  {
    id: "packing",
    icon: "suitcase",
    stage: "ready",
    minutes: 2,
    title: { en: "Packing without stress", fr: "Faire la valise sans stress" },
    summary: { en: "What really matters, and what the packing list in Plan already covers", fr: "Ce qui compte vraiment, et ce que couvre déjà la liste de valise" },
    sections: [
      {
        h: { en: "The non-negotiables", fr: "L'indispensable" },
        p: [
          { en: "Passports, cards, phone and chargers, any medicine and glasses go in the cabin bag. Everything else can be bought there. The packing list in Plan adapts to your destination's weather.", fr: "Passeports, cartes, téléphone et chargeurs, médicaments et lunettes vont en cabine. Tout le reste s'achète sur place. La liste de valise de l'onglet Organiser s'adapte à la météo de votre destination." },
        ],
      },
    ],
  },
];

export const GUIDE_BY_ID = Object.fromEntries(GUIDES.map((g) => [g.id, g]));
