export type TeamId = "FWC" | "CocaCola";

export type TeamCollection = Record<string, boolean>;
export type CountryCollection = Record<string, boolean>;
export type DuplicateCollection = Record<string, number>;

export type DuplicatesState = {
  teams: Record<TeamId, DuplicateCollection>;
  countries: Record<string, DuplicateCollection>;
};

export type CollectionState = {
  teams: Record<TeamId, TeamCollection>;
  countries: Record<string, CountryCollection>;
  duplicates: DuplicatesState;
};

export const countryStickerNumbers = Array.from({ length: 20 }, (_, index) =>
  String(index + 1),
);

export const teamSections = [
  {
    id: "FWC",
    title: "FWC",
    sheetName: "FWC",
    accent: "from-emerald-400 via-lime-300 to-yellow-200",
    items: Array.from({ length: 20 }, (_, index) => `FWC ${String(index).padStart(2, "0")}`),
  },
  {
    id: "CocaCola",
    title: "Coca-Cola",
    sheetName: "CocaCola",
    accent: "from-rose-500 via-red-500 to-orange-300",
    items: Array.from({ length: 12 }, (_, index) => `CC ${index + 1}`),
  },
] as const satisfies ReadonlyArray<{
  id: TeamId;
  title: string;
  sheetName: string;
  accent: string;
  items: string[];
}>;

export const countries = [
  { name: "MÉXICO", flag: "🇲🇽" },
  { name: "ÁFRICA DO SUL", flag: "🇿🇦" },
  { name: "REPÚBLICA DA COREIA", flag: "🇰🇷" },
  { name: "REPÚBLICA CHECA", flag: "🇨🇿" },
  { name: "CANADÁ", flag: "🇨🇦" },
  { name: "BÓSNIA E HERZEGOVINA", flag: "🇧🇦" },
  { name: "QATAR", flag: "🇶🇦" },
  { name: "SUIÇA", flag: "🇨🇭" },
  { name: "BRASIL", flag: "🇧🇷" },
  { name: "MARROCOS", flag: "🇲🇦" },
  { name: "HAITI", flag: "🇭🇹" },
  { name: "ESCÓCIA", flag: "🏴" },
  { name: "ESTADOS UNIDOS", flag: "🇺🇸" },
  { name: "PARAGUAI", flag: "🇵🇾" },
  { name: "AUSTRÁLIA", flag: "🇦🇺" },
  { name: "TURQUIA", flag: "🇹🇷" },
  { name: "ALEMANHA", flag: "🇩🇪" },
  { name: "CURAÇAO", flag: "🇨🇼" },
  { name: "COSTA DE MARFIM", flag: "🇨🇮" },
  { name: "EQUADOR", flag: "🇪🇨" },
  { name: "PAÍSES BAIXOS", flag: "🇳🇱" },
  { name: "JAPÃO", flag: "🇯🇵" },
  { name: "SUÉCIA", flag: "🇸🇪" },
  { name: "TUNÍSIA", flag: "🇹🇳" },
  { name: "BÉLGICA", flag: "🇧🇪" },
  { name: "EGITO", flag: "🇪🇬" },
  { name: "IRÃO", flag: "🇮🇷" },
  { name: "NOVA ZELÂNDIA", flag: "🇳🇿" },
  { name: "ESPANHA", flag: "🇪🇸" },
  { name: "CABO VERDE", flag: "🇨🇻" },
  { name: "ARÁBIA SAUDITA", flag: "🇸🇦" },
  { name: "URUGUAI", flag: "🇺🇾" },
  { name: "FRANÇA", flag: "🇫🇷" },
  { name: "SENEGAL", flag: "🇸🇳" },
  { name: "IRAQUE", flag: "🇮🇶" },
  { name: "NORUEGA", flag: "🇳🇴" },
  { name: "ARGENTINA", flag: "🇦🇷" },
  { name: "ALGÉRIA", flag: "🇩🇿" },
  { name: "ÁUSTRIA", flag: "🇦🇹" },
  { name: "JORDÂNIA", flag: "🇯🇴" },
  { name: "PORTUGAL", flag: "🇵🇹" },
  { name: "CONGO", flag: "🇨🇬" },
  { name: "UZBEQUISTÃO", flag: "🇺🇿" },
  { name: "COLOMBIA", flag: "🇨🇴" },
  { name: "INGLATERRA", flag: "🏴" },
  { name: "CROÁCIA", flag: "🇭🇷" },
  { name: "GHANA", flag: "🇬🇭" },
  { name: "PANAMÁ", flag: "🇵🇦" },
] as const;

