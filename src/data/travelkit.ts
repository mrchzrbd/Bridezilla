/**
 * What a couple otherwise looks up on ten different sites, per country:
 * language and a phrasebook, health (CDC / Institut Pasteur country advice), getting around apps,
 * cards or cash, phone data, and dress codes. Written by hand, checked 15 December 2026.
 * Health lines are a summary to bring to a travel clinic, never a prescription.
 */

export type PhraseKey = "hello" | "thanks" | "please" | "sorry" | "yes" | "no" | "howMuch" | "bill" | "cheers" | "delicious" | "beautiful" | "honeymoon";
export type Phrase = [text: string, say?: string];

export interface Language {
  name: { en: string; fr: string };
  /** BCP 47 tag for the phone's text-to-speech voice */
  tag: string;
  phrases: Partial<Record<PhraseKey, Phrase>>;
}

export const PHRASE_LABEL: Record<PhraseKey, { en: string; fr: string }> = {
  hello: { en: "Hello", fr: "Bonjour" },
  thanks: { en: "Thank you", fr: "Merci" },
  please: { en: "Please", fr: "S'il vous plaît" },
  sorry: { en: "Excuse me / sorry", fr: "Pardon / excusez-moi" },
  yes: { en: "Yes", fr: "Oui" },
  no: { en: "No", fr: "Non" },
  howMuch: { en: "How much is it?", fr: "C'est combien ?" },
  bill: { en: "The bill, please", fr: "L'addition, s'il vous plaît" },
  cheers: { en: "Cheers!", fr: "Santé !" },
  delicious: { en: "Delicious!", fr: "Délicieux !" },
  beautiful: { en: "Beautiful!", fr: "Magnifique !" },
  honeymoon: { en: "We're on our honeymoon", fr: "Nous sommes en lune de miel" },
};

