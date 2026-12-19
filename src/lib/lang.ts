import type { Lang } from "./model";

const AR = /[\u0600-\u06FF\u0750-\u077F]/;
const HY = /[\u0530-\u058F]/;
const LB_ARTISTS = /fairuz|fayrouz|wadih|safi|nancy ajram|wael kfoury|wael jassar|ragheb|alama|elissa|najwa karam|haifa|assi|hallani|fares karam|myriam fares|melhem|zein|amr diab|tamer hosny|mohamed (ramadan|hamaki|mounir)|marwan khoury|ziad rahbani|majida|julia boutros|sabah|kadim|saber rebai|rahbani|carole samaha|nawal|ramy ayach|joseph attieh|walid toufic|georges wassouf|fadel|abdel halim|um kulthum|oum kalthoum|warda|ehab tawfik|hakim|cheb|saad lamjarred|balti|dabke|zaffe|zaffet|darbuka|tabl/i;
const AM_ARTISTS = /harout|pamboukjian|\barame\b|sirusho|kochari|shalakho|armenchik|tata simonyan|aram asatryan|\bsevak\b|iveta|\bandre\b|lilit hovhannisyan|razmik amyan|arsen safaryan|forsh|el\s?bro|djivan|komitas|duduk|\bavo\b|ruben hakhverdyan|nune yesayan|christine pepelyan|super sako|mihran|karnig|leon nalbandyan|armenian/i;
const FR_GENRE = /fran[cç]ais|french|variet|chanson/i;
const FR_WORDS = /\b(le|la|les|je|tu|mon|ma|mes|de|des|du|une|est|pas|qui|toi|moi|amour|nous|vous|quand|tout|c'est|j'ai|l'|d')\b/i;

/** A first guess; anyone can change it with one tap. */
export function guessLang(t: { title: string; artist: string; genre?: string; album?: string }): Lang {
  const s = `${t.title} ${t.artist} ${t.album ?? ""}`;
  if (HY.test(s)) return "am";
  if (AM_ARTISTS.test(s)) return "am";
  if (AR.test(s)) return "lb";
  if (LB_ARTISTS.test(s) || /arab|khaleeji|tarab|levant|mahraganat/i.test(t.genre ?? "")) return "lb";
  if (FR_GENRE.test(t.genre ?? "")) return "fr";
  if (/aznavour|piaf|brel|dassin|goldman|sardou|cloclo|claude fran|johnny hallyday|stromae|angèle|angele|aya nakamura|zaz|indila|vianney|christophe ma|kendji|soprano|m pokora|louane|julien dor|clara luciani|dalida|gainsbourg|trenet|souchon|voulzy|cabrel|polnareff|gims|jul|ninho|images|patrick bruel|garou|vitaa|slimane|calogero/i.test(t.artist)) return "fr";
  if (FR_WORDS.test(t.title) && !/\b(the|you|love|me|my)\b/i.test(t.title)) return "fr";
  if (/latin|reggaeton|salsa|bossa|brazil|flamenco|italian|greek|turkish|bollywood|afro/i.test(t.genre ?? "")) return "other";
  return "en";
}
