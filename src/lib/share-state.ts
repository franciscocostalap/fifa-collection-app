import {
  countries,
  countryStickerNumbers,
  createEmptyCollectionState,
  mergeCollectionState,
  teamSections,
  type CollectionState,
} from "@/lib/collection-schema";

type SharePayload = {
  v: 1;
  t?: number[][];
  c?: Array<[number, number[]]>;
  dt?: Array<Array<[number, number]>>;
  dc?: Array<[number, Array<[number, number]>]>;
};

function toBase64Url(value: string): string {
  const encoded = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of encoded) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string): string {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeCollectionToHash(state: CollectionState): string {
  const payload: SharePayload = { v: 1 };

  const teamChecks = teamSections.map((section) =>
    section.items.flatMap((item, index) => (state.teams[section.id][item] ? [index] : [])),
  );
  if (teamChecks.some((items) => items.length > 0)) {
    payload.t = teamChecks;
  }

  const countryChecks = countries.flatMap((country, countryIndex) => {
    const checked = countryStickerNumbers.flatMap((sticker, stickerIndex) =>
      state.countries[country.name][sticker] ? [stickerIndex] : [],
    );
    return checked.length > 0 ? ([[countryIndex, checked]] as Array<[number, number[]]>) : [];
  });
  if (countryChecks.length > 0) {
    payload.c = countryChecks;
  }

  const teamDuplicates = teamSections.map((section) =>
    section.items.flatMap((item, index) => {
      const count = state.duplicates.teams[section.id][item];
      return count > 0 ? ([[index, count]] as Array<[number, number]>) : [];
    }),
  );
  if (teamDuplicates.some((items) => items.length > 0)) {
    payload.dt = teamDuplicates;
  }

  const countryDuplicates = countries.flatMap((country, countryIndex) => {
    const duplicates = countryStickerNumbers.flatMap((sticker, stickerIndex) => {
      const count = state.duplicates.countries[country.name][sticker];
      return count > 0 ? ([[stickerIndex, count]] as Array<[number, number]>) : [];
    });
    return duplicates.length > 0
      ? ([[countryIndex, duplicates]] as Array<[number, Array<[number, number]>]>)
      : [];
  });
  if (countryDuplicates.length > 0) {
    payload.dc = countryDuplicates;
  }

  return toBase64Url(JSON.stringify(payload));
}

export function decodeCollectionFromHash(hash: string): CollectionState | null {
  const rawValue = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!rawValue) {
    return null;
  }

  const payload = JSON.parse(fromBase64Url(rawValue)) as SharePayload;
  if (payload.v !== 1) {
    return null;
  }

  const state = createEmptyCollectionState();

  for (const [sectionIndex, checkedIndexes] of (payload.t ?? []).entries()) {
    const section = teamSections[sectionIndex];
    if (!section) {
      continue;
    }

    for (const itemIndex of checkedIndexes) {
      const item = section.items[itemIndex];
      if (item) {
        state.teams[section.id][item] = true;
      }
    }
  }

  for (const [countryIndex, checkedIndexes] of payload.c ?? []) {
    const country = countries[countryIndex];
    if (!country) {
      continue;
    }

    for (const stickerIndex of checkedIndexes) {
      const sticker = countryStickerNumbers[stickerIndex];
      if (sticker) {
        state.countries[country.name][sticker] = true;
      }
    }
  }

  for (const [sectionIndex, duplicates] of (payload.dt ?? []).entries()) {
    const section = teamSections[sectionIndex];
    if (!section) {
      continue;
    }

    for (const [itemIndex, count] of duplicates) {
      const item = section.items[itemIndex];
      if (item && Number.isFinite(count)) {
        state.duplicates.teams[section.id][item] = Math.max(0, Math.floor(count));
      }
    }
  }

  for (const [countryIndex, duplicates] of payload.dc ?? []) {
    const country = countries[countryIndex];
    if (!country) {
      continue;
    }

    for (const [stickerIndex, count] of duplicates) {
      const sticker = countryStickerNumbers[stickerIndex];
      if (sticker && Number.isFinite(count)) {
        state.duplicates.countries[country.name][sticker] = Math.max(0, Math.floor(count));
      }
    }
  }

  return mergeCollectionState(state);
}