export const LANGS: Record<string, Language> = {
  it: { name: { en: "Italian", fr: "Italien" }, tag: "it-IT", phrases: { hello: ["Buongiorno"], thanks: ["Grazie"], please: ["Per favore"], sorry: ["Mi scusi"], yes: ["Sì"], no: ["No"], howMuch: ["Quanto costa?"], bill: ["Il conto, per favore"], cheers: ["Salute! / Cin cin!"], delicious: ["Buonissimo!"], beautiful: ["Bellissimo!"], honeymoon: ["Siamo in luna di miele"] } },
  el: { name: { en: "Greek", fr: "Grec" }, tag: "el-GR", phrases: { hello: ["Γεια σας", "YAH-sas"], thanks: ["Ευχαριστώ", "ef-kha-ri-STO"], please: ["Παρακαλώ", "pa-ra-ka-LO"], sorry: ["Συγγνώμη", "sig-NO-mi"], yes: ["Ναι", "neh"], no: ["Όχι", "O-hee"], howMuch: ["Πόσο κάνει;", "PO-so KA-ni"], bill: ["Τον λογαριασμό, παρακαλώ", "ton lo-gar-ya-ZMO pa-ra-ka-LO"], cheers: ["Γεια μας!", "YAH-mas"], delicious: ["Πολύ νόστιμο!", "po-LEE NO-sti-mo"], beautiful: ["Πανέμορφο!", "pa-NE-mor-fo"], honeymoon: ["Είμαστε σε μήνα του μέλιτος", "EE-ma-ste se MEE-na tou ME-li-tos"] } },
  es: { name: { en: "Spanish", fr: "Espagnol" }, tag: "es-ES", phrases: { hello: ["Hola"], thanks: ["Gracias"], please: ["Por favor"], sorry: ["Perdón"], yes: ["Sí"], no: ["No"], howMuch: ["¿Cuánto cuesta?"], bill: ["La cuenta, por favor"], cheers: ["¡Salud!"], delicious: ["¡Riquísimo!"], beautiful: ["¡Precioso!"], honeymoon: ["Estamos de luna de miel"] } },
  "es-419": { name: { en: "Spanish", fr: "Espagnol" }, tag: "es-MX", phrases: { hello: ["Hola"], thanks: ["Gracias"], please: ["Por favor"], sorry: ["Disculpe"], yes: ["Sí"], no: ["No"], howMuch: ["¿Cuánto cuesta?"], bill: ["La cuenta, por favor"], cheers: ["¡Salud!"], delicious: ["¡Delicioso!"], beautiful: ["¡Hermoso!"], honeymoon: ["Estamos de luna de miel"] } },
  pt: { name: { en: "Portuguese", fr: "Portugais" }, tag: "pt-PT", phrases: { hello: ["Olá / Bom dia"], thanks: ["Obrigado (he) / Obrigada (she)"], please: ["Por favor"], sorry: ["Desculpe"], yes: ["Sim"], no: ["Não"], howMuch: ["Quanto custa?"], bill: ["A conta, por favor"], cheers: ["Saúde!"], delicious: ["Delicioso!"], beautiful: ["Lindo!"], honeymoon: ["Estamos em lua de mel"] } },
  hr: { name: { en: "Croatian", fr: "Croate" }, tag: "hr-HR", phrases: { hello: ["Dobar dan"], thanks: ["Hvala"], please: ["Molim"], sorry: ["Oprostite"], yes: ["Da"], no: ["Ne"], howMuch: ["Koliko košta?"], bill: ["Račun, molim"], cheers: ["Živjeli!"], delicious: ["Jako ukusno!"], beautiful: ["Prekrasno!"], honeymoon: ["Na medenom smo mjesecu"] } },
  sr: { name: { en: "Montenegrin", fr: "Monténégrin" }, tag: "sr-Latn-ME", phrases: { hello: ["Dobar dan"], thanks: ["Hvala"], please: ["Molim"], sorry: ["Izvinite"], yes: ["Da"], no: ["Ne"], howMuch: ["Koliko košta?"], bill: ["Račun, molim"], cheers: ["Živjeli!"], delicious: ["Baš ukusno!"], beautiful: ["Prelijepo!"], honeymoon: ["Na medenom smo mjesecu"] } },
  sq: { name: { en: "Albanian", fr: "Albanais" }, tag: "sq-AL", phrases: { hello: ["Përshëndetje"], thanks: ["Faleminderit"], please: ["Ju lutem"], sorry: ["Më falni"], yes: ["Po"], no: ["Jo"], howMuch: ["Sa kushton?"], bill: ["Llogarinë, ju lutem"], cheers: ["Gëzuar!"], delicious: ["Shumë i shijshëm!"], beautiful: ["Shumë bukur!"] } },
  tr: { name: { en: "Turkish", fr: "Turc" }, tag: "tr-TR", phrases: { hello: ["Merhaba"], thanks: ["Teşekkür ederim", "teh-shek-KYOOR eh-deh-rim"], please: ["Lütfen"], sorry: ["Pardon"], yes: ["Evet"], no: ["Hayır"], howMuch: ["Ne kadar?"], bill: ["Hesap, lütfen"], cheers: ["Şerefe!", "sheh-reh-FEH"], delicious: ["Çok lezzetli!"], beautiful: ["Çok güzel!"], honeymoon: ["Balayındayız"] } },
  de: { name: { en: "German", fr: "Allemand" }, tag: "de-DE", phrases: { hello: ["Grüß Gott / Hallo"], thanks: ["Danke"], please: ["Bitte"], sorry: ["Entschuldigung"], yes: ["Ja"], no: ["Nein"], howMuch: ["Wie viel kostet das?"], bill: ["Die Rechnung, bitte"], cheers: ["Prost!"], delicious: ["Sehr lecker!"], beautiful: ["Wunderschön!"], honeymoon: ["Wir sind auf Hochzeitsreise"] } },
  hu: { name: { en: "Hungarian", fr: "Hongrois" }, tag: "hu-HU", phrases: { hello: ["Jó napot"], thanks: ["Köszönöm", "KUH-suh-num"], please: ["Kérem"], sorry: ["Elnézést"], yes: ["Igen"], no: ["Nem"], howMuch: ["Mennyibe kerül?"], bill: ["A számlát, kérem"], cheers: ["Egészségedre!", "EG-ays-shay-ged-re"], delicious: ["Nagyon finom!"], beautiful: ["Gyönyörű!"], honeymoon: ["Nászúton vagyunk"] } },
  sl: { name: { en: "Slovenian", fr: "Slovène" }, tag: "sl-SI", phrases: { hello: ["Dober dan"], thanks: ["Hvala"], please: ["Prosim"], sorry: ["Oprostite"], yes: ["Ja"], no: ["Ne"], howMuch: ["Koliko stane?"], bill: ["Račun, prosim"], cheers: ["Na zdravje!"], delicious: ["Zelo okusno!"], beautiful: ["Čudovito!"], honeymoon: ["Na medenih tednih sva"] } },
  fi: { name: { en: "Finnish", fr: "Finnois" }, tag: "fi-FI", phrases: { hello: ["Hei / Moi"], thanks: ["Kiitos"], please: ["Kiitos"], sorry: ["Anteeksi"], yes: ["Kyllä"], no: ["Ei"], howMuch: ["Paljonko se maksaa?"], bill: ["Lasku, kiitos"], cheers: ["Kippis!"], delicious: ["Tosi hyvää!"], beautiful: ["Kaunista!"], honeymoon: ["Olemme häämatkalla"] } },
  sv: { name: { en: "Swedish", fr: "Suédois" }, tag: "sv-SE", phrases: { hello: ["Hej"], thanks: ["Tack"], please: ["Tack / Snälla"], sorry: ["Ursäkta"], yes: ["Ja"], no: ["Nej"], howMuch: ["Hur mycket kostar det?"], bill: ["Notan, tack"], cheers: ["Skål!"], delicious: ["Jättegott!"], beautiful: ["Så vackert!"], honeymoon: ["Vi är på bröllopsresa"] } },
  nb: { name: { en: "Norwegian", fr: "Norvégien" }, tag: "nb-NO", phrases: { hello: ["Hei"], thanks: ["Takk"], please: ["Vær så snill"], sorry: ["Unnskyld"], yes: ["Ja"], no: ["Nei"], howMuch: ["Hvor mye koster det?"], bill: ["Regningen, takk"], cheers: ["Skål!"], delicious: ["Kjempegodt!"], beautiful: ["Så vakkert!"], honeymoon: ["Vi er på bryllupsreise"] } },
  is: { name: { en: "Icelandic", fr: "Islandais" }, tag: "is-IS", phrases: { hello: ["Halló / Góðan daginn"], thanks: ["Takk fyrir"], please: ["Takk"], sorry: ["Afsakið"], yes: ["Já"], no: ["Nei"], howMuch: ["Hvað kostar þetta?"], bill: ["Reikninginn, takk"], cheers: ["Skál!"], delicious: ["Mjög gott!"], beautiful: ["Fallegt!"], honeymoon: ["Við erum í brúðkaupsferð"] } },
  fo: { name: { en: "Faroese", fr: "Féroïen" }, tag: "da-DK", phrases: { hello: ["Hey / Góðan dag"], thanks: ["Takk fyri"], please: ["Vinarliga"], sorry: ["Orsaka"], yes: ["Ja"], no: ["Nei"], cheers: ["Skál!"] } },
  ar: { name: { en: "Arabic", fr: "Arabe" }, tag: "ar-EG", phrases: { hello: ["السلام عليكم", "as-salaam alaykum"], thanks: ["شكراً", "SHUK-ran"], please: ["من فضلك", "min FAD-lak"], sorry: ["آسف", "AA-sif"], yes: ["نعم", "na'am / aywa"], no: ["لا", "laa"], howMuch: ["بكم؟", "bi-kam?"], bill: ["الحساب من فضلك", "il-hi-SAAB min FAD-lak"], delicious: ["لذيذ!", "la-ZEEZ"], beautiful: ["جميل!", "ga-MEEL"], honeymoon: ["نحن في شهر العسل", "nahnu fi shahr al-asal"] } },
  ma: { name: { en: "Moroccan Arabic (Darija) & French", fr: "Arabe marocain (darija) et français" }, tag: "ar-MA", phrases: { hello: ["السلام", "salaam"], thanks: ["شكرا", "shukran"], please: ["عافاك", "AA-fak"], sorry: ["سمح لي", "smeh-LEE"], yes: ["إيه", "eeyeh"], no: ["لا", "laa"], howMuch: ["بشحال؟", "bsh-HAL?"], bill: ["الحساب عافاك", "l-hsab AA-fak"], delicious: ["بنين!", "BNEEN"], beautiful: ["زوين!", "z-WEEN"] } },
  sw: { name: { en: "Swahili", fr: "Swahili" }, tag: "sw-KE", phrases: { hello: ["Jambo / Habari"], thanks: ["Asante (sana)"], please: ["Tafadhali"], sorry: ["Samahani"], yes: ["Ndiyo"], no: ["Hapana"], howMuch: ["Bei gani?"], bill: ["Lete bili, tafadhali"], cheers: ["Maisha marefu!"], delicious: ["Tamu sana!"], beautiful: ["Nzuri sana!"], honeymoon: ["Tuko kwenye fungate"] } },
  mg: { name: { en: "Malagasy & French", fr: "Malgache et français" }, tag: "fr-FR", phrases: { hello: ["Salama", "sa-LAM"], thanks: ["Misaotra", "mi-SOOTCH"], please: ["Azafady", "aza-FAD"], sorry: ["Azafady", "aza-FAD"], yes: ["Eny", "AY-nee"], no: ["Tsia", "tsee"], howMuch: ["Ohatrinona?", "oo-TCHEE-nun"], delicious: ["Matsiro!", "ma-TSEER"], beautiful: ["Tsara be!", "TSA-ra bay"] } },
  id: { name: { en: "Indonesian", fr: "Indonésien" }, tag: "id-ID", phrases: { hello: ["Halo / Selamat pagi"], thanks: ["Terima kasih"], please: ["Tolong / Silakan"], sorry: ["Maaf"], yes: ["Ya"], no: ["Tidak"], howMuch: ["Berapa harganya?"], bill: ["Minta bon"], cheers: ["Bersulang!"], delicious: ["Enak sekali!"], beautiful: ["Indah sekali!"], honeymoon: ["Kami sedang bulan madu"] } },
  ms: { name: { en: "Malay", fr: "Malais" }, tag: "ms-MY", phrases: { hello: ["Selamat pagi / Hai"], thanks: ["Terima kasih"], please: ["Tolong / Sila"], sorry: ["Maaf"], yes: ["Ya"], no: ["Tidak"], howMuch: ["Berapa harga?"], bill: ["Minta bil"], delicious: ["Sedap!"], beautiful: ["Cantik!"], honeymoon: ["Kami berbulan madu"] } },
  th: { name: { en: "Thai", fr: "Thaï" }, tag: "th-TH", phrases: { hello: ["สวัสดีครับ / ค่ะ", "sa-wat-DEE khrap (he) / kha (she)"], thanks: ["ขอบคุณครับ / ค่ะ", "khop-KHUN khrap / kha"], please: ["กรุณา", "ga-ru-NAA"], sorry: ["ขอโทษ", "khor-TOHT"], yes: ["ใช่", "chai"], no: ["ไม่", "mai"], howMuch: ["เท่าไหร่", "tao-RAI?"], bill: ["เช็คบิล", "check bin"], cheers: ["ชนแก้ว!", "chon GAEW"], delicious: ["อร่อย!", "a-ROI"], beautiful: ["สวยมาก!", "SUAY maak"], honeymoon: ["เรามาฮันนีมูน", "rao maa honeymoon"] } },
  vi: { name: { en: "Vietnamese", fr: "Vietnamien" }, tag: "vi-VN", phrases: { hello: ["Xin chào", "sin CHOW"], thanks: ["Cảm ơn", "gahm UHN"], please: ["Làm ơn", "lahm UHN"], sorry: ["Xin lỗi", "sin LOY"], yes: ["Vâng / Có", "vung / gaw"], no: ["Không", "khom"], howMuch: ["Bao nhiêu tiền?", "bow nyew TYEN"], bill: ["Tính tiền", "ting TYEN"], cheers: ["Một, hai, ba, dzô!", "mot hai ba YO"], delicious: ["Ngon quá!", "ngon WA"], beautiful: ["Đẹp quá!", "dep WA"], honeymoon: ["Chúng tôi đi tuần trăng mật", "choong toy dee twun chang mut"] } },
  km: { name: { en: "Khmer", fr: "Khmer" }, tag: "km-KH", phrases: { hello: ["ជំរាបសួរ", "chom-reap SUOR"], thanks: ["អរគុណ", "aw-KUN"], please: ["សូម", "soam"], sorry: ["សុំទោស", "som-TOAH"], yes: ["បាទ / ចាស", "baat (he) / chaa (she)"], no: ["ទេ", "tay"], howMuch: ["ថ្លៃប៉ុន្មាន?", "tlay pon-MAAN?"], bill: ["គិតលុយ", "kut LUY"], delicious: ["ឆ្ងាញ់!", "chnganh"], beautiful: ["ស្អាតណាស់!", "s'aat NAH"] } },
  tl: { name: { en: "Filipino", fr: "Filipino" }, tag: "fil-PH", phrases: { hello: ["Kumusta"], thanks: ["Salamat (po)"], please: ["Pakiusap"], sorry: ["Pasensya na"], yes: ["Oo / Opo"], no: ["Hindi"], howMuch: ["Magkano?"], bill: ["Bill po"], cheers: ["Tagay!"], delicious: ["Ang sarap!"], beautiful: ["Ang ganda!"], honeymoon: ["Nasa honeymoon kami"] } },
  ja: { name: { en: "Japanese", fr: "Japonais" }, tag: "ja-JP", phrases: { hello: ["こんにちは", "kon-ni-chi-wa"], thanks: ["ありがとうございます", "a-ri-ga-tō go-zai-mas"], please: ["お願いします", "o-ne-gai shi-mas"], sorry: ["すみません", "su-mi-ma-sen"], yes: ["はい", "hai"], no: ["いいえ", "ii-e"], howMuch: ["いくらですか?", "i-ku-ra des-ka"], bill: ["お会計お願いします", "o-kai-kei o-ne-gai shi-mas"], cheers: ["乾杯!", "kam-pai"], delicious: ["おいしい!", "oi-shii"], beautiful: ["きれい!", "ki-rei"], honeymoon: ["新婚旅行です", "shin-kon ryo-kō des"] } },
  ko: { name: { en: "Korean", fr: "Coréen" }, tag: "ko-KR", phrases: { hello: ["안녕하세요", "an-nyeong-ha-se-yo"], thanks: ["감사합니다", "gam-sa-ham-ni-da"], please: ["주세요", "ju-se-yo (after the thing)"], sorry: ["죄송합니다", "joe-song-ham-ni-da"], yes: ["네", "ne"], no: ["아니요", "a-ni-yo"], howMuch: ["얼마예요?", "eol-ma-ye-yo"], bill: ["계산해 주세요", "gye-san-hae ju-se-yo"], cheers: ["건배!", "geon-bae"], delicious: ["맛있어요!", "ma-si-sseo-yo"], beautiful: ["아름다워요!", "a-reum-da-wo-yo"], honeymoon: ["신혼여행 중이에요", "sin-hon-yeo-haeng jung-i-e-yo"] } },
  zh: { name: { en: "Mandarin", fr: "Mandarin" }, tag: "zh-TW", phrases: { hello: ["你好", "nǐ hǎo"], thanks: ["謝謝", "xiè xie"], please: ["請", "qǐng"], sorry: ["不好意思", "bù hǎo yì si"], yes: ["是 / 對", "shì / duì"], no: ["不是", "bú shì"], howMuch: ["多少錢?", "duō shǎo qián"], bill: ["買單", "mǎi dān"], cheers: ["乾杯!", "gān bēi"], delicious: ["好吃!", "hǎo chī"], beautiful: ["好漂亮!", "hǎo piào liang"], honeymoon: ["我們在度蜜月", "wǒ men zài dù mì yuè"] } },
  si: { name: { en: "Sinhala", fr: "Cingalais" }, tag: "si-LK", phrases: { hello: ["ආයුබෝවන්", "AA-yu-boh-wan"], thanks: ["ස්තූතියි", "STHOO-thi-yi"], please: ["කරුණාකර", "ka-ru-NAA-ka-ra"], sorry: ["සමාවෙන්න", "sa-MAA-wen-na"], yes: ["ඔව්", "ow"], no: ["නැහැ", "NAA-ha"], howMuch: ["කීයද?", "KEE-ya-da?"], delicious: ["රසයි!", "RA-sai"], beautiful: ["ලස්සනයි!", "LAS-sa-nai"] } },
  hi: { name: { en: "Hindi & English", fr: "Hindi et anglais" }, tag: "hi-IN", phrases: { hello: ["नमस्ते", "na-mas-TAY"], thanks: ["धन्यवाद / शुक्रिया", "dhan-ya-VAAD / shuk-REE-ya"], please: ["कृपया", "kri-pa-YA"], sorry: ["माफ़ कीजिए", "maaf KEE-ji-ye"], yes: ["हाँ", "haan"], no: ["नहीं", "na-HEEN"], howMuch: ["कितने का है?", "kit-NE ka hai?"], bill: ["बिल दीजिए", "bill DEE-ji-ye"], delicious: ["बहुत स्वादिष्ट!", "ba-HUT swaa-DISHT"], beautiful: ["बहुत सुंदर!", "ba-HUT SUN-dar"], honeymoon: ["हम हनीमून पर हैं", "hum honeymoon par hain"] } },
  ml: { name: { en: "Malayalam & English", fr: "Malayalam et anglais" }, tag: "ml-IN", phrases: { hello: ["നമസ്കാരം", "na-mas-KAA-ram"], thanks: ["നന്ദി", "NAN-di"], yes: ["അതെ", "a-THE"], no: ["ഇല്ല", "IL-la"], howMuch: ["എത്രയാണ്?", "eth-ra-YAA-nu?"], delicious: ["നല്ല രുചി!", "nal-la RU-chi"], beautiful: ["വളരെ മനോഹരം!", "va-la-re ma-no-HA-ram"] } },
  dv: { name: { en: "Dhivehi (English everywhere in resorts)", fr: "Divehi (anglais partout dans les resorts)" }, tag: "en-GB", phrases: { hello: ["Assalaamu alaikum"], thanks: ["Shukuriyaa"], yes: ["Aan"], no: ["Noon"], beautiful: ["Varah reethi!"] } },
  ty: { name: { en: "Tahitian & French", fr: "Tahitien et français" }, tag: "fr-FR", phrases: { hello: ["Ia ora na", "yo-RA-na"], thanks: ["Māuruuru", "MAH-oo-roo-roo"], yes: ["E", "eh"], no: ["Aita", "eye-TA"], cheers: ["Manuia!", "ma-noo-EE-a"], beautiful: ["Nehenehe!"] } },
  fj: { name: { en: "Fijian & English", fr: "Fidjien et anglais" }, tag: "en-AU", phrases: { hello: ["Bula!", "BOO-la"], thanks: ["Vinaka (vakalevu)", "vee-NAH-ka"], please: ["Yalo vinaka"], sorry: ["Tulou", "too-LOH"], yes: ["Io", "EE-o"], no: ["Sega", "SENG-a"], cheers: ["Bula!"], delicious: ["Kana vinaka!"] } },
  cr: { name: { en: "French & Creole", fr: "Français et créole" }, tag: "fr-FR", phrases: { hello: ["Bonjou"], thanks: ["Mèsi"], please: ["Souplé"], sorry: ["Eskizé-mwen"], howMuch: ["Konbyen sa yé ?"], cheers: ["Santé !"], delicious: ["Sa bon !"], beautiful: ["Sa bèl !"] } },
  en: { name: { en: "English", fr: "Anglais" }, tag: "en-GB", phrases: {} },
  fr: { name: { en: "French", fr: "Français" }, tag: "fr-FR", phrases: {} },
};

