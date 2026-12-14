/**
 * France Diplomatie "Conseils aux voyageurs" page slug per country
 * (https://www.diplomatie.gouv.fr/fr/information-par-pays/<slug>/...).
 * French territories have no page (null). The build checks each one exists.
 */
export const ADVISORY_SLUG: Record<string, string | null> = {
  GR: "grece", IT: "italie", CH: "suisse", PT: "portugal", ES: "espagne", HR: "croatie", FR: null,
  IS: "islande", NO: "norvege", MV: "maldives", MU: "maurice", SC: "seychelles", ID: "indonesie",
  TH: "thailande", LK: "sri-lanka", JP: "japon", VN: "vietnam", MA: "maroc", TZ: "tanzanie",
  ZA: "afrique-du-sud", MX: "mexique", CR: "costa-rica", PF: null, US: "etats-unis", CA: "canada",
  MT: "malte", ME: "montenegro", AL: "albanie", TR: "turquie", GB: "royaume-uni", IE: "irlande",
  AT: "autriche", HU: "hongrie", SI: "slovenie", FI: "finlande", SE: "suede", FO: "danemark",
  EG: "egypte", JO: "jordanie", OM: "oman", KE: "kenya", BW: "botswana", NA: "namibie", RE: null,
  MG: "madagascar", IN: "inde", PH: "philippines", KH: "cambodge", MY: "malaisie", KR: "coree-du-sud",
  TW: "taiwan", CL: "chili", PE: "perou", EC: "equateur", CO: "colombie", LC: "sainte-lucie",
  GP: null, MQ: null, FJ: "fidji", NZ: "nouvelle-zelande", AU: "australie",
};

export const advisoryUrl = (slug: string, page: "alerts" | "security" | "entry" = "alerts") =>
  `https://www.diplomatie.gouv.fr/fr/information-par-pays/${slug}/${page === "alerts" ? "dernieres-minutes-et-alertes" : page === "security" ? "conseils-aux-voyageurs-securite" : "conseils-aux-voyageurs-entree-sejour"}`;
