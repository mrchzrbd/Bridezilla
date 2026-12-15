import type { Destination, Region, Vibe } from "./types";

/**
 * The wide catalogue. Compact rows, expanded below. Each row:
 * id, name, country, ISO2, region, lat, lon, vibes, best months, ok months,
 * door-to-door hours from Paris, direct flight (1/0), hours vs Paris in July,
 * daily spend for two [budget, mid, luxury] EUR, return fare per person [low, high],
 * ideal nights [min, max], currency, tagline EN, tagline FR, Wikipedia photo page, Wikivoyage page.
 * Costs are editorial estimates; weather, places, photos, rates and visas are live.
 */
type Row = [
  string, string, string, string, Region, number, number, string, string, string,
  number, 0 | 1, number, [number, number, number], [number, number], [number, number], string,
  string, string, string, string,
];

const ROWS: Row[] = [
  // ---- Mediterranean ----
  ["cinque-terre", "Cinque Terre", "Italy", "IT", "Mediterranean", 44.127, 9.711, "romance5 food4 beach3 culture3 nature3", "5,6,9", "4,7,8,10", 3.5, 1, 0, [150, 320, 800], [90, 250], [3, 6], "EUR", "Five pastel villages clinging to cliffs above the sea", "Cinq villages pastel accrochés aux falaises", "Vernazza", "Cinque Terre"],
  ["venice", "Venice", "Italy", "IT", "Mediterranean", 45.438, 12.335, "romance5 culture5 city4 food4", "4,5,9,10", "3,6,11", 1.7, 1, 0, [180, 400, 1100], [80, 220], [3, 5], "EUR", "Canals, palazzi and gondolas at golden hour", "Canaux, palais et gondoles à l'heure dorée", "Grand Canal (Venice)", "Venice"],
  ["rome", "Rome", "Italy", "IT", "Mediterranean", 41.902, 12.496, "city5 culture5 food5 romance4 nightlife3", "4,5,10", "3,6,9,11", 2.1, 1, 0, [160, 350, 1000], [80, 250], [3, 6], "EUR", "Three thousand years of beauty, and the best pasta of your life", "Trois mille ans de beauté et les meilleures pâtes de votre vie", "Trevi Fountain", "Rome"],
  ["sardinia", "Sardinia", "Italy", "IT", "Mediterranean", 40.12, 9.01, "beach5 nature4 food4 romance3 adventure3", "6,9", "5,7,8,10", 1.7, 1, 0, [150, 350, 1100], [90, 300], [7, 12], "EUR", "Caribbean-clear coves and wild granite coast", "Criques transparentes et côte sauvage de granit", "Cala Goloritzé", "Sardinia"],
  ["french-riviera", "Côte d'Azur", "France", "FR", "Mediterranean", 43.703, 7.266, "beach4 romance4 food4 city3 nightlife3", "6,9", "5,7,8,10", 1.5, 1, 0, [180, 400, 1300], [60, 200], [4, 8], "EUR", "Perched villages, glamour and the bluest water in France", "Villages perchés, glamour et la mer la plus bleue de France", "Èze", "French Riviera"],
  ["provence", "Provence & Luberon", "France", "FR", "Western Europe", 43.84, 5.25, "food5 romance4 culture4 nature3 wellness3", "6,7,9", "5,8,10", 3, 1, 0, [150, 330, 900], [40, 120], [5, 9], "EUR", "Lavender fields, markets and long lunches under plane trees", "Lavande, marchés et longs déjeuners sous les platanes", "Gordes", "Luberon"],
  ["barcelona", "Barcelona", "Spain", "ES", "Mediterranean", 41.389, 2.17, "city5 food5 nightlife5 culture4 beach3", "5,6,9,10", "4,7,8", 1.8, 1, 0, [150, 330, 900], [60, 200], [3, 5], "EUR", "Gaudí, tapas and the beach in one city", "Gaudí, tapas et la plage dans une même ville", "Sagrada Família", "Barcelona"],
  ["ibiza-formentera", "Ibiza & Formentera", "Spain", "ES", "Mediterranean", 38.73, 1.43, "beach5 nightlife5 wellness3 romance3", "6,9", "5,7,8,10", 2, 1, 0, [200, 450, 1400], [80, 260], [5, 9], "EUR", "Turquoise Formentera days, Ibiza sunsets and nights", "Journées turquoise à Formentera, couchers de soleil à Ibiza", "Formentera", "Formentera"],
  ["menorca", "Menorca", "Spain", "ES", "Mediterranean", 39.95, 4.1, "beach5 nature4 romance4 remote3", "6,9", "5,7,8,10", 2, 1, 0, [150, 320, 900], [90, 260], [5, 9], "EUR", "The calm Balearic: hidden coves and pine forests", "Les Baléares au calme : criques cachées et pinèdes", "Menorca", "Menorca"],
  ["malta", "Malta & Gozo", "Malta", "MT", "Mediterranean", 35.899, 14.514, "culture4 beach3 city3 nightlife3 food3", "5,6,9,10", "4,7,8", 2.7, 1, 0, [130, 280, 700], [80, 250], [4, 7], "EUR", "Honey-stone cities, knights' history and deep-blue diving", "Villes de pierre dorée, histoire des chevaliers et plongée", "Valletta", "Malta"],
  ["crete", "Crete", "Greece", "GR", "Mediterranean", 35.24, 24.81, "beach5 food5 culture4 nature4 adventure3", "5,6,9,10", "4,7,8", 3.5, 1, 1, [130, 300, 900], [130, 350], [7, 12], "EUR", "Pink-sand lagoons, gorges and Greece's best food", "Lagons de sable rose, gorges et la meilleure cuisine grecque", "Balos", "Crete"],
  ["milos", "Milos", "Greece", "GR", "Mediterranean", 36.7, 24.43, "beach5 romance5 remote3 food3", "6,9", "5,7,8,10", 4.5, 0, 1, [150, 320, 900], [150, 400], [4, 7], "EUR", "Lunar white rocks and 70 beaches, without Santorini's crowds", "Roches lunaires et 70 plages, sans la foule de Santorin", "Sarakiniko", "Milos"],
  ["paros-naxos", "Paros & Naxos", "Greece", "GR", "Mediterranean", 37.08, 25.15, "beach5 food4 culture3 nightlife3", "6,9", "5,7,8,10", 4, 0, 1, [130, 280, 800], [150, 400], [6, 10], "EUR", "Classic Cycladic villages and long sandy beaches", "Villages cycladiques et longues plages de sable", "Paros", "Paros"],
  ["peloponnese", "Peloponnese", "Greece", "GR", "Mediterranean", 37.5, 22.4, "culture5 beach4 food4 remote3", "5,6,9,10", "4,7,8", 3.5, 1, 1, [110, 250, 700], [100, 300], [7, 12], "EUR", "Ancient sites, fortress towns and empty beaches", "Sites antiques, citadelles et plages désertes", "Monemvasia", "Peloponnese"],
  ["kotor", "Bay of Kotor", "Montenegro", "ME", "Mediterranean", 42.424, 18.771, "nature4 culture4 romance4 beach3", "5,6,9", "4,7,8,10", 2.5, 1, 0, [110, 250, 800], [120, 300], [4, 7], "EUR", "A fjord-like bay ringed by medieval towns", "Une baie digne d'un fjord bordée de villes médiévales", "Bay of Kotor", "Kotor"],
  ["albania", "Albanian Riviera", "Albania", "AL", "Mediterranean", 39.92, 19.94, "beach5 nature4 food3 remote3", "6,9", "5,7,8,10", 2.7, 1, 0, [80, 180, 500], [120, 300], [6, 10], "ALL", "Ionian turquoise at half the price of Greece", "Le turquoise ionien à moitié prix", "Ksamil", "Albanian Riviera"],
  ["istanbul", "Istanbul & Cappadocia", "Türkiye", "TR", "Mediterranean", 41.008, 28.978, "city5 culture5 food5 romance4 adventure3", "5,6,9,10", "4,7,8", 3.3, 1, 1, [100, 240, 800], [120, 350], [6, 10], "TRY", "Bazaars and Bosphorus, then balloons at sunrise", "Bazars et Bosphore, puis montgolfières à l'aube", "Hagia Sophia", "Istanbul"],
  ["lycian-coast", "Turquoise Coast", "Türkiye", "TR", "Mediterranean", 36.55, 29.12, "beach4 nature4 culture3 adventure3", "6,9", "5,7,8,10", 4, 1, 1, [100, 230, 700], [150, 350], [7, 10], "TRY", "Blue lagoons, gulet cruises and ancient ruins by the sea", "Lagons bleus, croisières en goélette et ruines antiques", "Ölüdeniz", "Fethiye"],
  // ---- Western Europe ----
  ["basque-country", "Basque Coast", "Spain", "ES", "Western Europe", 43.318, -1.981, "food5 beach4 city3 nature3", "6,9", "5,7,8,10", 1.5, 1, 0, [150, 320, 900], [70, 200], [4, 8], "EUR", "Pintxos bars, surf beaches and green hills", "Bars à pintxos, plages de surf et collines vertes", "San Sebastián", "San Sebastián"],
  ["porto-douro", "Porto & the Douro", "Portugal", "PT", "Western Europe", 41.15, -8.61, "food5 romance4 culture4 city4 nature3", "5,6,9,10", "4,7,8", 2.2, 1, -1, [130, 280, 750], [70, 220], [4, 7], "EUR", "Port cellars, azulejos and terraced vineyards", "Caves de porto, azulejos et vignes en terrasses", "Porto", "Porto"],
  ["algarve", "Algarve", "Portugal", "PT", "Western Europe", 37.09, -8.25, "beach5 nature3 food3 adventure3", "5,6,9,10", "4,7,8", 2.5, 1, -1, [130, 300, 900], [80, 250], [5, 9], "EUR", "Golden cliffs, sea caves and grilled fish", "Falaises dorées, grottes marines et poisson grillé", "Ponta da Piedade", "Algarve"],
  ["alentejo", "Alentejo & Comporta", "Portugal", "PT", "Western Europe", 38.38, -8.78, "beach4 remote4 romance4 food4 wellness3", "5,6,9", "4,7,8,10", 2.5, 1, -1, [150, 350, 1000], [70, 220], [5, 8], "EUR", "Slow Portugal: rice fields, dunes and design hideaways", "Le Portugal lent : rizières, dunes et refuges design", "Alentejo", "Alentejo"],
  ["scotland", "Scottish Highlands", "United Kingdom", "GB", "Western Europe", 57.27, -5.51, "nature5 remote4 mountain4 culture3 adventure3", "5,6,9", "7,8", 2, 1, -1, [140, 300, 800], [80, 250], [7, 10], "GBP", "Castles, lochs and whisky by the fire", "Châteaux, lochs et whisky au coin du feu", "Eilean Donan", "Scottish Highlands"],
  ["ireland-west", "Wild Atlantic Way", "Ireland", "IE", "Western Europe", 52.97, -9.43, "nature5 culture3 food3 remote3 adventure3", "5,6,9", "7,8", 2, 1, -1, [130, 280, 700], [80, 250], [7, 10], "EUR", "Cliffs, pubs with live music and endless green", "Falaises, pubs en musique et vert à perte de vue", "Cliffs of Moher", "County Clare"],
  ["vienna", "Vienna", "Austria", "AT", "Western Europe", 48.208, 16.373, "city5 culture5 food4 romance3", "5,6,9", "4,7,8,10", 2, 1, 0, [150, 320, 900], [80, 250], [3, 5], "EUR", "Palaces, coffee houses and opera nights", "Palais, cafés viennois et soirées à l'opéra", "Schönbrunn Palace", "Vienna"],
  ["budapest", "Budapest", "Hungary", "HU", "Western Europe", 47.497, 19.04, "city4 culture4 nightlife4 wellness4 food3", "5,6,9", "4,7,8,10", 2.2, 1, 0, [110, 230, 650], [80, 250], [3, 5], "HUF", "Thermal baths, ruin bars and the Danube at night", "Bains thermaux, bars en ruine et le Danube la nuit", "Hungarian Parliament Building", "Budapest"],
  // ---- Alps ----
  ["slovenia", "Lake Bled & Julian Alps", "Slovenia", "SI", "Alps", 46.363, 14.094, "mountain5 nature5 romance4 adventure3", "6,9", "5,7,8,10", 1.8, 1, 0, [120, 260, 700], [120, 300], [4, 7], "EUR", "A fairytale island church and emerald rivers", "Une église sur une île de conte et des rivières émeraude", "Lake Bled", "Bled"],
  ["hallstatt", "Austrian Lakes", "Austria", "AT", "Alps", 47.562, 13.649, "mountain5 nature4 romance4 culture3", "6,7,8,9", "5,10", 3.5, 0, 0, [150, 320, 800], [120, 300], [3, 6], "EUR", "Alpine lakes, chalets and Sound of Music scenery", "Lacs alpins, chalets et paysages de carte postale", "Hallstatt", "Salzkammergut"],
  ["chamonix", "Chamonix & Mont Blanc", "France", "FR", "Alps", 45.924, 6.869, "mountain5 adventure5 nature4 wellness3", "6,7,8,9", "1,2,3,12", 4, 1, 0, [150, 330, 900], [60, 180], [4, 7], "EUR", "Glaciers, high trails and spa evenings at the foot of Mont Blanc", "Glaciers, sentiers d'altitude et spa au pied du Mont-Blanc", "Aiguille du Midi", "Chamonix"],
  // ---- Atlantic islands ----
  ["lanzarote", "Lanzarote & Canaries", "Spain", "ES", "Atlantic islands", 29.04, -13.63, "beach4 nature4 wellness3 adventure3", "4,5,6,9,10", "1,2,3,7,8,11,12", 4, 1, -1, [140, 300, 800], [120, 300], [5, 10], "EUR", "Volcanic landscapes and sun every month of the year", "Paysages volcaniques et soleil toute l'année", "Lanzarote", "Lanzarote"],
  // ---- Nordics ----
  ["lofoten", "Lofoten Islands", "Norway", "NO", "Nordics", 68.2, 14.6, "nature5 remote5 adventure4 mountain4", "6,7,8", "9", 6, 0, 0, [180, 380, 900], [250, 500], [5, 8], "NOK", "Red fishing cabins under the midnight sun", "Cabanes de pêcheurs rouges sous le soleil de minuit", "Reine", "Lofoten"],
  ["lapland", "Finnish Lapland", "Finland", "FI", "Nordics", 68.0, 25.0, "nature5 remote5 romance4 adventure4 wellness3", "12,1,2,3,6,7", "8,9", 4.5, 0, 1, [170, 380, 1000], [200, 450], [4, 7], "EUR", "Glass igloos, saunas and the northern lights", "Igloos de verre, saunas et aurores boréales", "Lapland (Finland)", "Finnish Lapland"],
  ["stockholm-archipelago", "Stockholm & its archipelago", "Sweden", "SE", "Nordics", 59.33, 18.6, "nature4 city3 food3 romance3 beach2", "6,7,8", "5,9", 2.5, 1, 0, [170, 360, 900], [100, 280], [4, 7], "SEK", "A design capital and 30,000 islands of summer", "Une capitale design et 30 000 îles en été", "Stockholm archipelago", "Stockholm archipelago"],
  ["faroe", "Faroe Islands", "Faroe Islands", "FO", "Nordics", 62.0, -6.8, "nature5 remote5 adventure4", "6,7,8", "5,9", 4, 1, -1, [180, 380, 800], [300, 550], [4, 7], "DKK", "Waterfalls into the ocean and grass-roofed villages", "Cascades dans l'océan et villages aux toits d'herbe", "Gásadalur", "Faroe Islands"],
  // ---- Africa & Middle East ----
  ["sahara", "Sahara & Fès", "Morocco", "MA", "Africa & Middle East", 31.1, -4.0, "adventure4 remote4 culture4 romance4", "3,4,5,10,11", "2,9,12", 4.5, 0, -1, [100, 250, 800], [120, 300], [5, 8], "MAD", "A night under the stars in the dunes", "Une nuit à la belle étoile dans les dunes", "Erg Chebbi", "Merzouga"],
  ["egypt", "Nile & Red Sea", "Egypt", "EG", "Africa & Middle East", 25.7, 32.64, "culture5 beach4 adventure3", "10,11,12,1,2,3", "4,9", 4.5, 1, 1, [100, 250, 800], [250, 500], [7, 12], "EGP", "Temples by felucca, then coral reefs", "Les temples en felouque, puis les récifs coralliens", "Karnak", "Luxor"],
  ["jordan", "Petra & Wadi Rum", "Jordan", "JO", "Africa & Middle East", 30.329, 35.444, "culture5 adventure5 remote4 romance3", "3,4,5,10,11", "2,9", 4.5, 1, 1, [130, 280, 750], [200, 450], [5, 8], "JOD", "The rose city by candlelight and a desert camp", "La cité rose aux chandelles et un camp dans le désert", "Al-Khazneh", "Petra"],
  ["oman", "Oman", "Oman", "OM", "Africa & Middle East", 23.6, 58.4, "adventure4 culture4 remote4 nature4 beach3", "11,12,1,2,3", "10,4", 7.5, 0, 2, [150, 330, 1000], [400, 800], [7, 10], "OMR", "Fjords, wadis and desert in Arabia's calmest country", "Fjords, wadis et désert dans le pays le plus paisible d'Arabie", "Wahiba Sands", "Oman"],
  ["kenya", "Masai Mara & Diani", "Kenya", "KE", "Africa & Middle East", -1.5, 35.15, "wildlife5 beach4 adventure4 romance4", "7,8,9,1,2", "6,10,12", 10, 1, 1, [250, 550, 1500], [500, 900], [8, 12], "KES", "The great migration, then the Indian Ocean", "La grande migration, puis l'océan Indien", "Maasai Mara", "Maasai Mara National Reserve"],
  ["botswana", "Okavango Delta", "Botswana", "BW", "Africa & Middle East", -19.3, 22.9, "wildlife5 remote5 romance4 adventure4", "6,7,8,9,10", "5,11", 14, 0, 0, [400, 900, 2500], [800, 1400], [6, 10], "BWP", "Mokoro canoes between elephants, in total luxury", "En mokoro parmi les éléphants, dans un luxe total", "Okavango Delta", "Okavango Delta"],
  ["namibia", "Namibia", "Namibia", "NA", "Africa & Middle East", -24.73, 15.29, "nature5 adventure5 remote5 wildlife4", "5,6,7,8,9,10", "4,11", 13, 0, 0, [180, 380, 1100], [700, 1200], [12, 16], "NAD", "Red dunes, ghost towns and a road trip of a lifetime", "Dunes rouges, villes fantômes et le road trip d'une vie", "Sossusvlei", "Namibia"],
  // ---- Indian Ocean ----
  ["reunion", "Réunion", "France (Réunion)", "RE", "Indian Ocean", -21.11, 55.53, "mountain5 adventure5 nature5 beach3", "5,6,7,8,9,10,11", "4,12", 11, 1, 2, [130, 280, 700], [600, 1100], [10, 16], "EUR", "Volcanoes, cirques and lagoons, and it's still France", "Volcans, cirques et lagons, et c'est toujours la France", "Piton de la Fournaise", "Réunion"],
  ["madagascar", "Nosy Be & Madagascar", "Madagascar", "MG", "Indian Ocean", -13.33, 48.27, "beach5 wildlife5 remote4 adventure4", "5,6,7,8,9,10", "4,11", 11, 1, 1, [100, 250, 800], [800, 1300], [10, 16], "MGA", "Lemurs, baobabs and island lagoons", "Lémuriens, baobabs et lagons", "Avenue of the Baobabs", "Nosy Be"],
  ["kerala", "Kerala", "India", "IN", "Indian Ocean", 9.5, 76.34, "wellness5 food5 culture4 nature4 beach3", "11,12,1,2", "10,3", 11, 0, 3.5, [80, 200, 600], [500, 900], [10, 14], "INR", "Houseboats on the backwaters and Ayurveda retreats", "Péniches dans les backwaters et retraites ayurvédiques", "Kerala backwaters", "Kerala"],
  ["rajasthan", "Rajasthan", "India", "IN", "Indian Ocean", 26.92, 75.79, "culture5 romance5 food4 city3", "10,11,12,1,2,3", "9", 9, 1, 3.5, [90, 220, 900], [450, 850], [10, 14], "INR", "Palace hotels, pink cities and lake sunsets", "Palais-hôtels, villes roses et couchers de soleil sur le lac", "Lake Palace", "Rajasthan"],
  // ---- Southeast Asia ----
  ["palawan", "Palawan", "Philippines", "PH", "Southeast Asia", 11.18, 119.39, "beach5 nature5 adventure4 remote4", "1,2,3,4", "5,12", 17, 0, 6, [100, 230, 700], [700, 1100], [10, 14], "PHP", "Limestone lagoons and island-hopping by bangka", "Lagons de calcaire et îles en bangka", "El Nido, Palawan", "El Nido"],
  ["krabi", "Krabi & Phi Phi", "Thailand", "TH", "Southeast Asia", 8.05, 98.91, "beach5 romance4 adventure4 nightlife3", "11,12,1,2,3,4", "10", 14, 0, 5, [80, 200, 700], [600, 1000], [7, 12], "THB", "Cliffs, longtail boats and the Andaman Sea", "Falaises, bateaux longue-queue et mer d'Andaman", "Railay Beach", "Krabi"],
  ["chiang-mai", "Northern Thailand", "Thailand", "TH", "Southeast Asia", 18.79, 98.98, "culture5 food5 nature4 wellness4", "11,12,1,2", "10,3", 14, 0, 5, [70, 160, 500], [600, 1000], [5, 8], "THB", "Temples in the hills, night markets and elephant sanctuaries", "Temples dans les collines, marchés de nuit et sanctuaires d'éléphants", "Wat Phra That Doi Suthep", "Chiang Mai"],
  ["angkor", "Angkor & Cambodia", "Cambodia", "KH", "Southeast Asia", 13.41, 103.87, "culture5 adventure3 food3 romance3", "11,12,1,2", "3,10", 15, 0, 5, [70, 170, 600], [650, 1050], [3, 5], "USD", "Sunrise at Angkor Wat, a bucket-list morning", "Lever du soleil à Angkor Wat, un matin inoubliable", "Angkor Wat", "Siem Reap"],
  ["langkawi", "Langkawi", "Malaysia", "MY", "Southeast Asia", 6.35, 99.8, "beach4 nature4 romance3 wildlife3", "12,1,2,3", "4,11", 15, 0, 6, [90, 220, 700], [600, 1000], [5, 8], "MYR", "Rainforest resorts on a duty-free island", "Resorts dans la jungle sur une île détaxée", "Langkawi", "Langkawi"],
  ["borneo", "Sabah, Borneo", "Malaysia", "MY", "Southeast Asia", 5.98, 116.07, "wildlife5 adventure5 nature5 remote4", "3,4,5,6,7,8,9", "2,10", 17, 0, 6, [100, 230, 600], [700, 1100], [7, 10], "MYR", "Orangutans, rainforest rivers and a mountain sunrise", "Orangs-outans, rivières de jungle et lever de soleil en altitude", "Mount Kinabalu", "Sabah"],
  ["komodo", "Komodo & Flores", "Indonesia", "ID", "Southeast Asia", -8.55, 119.49, "adventure5 beach4 wildlife4 remote4", "4,5,6,7,8,9", "10", 19, 0, 6, [100, 250, 800], [700, 1100], [5, 8], "IDR", "Dragons, pink beaches and a liveaboard boat", "Dragons, plages roses et nuits en bateau", "Komodo National Park", "Labuan Bajo"],
  ["raja-ampat", "Raja Ampat", "Indonesia", "ID", "Southeast Asia", -0.5, 130.5, "beach5 remote5 wildlife5 adventure4", "10,11,12,1,2,3,4", "5,9", 24, 0, 8, [200, 400, 1200], [900, 1500], [7, 12], "IDR", "The richest reefs on Earth, at the end of the world", "Les récifs les plus riches du monde, au bout du monde", "Raja Ampat Islands", "Raja Ampat"],
  // ---- East Asia ----
  ["seoul", "Seoul & Jeju", "South Korea", "KR", "East Asia", 37.566, 126.978, "city5 food5 culture4 nightlife4", "4,5,9,10", "6,11", 13, 1, 7, [120, 270, 800], [600, 1000], [7, 10], "KRW", "Palaces and K-food, then a volcanic island", "Palais et cuisine coréenne, puis une île volcanique", "Gyeongbokgung", "Seoul"],
  ["taiwan", "Taiwan", "Taiwan", "TW", "East Asia", 25.03, 121.56, "food5 city4 nature4 culture4", "10,11,3,4", "12,1,2,5", 15, 0, 6, [100, 220, 600], [650, 1050], [7, 10], "TWD", "Night markets, marble gorges and hot springs", "Marchés de nuit, gorges de marbre et sources chaudes", "Taroko National Park", "Taiwan"],
  ["okinawa", "Okinawa", "Japan", "JP", "East Asia", 26.21, 127.68, "beach5 culture3 nature3 food3", "4,5,10,11", "3,6", 16, 0, 7, [130, 280, 800], [700, 1100], [5, 8], "JPY", "Japan's tropical islands and turquoise reefs", "Les îles tropicales du Japon et leurs récifs turquoise", "Kerama Islands", "Okinawa"],
  // ---- Americas ----
  ["patagonia", "Patagonia", "Chile", "CL", "Americas", -50.94, -73.41, "nature5 adventure5 mountain5 remote5", "11,12,1,2,3", "10,4", 18, 0, -5, [150, 330, 1000], [900, 1500], [10, 16], "CLP", "Granite towers, glaciers and wind at the end of the world", "Tours de granit, glaciers et vent du bout du monde", "Torres del Paine National Park", "Torres del Paine National Park"],
  ["peru", "Cusco & Machu Picchu", "Peru", "PE", "Americas", -13.53, -71.97, "culture5 adventure5 mountain5 food5", "5,6,7,8,9", "4,10", 13, 1, -7, [100, 250, 800], [700, 1200], [10, 14], "PEN", "The Inca trail, the Sacred Valley and Lima's kitchens", "Le chemin de l'Inca, la Vallée sacrée et les tables de Lima", "Machu Picchu", "Cusco"],
  ["galapagos", "Galápagos", "Ecuador", "EC", "Americas", -0.74, -90.31, "wildlife5 remote5 adventure4 beach4", "12,1,2,3,4,5,6", "7,8,9,10,11", 17, 0, -7, [250, 550, 1600], [900, 1500], [7, 12], "USD", "Swim with sea lions, turtles and penguins", "Nager avec otaries, tortues et manchots", "Galápagos Islands", "Galápagos Islands"],
  ["cartagena", "Cartagena & Colombia", "Colombia", "CO", "Americas", 10.42, -75.55, "city4 beach4 culture4 nightlife4 food4", "12,1,2,3", "6,7,8", 11, 1, -7, [90, 210, 650], [600, 1000], [8, 12], "COP", "Colourful colonial streets and Caribbean islands", "Ruelles coloniales colorées et îles caribéennes", "Cartagena, Colombia", "Cartagena (Colombia)"],
  ["oaxaca", "Mexico City & Oaxaca", "Mexico", "MX", "Americas", 17.06, -96.72, "food5 culture5 city4 romance3", "10,11,12,1,2,3,4", "5,9", 11.5, 1, -8, [90, 220, 700], [550, 950], [7, 12], "MXN", "Mole, mezcal and markets, plus a capital full of art", "Mole, mezcal et marchés, et une capitale pleine d'art", "Monte Albán", "Oaxaca (city)"],
  ["st-lucia", "Saint Lucia", "Saint Lucia", "LC", "Americas", 13.91, -60.98, "beach5 romance5 nature4 adventure3", "12,1,2,3,4", "5,6,11", 10, 0, -6, [200, 450, 1500], [600, 1100], [7, 10], "XCD", "The Pitons, rainforest spas and honeymoon suites", "Les Pitons, spas dans la forêt et suites de lune de miel", "Pitons (Saint Lucia)", "Saint Lucia"],
  ["guadeloupe", "Guadeloupe", "France (Guadeloupe)", "GP", "Americas", 16.25, -61.58, "beach5 nature4 food4 adventure3", "12,1,2,3,4,5", "6,7,11", 8.5, 1, -6, [130, 280, 750], [400, 800], [10, 14], "EUR", "Creole food, waterfalls and the islands of Les Saintes", "Cuisine créole, cascades et les îles des Saintes", "Guadeloupe", "Guadeloupe"],
  ["martinique", "Martinique", "France (Martinique)", "MQ", "Americas", 14.64, -61.02, "beach5 nature4 food4 culture3", "12,1,2,3,4,5", "6,7,11", 8.5, 1, -6, [130, 280, 750], [400, 800], [10, 14], "EUR", "Rum distilleries, rainforest and white-sand coves", "Distilleries de rhum, forêt tropicale et anses de sable blanc", "Les Salines", "Martinique"],
  ["hawaii", "Kauai & Maui", "United States", "US", "Pacific", 22.07, -159.5, "beach5 nature5 romance5 adventure4", "4,5,6,9,10", "1,2,3,7,8,11,12", 20, 0, -12, [250, 500, 1500], [900, 1500], [10, 14], "USD", "Na Pali cliffs, volcano sunrises and road to Hana", "Les falaises de Na Pali, levers de soleil sur les volcans", "Na Pali Coast State Wilderness Park", "Kauai"],
  ["california", "California Coast", "United States", "US", "Americas", 36.27, -121.81, "nature5 food4 romance4 city3 adventure3", "5,6,9,10", "4,7,8", 12, 1, -9, [200, 420, 1100], [600, 1100], [10, 16], "USD", "Highway 1 from San Francisco to Big Sur and wine country", "La Highway 1 de San Francisco à Big Sur et les vignobles", "Bixby Creek Bridge", "Big Sur"],
  ["utah", "Utah & Arizona parks", "United States", "US", "Americas", 37.3, -113.03, "nature5 adventure5 remote4", "5,9,10", "4,6", 14, 0, -8, [180, 350, 900], [650, 1100], [10, 14], "USD", "Red canyons, slot canyons and starry desert nights", "Canyons rouges, canyons étroits et nuits étoilées", "Antelope Canyon", "Zion National Park"],
  // ---- Pacific ----
  ["fiji", "Fiji", "Fiji", "FJ", "Pacific", -17.0, 177.3, "beach5 romance5 remote4 wellness3", "5,6,7,8,9,10", "4,11", 24, 0, 10, [200, 450, 1400], [1200, 2000], [7, 12], "FJD", "Overwater bures, kava and the friendliest welcome", "Bungalows sur pilotis, kava et un accueil chaleureux", "Yasawa Group", "Yasawa Islands"],
  ["new-zealand", "New Zealand", "New Zealand", "NZ", "Pacific", -45.03, 168.66, "nature5 adventure5 mountain5 romance4", "12,1,2,3", "11,4", 25, 0, 10, [180, 350, 900], [1100, 1800], [14, 21], "NZD", "Fjords, glaciers and the ultimate campervan road trip", "Fjords, glaciers et le road trip ultime en van", "Milford Sound", "Queenstown"],
  ["whitsundays", "Whitsundays & Great Barrier Reef", "Australia", "AU", "Pacific", -20.28, 149.04, "beach5 wildlife4 adventure4 romance4", "6,7,8,9,10", "5,11", 24, 0, 8, [200, 420, 1200], [1100, 1800], [10, 16], "AUD", "Whitehaven sand and the reef from a seaplane", "Le sable de Whitehaven et la Grande Barrière vue d'hydravion", "Whitehaven Beach", "Whitsunday Islands"],
];