export type Malaria = "none" | "rare" | "areas" | "yes";
export type Pay = "card" | "mixed" | "cash";

export interface CountryKit {
  lang: string;
  /** another language that is widely spoken, if any */
  also?: string;
  malaria: Malaria;
  dengue?: boolean;
  /** yellow fever: "rec" recommended for the trip, "areas" only for some regions */
  yf?: "rec" | "areas";
  /** vaccines worth asking about on top of the usual ones */
  shots?: string[];
  rides: string[];
  pay: Pay;
  /** EU roaming rules: French mobile plans work at home prices */
  roam: "eu" | "dom" | "no";
  /** cover shoulders and knees at religious sites, modest dress in town */
  modest?: boolean;
  /** international driving permit needed with a French licence */
  idp?: boolean;
  cdc: string;
}

const EUc = (lang: string, rides: string[], cdc: string, extra: Partial<CountryKit> = {}): CountryKit => ({ lang, malaria: "none", rides, pay: "card", roam: "eu", cdc, ...extra });

export const KIT: Record<string, CountryKit> = {
  FR: EUc("fr", ["Uber", "Bolt", "G7"], "france"),
  IT: EUc("it", ["Free Now", "itTaxi", "Uber"], "italy"),
  ES: EUc("es", ["Cabify", "Uber", "Free Now", "Bolt"], "spain"),
  PT: EUc("pt", ["Bolt", "Uber", "Free Now"], "portugal"),
  GR: EUc("el", ["Free Now", "Uber"], "greece", { modest: true }),
  HR: EUc("hr", ["Uber", "Bolt"], "croatia"),
  MT: EUc("en", ["Bolt", "Uber", "eCabs"], "malta", { also: "Maltese" }),
  AT: EUc("de", ["Uber", "Bolt"], "austria"),
  HU: EUc("hu", ["Bolt", "Főtaxi"], "hungary"),
  SI: EUc("sl", ["Taxi apps are rare: call a taxi or rent a car"], "slovenia"),
  FI: EUc("fi", ["Uber", "Bolt"], "finland"),
  SE: EUc("sv", ["Uber", "Bolt"], "sweden"),
  IE: EUc("en", ["Free Now", "Uber"], "ireland"),
  IS: EUc("is", ["Rent a car: taxis are few and dear"], "iceland"),
  NO: EUc("nb", ["Uber (Oslo)", "Rent a car"], "norway"),
  CH: { ...EUc("de", ["Uber", "Trains and post buses"], "switzerland"), roam: "no" },
  GB: { ...EUc("en", ["Uber", "Bolt", "Free Now"], "united-kingdom"), roam: "no" },
  FO: { ...EUc("fo", ["Rent a car", "Free buses in Tórshavn"], "faroe-islands"), roam: "no", also: "Danish" },
  ME: { ...EUc("sr", ["Local taxis (agree the fare)", "Rent a car"], "montenegro"), roam: "no", pay: "mixed" },
  AL: { ...EUc("sq", ["Local taxis (agree the fare)", "Rent a car"], "albania"), roam: "no", pay: "cash", shots: ["Hepatitis A"] },
  TR: { ...EUc("tr", ["BiTaksi", "Uber (yellow taxis)"], "turkey"), roam: "no", modest: true, shots: ["Hepatitis A"] },
  GP: { ...EUc("cr", ["Rent a car"], "guadeloupe"), roam: "dom", dengue: true },
  MQ: { ...EUc("cr", ["Rent a car"], "martinique"), roam: "dom", dengue: true },
  RE: { ...EUc("cr", ["Rent a car"], "reunion"), roam: "dom", dengue: true },
  PF: { lang: "ty", also: "fr", malaria: "none", dengue: true, rides: ["Ferries and island flights", "Rent a car or scooter"], pay: "card", roam: "no", cdc: "french-polynesia" },
  US: { lang: "en", malaria: "none", rides: ["Uber", "Lyft"], pay: "card", roam: "no", cdc: "united-states" },
  CA: { lang: "en", also: "fr", malaria: "none", rides: ["Uber", "Lyft"], pay: "card", roam: "no", cdc: "canada" },
  MX: { lang: "es-419", malaria: "rare", dengue: true, shots: ["Hepatitis A", "Typhoid"], rides: ["Uber", "DiDi"], pay: "mixed", roam: "no", cdc: "mexico" },
  CR: { lang: "es-419", malaria: "rare", dengue: true, shots: ["Hepatitis A", "Typhoid"], rides: ["Uber", "DiDi"], pay: "mixed", roam: "no", cdc: "costa-rica" },
  CO: { lang: "es-419", malaria: "areas", dengue: true, yf: "areas", shots: ["Hepatitis A", "Typhoid"], rides: ["Uber", "DiDi", "Cabify"], pay: "mixed", roam: "no", cdc: "colombia" },
  PE: { lang: "es-419", malaria: "areas", dengue: true, yf: "areas", shots: ["Hepatitis A", "Typhoid"], rides: ["Uber", "Cabify", "DiDi"], pay: "mixed", roam: "no", cdc: "peru" },
  EC: { lang: "es-419", malaria: "areas", dengue: true, yf: "areas", shots: ["Hepatitis A", "Typhoid"], rides: ["Uber", "Cabify"], pay: "mixed", roam: "no", cdc: "ecuador" },
  CL: { lang: "es-419", malaria: "none", shots: ["Hepatitis A"], rides: ["Uber", "Cabify", "DiDi"], pay: "card", roam: "no", cdc: "chile" },
  LC: { lang: "en", also: "Kwéyòl", malaria: "none", dengue: true, shots: ["Hepatitis A"], rides: ["Taxis: agree the fare first", "Water taxis"], pay: "mixed", roam: "no", cdc: "saint-lucia" },
  MA: { lang: "ma", also: "fr", malaria: "none", shots: ["Hepatitis A", "Typhoid"], rides: ["Careem", "inDrive", "Petits taxis (meter on)"], pay: "cash", roam: "no", modest: true, cdc: "morocco" },
  EG: { lang: "ar", malaria: "none", shots: ["Hepatitis A", "Typhoid"], rides: ["Uber", "Careem"], pay: "cash", roam: "no", modest: true, cdc: "egypt" },
  JO: { lang: "ar", malaria: "none", shots: ["Hepatitis A", "Typhoid"], rides: ["Careem", "Uber"], pay: "mixed", roam: "no", modest: true, cdc: "jordan" },
  OM: { lang: "ar", malaria: "none", shots: ["Hepatitis A"], rides: ["OTaxi", "Rent a car"], pay: "card", roam: "no", modest: true, cdc: "oman" },
  KE: { lang: "sw", also: "en", malaria: "yes", dengue: true, yf: "rec", shots: ["Hepatitis A", "Typhoid"], rides: ["Uber", "Bolt", "Safari transfers"], pay: "mixed", roam: "no", cdc: "kenya" },
  TZ: { lang: "sw", also: "en", malaria: "yes", dengue: true, shots: ["Hepatitis A", "Typhoid"], rides: ["Bolt", "Uber (Dar es Salaam)", "Safari transfers"], pay: "cash", roam: "no", modest: true, cdc: "tanzania" },
  BW: { lang: "en", malaria: "areas", shots: ["Hepatitis A", "Typhoid"], rides: ["Lodge transfers and light aircraft"], pay: "mixed", roam: "no", cdc: "botswana" },
  NA: { lang: "en", malaria: "areas", shots: ["Hepatitis A", "Typhoid"], rides: ["Rent a 4×4"], pay: "mixed", roam: "no", cdc: "namibia" },
  ZA: { lang: "en", malaria: "areas", shots: ["Hepatitis A", "Typhoid"], rides: ["Uber", "Bolt"], pay: "card", roam: "no", cdc: "south-africa" },
  MG: { lang: "mg", also: "fr", malaria: "yes", dengue: true, shots: ["Hepatitis A", "Typhoid"], rides: ["A driver with car, booked ahead"], pay: "cash", roam: "no", cdc: "madagascar" },
  MU: { lang: "cr", also: "en", malaria: "none", dengue: true, shots: ["Hepatitis A"], rides: ["Yugo", "Taxis", "Rent a car"], pay: "card", roam: "no", cdc: "mauritius" },
  SC: { lang: "cr", also: "en", malaria: "none", dengue: true, shots: ["Hepatitis A"], rides: ["Rent a car", "Ferries between islands"], pay: "card", roam: "no", cdc: "seychelles" },
  MV: { lang: "dv", malaria: "none", dengue: true, shots: ["Hepatitis A"], rides: ["Seaplane or speedboat, booked by the resort"], pay: "card", roam: "no", modest: true, cdc: "maldives" },
  ID: { lang: "id", malaria: "areas", dengue: true, shots: ["Hepatitis A", "Typhoid"], rides: ["Grab", "Gojek", "Bluebird taxis"], pay: "mixed", roam: "no", modest: true, cdc: "indonesia" },
  TH: { lang: "th", malaria: "rare", dengue: true, shots: ["Hepatitis A", "Typhoid"], rides: ["Grab", "Bolt"], pay: "mixed", roam: "no", modest: true, idp: true, cdc: "thailand" },
  VN: { lang: "vi", malaria: "rare", dengue: true, shots: ["Hepatitis A", "Typhoid"], rides: ["Grab", "Xanh SM", "Be"], pay: "mixed", roam: "no", modest: true, cdc: "vietnam" },
  KH: { lang: "km", malaria: "areas", dengue: true, shots: ["Hepatitis A", "Typhoid"], rides: ["Grab", "PassApp"], pay: "cash", roam: "no", modest: true, cdc: "cambodia" },
  MY: { lang: "ms", also: "en", malaria: "areas", dengue: true, shots: ["Hepatitis A", "Typhoid"], rides: ["Grab"], pay: "mixed", roam: "no", modest: true, cdc: "malaysia" },
  PH: { lang: "tl", also: "en", malaria: "areas", dengue: true, shots: ["Hepatitis A", "Typhoid"], rides: ["Grab", "Tricycles (agree the fare)"], pay: "cash", roam: "no", cdc: "philippines" },
  LK: { lang: "si", also: "en", malaria: "none", dengue: true, shots: ["Hepatitis A", "Typhoid"], rides: ["PickMe", "Uber", "A driver for the loop"], pay: "mixed", roam: "no", modest: true, cdc: "sri-lanka" },
  IN: { lang: "hi", also: "en", malaria: "areas", dengue: true, shots: ["Hepatitis A", "Typhoid"], rides: ["Uber", "Ola", "A driver for the loop"], pay: "mixed", roam: "no", modest: true, cdc: "india" },
  JP: { lang: "ja", malaria: "none", rides: ["GO", "Uber (taxis)", "Trains, with a Suica card in your phone"], pay: "mixed", roam: "no", idp: true, cdc: "japan" },
  KR: { lang: "ko", malaria: "none", rides: ["Kakao T", "Uber (UT)", "Naver Map or KakaoMap: Google Maps barely works"], pay: "card", roam: "no", idp: true, cdc: "south-korea" },
  TW: { lang: "zh", malaria: "none", dengue: true, rides: ["Uber", "55688 Taxi", "EasyCard for trains"], pay: "mixed", roam: "no", idp: true, cdc: "taiwan" },
  AU: { lang: "en", malaria: "none", dengue: true, rides: ["Uber", "DiDi"], pay: "card", roam: "no", cdc: "australia" },
  NZ: { lang: "en", malaria: "none", rides: ["Uber", "Rent a car or camper"], pay: "card", roam: "no", cdc: "new-zealand" },
  FJ: { lang: "fj", also: "en", malaria: "none", dengue: true, shots: ["Hepatitis A", "Typhoid"], rides: ["Resort boats", "Taxis (agree the fare)"], pay: "mixed", roam: "no", cdc: "fiji" },
};

/** Where the country-wide malaria line is wrong for the place itself. */
export const MALARIA_HERE: Record<string, Malaria> = {
  bali: "none", komodo: "yes", "raja-ampat": "yes", "thailand-islands": "none", krabi: "none", "chiang-mai": "rare",
  langkawi: "none", borneo: "areas", palawan: "areas", kerala: "rare", rajasthan: "areas", "cape-town": "none",
  cartagena: "rare", peru: "none", galapagos: "none", namibia: "areas", angkor: "rare", vietnam: "rare",
};

/** Altitude worth a word. */
export const ALTITUDE: Record<string, number> = { peru: 3400, zermatt: 1600, chamonix: 1035, dolomites: 1236 };