function createEmptyDuplicateState(): DuplicatesState {
  return {
    teams: {
      FWC: Object.fromEntries(teamSections[0].items.map((item) => [item, 0])),
      CocaCola: Object.fromEntries(teamSections[1].items.map((item) => [item, 0])),
    },
    countries: Object.fromEntries(
      countries.map((country) => [
        country.name,
        Object.fromEntries(countryStickerNumbers.map((sticker) => [sticker, 0])),
      ]),
    ),
  };
}

export function createEmptyCollectionState(): CollectionState {
  return {
    teams: {
      FWC: Object.fromEntries(teamSections[0].items.map((item) => [item, false])),
      CocaCola: Object.fromEntries(teamSections[1].items.map((item) => [item, false])),
    },
    countries: Object.fromEntries(
      countries.map((country) => [
        country.name,
        Object.fromEntries(countryStickerNumbers.map((sticker) => [sticker, false])),
      ]),
    ),
    duplicates: createEmptyDuplicateState(),
  };
}

export function parseCheckedValue(value: unknown): boolean {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "number") {
    return value !== 0;
  }

  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (!normalized) {
      return false;
    }

    return [
      "true",
      "1",
      "x",
      "yes",
      "y",
      "checked",
      "sim",
      "s",
      "✓",
      "✔",
    ].includes(normalized);
  }

  return false;
}

export function parseDuplicateValue(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(0, Math.floor(value));
  }

  if (typeof value === "string") {
    const normalized = value.trim();
    if (!normalized) {
      return 0;
    }

    const numericValue = Number(normalized);
    if (Number.isFinite(numericValue)) {
      return Math.max(0, Math.floor(numericValue));
    }
  }

  return 0;
}

export function mergeCollectionState(input: unknown): CollectionState {
  const base = createEmptyCollectionState();

  if (!input || typeof input !== "object") {
    return base;
  }

  const candidate = input as {
    teams?: Record<string, Record<string, unknown>>;
    countries?: Record<string, Record<string, unknown>>;
    duplicates?: {
      teams?: Record<string, Record<string, unknown>>;
      countries?: Record<string, Record<string, unknown>>;
    };
  };

  for (const section of teamSections) {
    const incomingTeam = candidate.teams?.[section.id] ?? {};
    const incomingTeamDuplicates = candidate.duplicates?.teams?.[section.id] ?? {};

    for (const item of section.items) {
      base.teams[section.id][item] = parseCheckedValue(incomingTeam[item]);
      base.duplicates.teams[section.id][item] = parseDuplicateValue(incomingTeamDuplicates[item]);
    }
  }

  for (const country of countries) {
    const incomingCountry = candidate.countries?.[country.name] ?? {};
    const incomingCountryDuplicates = candidate.duplicates?.countries?.[country.name] ?? {};

    for (const sticker of countryStickerNumbers) {
      base.countries[country.name][sticker] = parseCheckedValue(incomingCountry[sticker]);
      base.duplicates.countries[country.name][sticker] = parseDuplicateValue(
        incomingCountryDuplicates[sticker],
      );
    }
  }

  return base;
}

export function countCheckedEntries(values: Record<string, boolean>): number {
  return Object.values(values).filter(Boolean).length;
}

export function countDuplicateEntries(values: Record<string, number>): number {
  return Object.values(values).reduce((sum, value) => sum + value, 0);
}

export function countDuplicateSlots(values: Record<string, number>): number {
  return Object.values(values).filter((value) => value > 0).length;
}

export function countTotalCollected(state: CollectionState): number {
  const teamTotal = teamSections.reduce(
    (sum, section) => sum + countCheckedEntries(state.teams[section.id]),
    0,
  );
  const countryTotal = countries.reduce(
    (sum, country) => sum + countCheckedEntries(state.countries[country.name]),
    0,
  );

  return teamTotal + countryTotal;
}

export function countTotalDuplicates(state: CollectionState): number {
  const teamTotal = teamSections.reduce(
    (sum, section) => sum + countDuplicateEntries(state.duplicates.teams[section.id]),
    0,
  );
  const countryTotal = countries.reduce(
    (sum, country) => sum + countDuplicateEntries(state.duplicates.countries[country.name]),
    0,
  );

  return teamTotal + countryTotal;
}

export function countTotalDuplicateSlots(state: CollectionState): number {
  const teamTotal = teamSections.reduce(
    (sum, section) => sum + countDuplicateSlots(state.duplicates.teams[section.id]),
    0,
  );
  const countryTotal = countries.reduce(
    (sum, country) => sum + countDuplicateSlots(state.duplicates.countries[country.name]),
    0,
  );

  return teamTotal + countryTotal;
}

export function countTotalStickers(): number {
  const teamTotal = teamSections.reduce((sum, section) => sum + section.items.length, 0);
  return teamTotal + countries.length * countryStickerNumbers.length;
}