function parseVibes(s: string): Partial<Record<Vibe, number>> {
  const out: Partial<Record<Vibe, number>> = {};
  for (const part of s.split(" ")) {
    const m = part.match(/^([a-z]+)(\d)$/);
    if (m) out[m[1] as Vibe] = Number(m[2]);
  }
  return out;
}
const months = (s: string) => (s ? s.split(",").map(Number) : []);
const EU = new Set(["AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IE","IT","LV","LT","LU","MT","NL","PL","PT","RO","SK","SI","ES","SE"]);
const EUROPE_EXTRA = new Set(["ME", "AL", "GB", "NO", "FO", "CH", "IS", "TR"]);

export const CATALOGUE: Destination[] = ROWS.map((r) => ({
  id: r[0],
  name: r[1],
  country: r[2],
  countryCode: r[3],
  region: r[4],
  europe: EU.has(r[3]) || EUROPE_EXTRA.has(r[3]),
  lat: r[5],
  lon: r[6],
  vibes: parseVibes(r[7]),
  bestMonths: months(r[8]),
  okMonths: months(r[9]),
  flightHours: r[10],
  direct: r[11] === 1,
  timeDiff: r[12],
  dailyCost: { budget: r[13][0], mid: r[13][1], luxury: r[13][2] },
  flightCost: r[14],
  idealNights: r[15],
  currency: r[16],
  tagline: r[17],
  fr: { tagline: r[18] },
  wiki: r[19],
  guidePages: [r[20]],
  tier: "explore",
}));
