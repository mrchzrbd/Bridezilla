/**
 * Marc's gift setup.
 *
 * This is the "status quo" the couple lands on the first time they open the
 * app, and what "Restore Marc's setup" in the account center brings back.
 * Everything here can be changed by the couple inside the app.
 *
 * Nationalities use ISO 3166-1 alpha-2 codes (FR, DZ, LB, US...).
 * Never put passport numbers here: the app never needs them.
 */
export const GIFT = {
  /** shown on the gift reveal and in the account center */
  note: {
    en: "Merry Christmas, you two! Planning a wedding is a lot, so the honeymoon gets its own calm little headquarters. Everything is in here: ideas, decisions, bookings and every detail. Have fun, and remember: the bride is always right. Love, Marc",
    fr: "Joyeux Noël à vous deux ! Organiser un mariage, c'est beaucoup, alors la lune de miel a son propre petit QG, au calme. Tout est ici : les idées, les décisions, les réservations et chaque détail. Amusez-vous bien, et n'oubliez pas : la mariée a toujours raison. Bisous, Marc",
  },
  from: "Marc",
  wedding: {
    date: "2027-07-17",
    place: "Le Plessis-Robinson & Limours",
  },
  home: {
    city: "Le Plessis-Robinson",
    airports: ["CDG", "ORY"],
  },
  travellers: [
    {
      id: "a",
      name: "Sarah",
      nickname: { en: "The Bridezilla", fr: "La Bridezilla" },
      role: "bride" as const,
      language: "fr" as const,
      nationalities: ["LB", "AM"] as string[],
      titreDeSejour: true,
    },
    {
      id: "b",
      name: "Cédric",
      nickname: { en: "The groom who never dares object", fr: "Le marié qui n'ose jamais contredire" },
      role: "groom" as const,
      language: "fr" as const,
      nationalities: ["FR"] as string[],
      titreDeSejour: false,
    },
  ],
  trip: {
    /** honeymoon usually starts a day or two after the wedding */
    earliestStart: "2027-07-19",
    nights: 12,
    budget: 8000,
    currency: "EUR",
  },
};
