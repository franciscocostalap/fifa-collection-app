"use client";

import { AnimatePresence, motion } from "framer-motion";
import { startTransition, useDeferredValue, useEffect, useId, useState } from "react";

import {
  countries,
  countryStickerNumbers,
  countCheckedEntries,
  countDuplicateEntries,
  countDuplicateSlots,
  countTotalCollected,
  countTotalDuplicates,
  countTotalDuplicateSlots,
  countTotalStickers,
  createEmptyCollectionState,
  mergeCollectionState,
  teamSections,
  type CollectionState,
  type TeamId,
} from "@/lib/collection-schema";
import { decodeCollectionFromHash, encodeCollectionToHash } from "@/lib/share-state";

const storageKey = "fifa-collection-session-v3";

type AppTab = "overview" | "countries" | "special" | "repeats";
type CountryFilter = "all" | "missing" | "complete";
type RepeatFilter = "all" | "with-repeats";

const appTabs: Array<{ id: AppTab; label: string; detail: string }> = [
  { id: "overview", label: "Overview", detail: "Progress and metrics" },
  { id: "countries", label: "Countries", detail: "National team checklists" },
  { id: "special", label: "Special Sets", detail: "FWC and Coca-Cola" },
  { id: "repeats", label: "Repeated", detail: "Duplicate sticker tracker" },
];

function normalizeSearchValue(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

function downloadBlob(blob: Blob, fileName: string) {
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(href);
}

function StatusMessage({ message }: { message: string }) {
  return (
    <AnimatePresence mode="wait">
      <motion.p
        key={message}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        className="text-sm text-white/72"
      >
        {message}
      </motion.p>
    </AnimatePresence>
  );
}

function StickerChip({
  checked,
  label,
  onToggle,
}: {
  checked: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`group relative flex h-12 w-full items-center justify-center rounded-2xl border text-sm font-semibold transition ${
        checked
          ? "border-emerald-200 bg-emerald-400/90 text-slate-950 shadow-[0_14px_28px_-16px_rgba(52,211,153,0.9)]"
          : "border-white/12 bg-white/6 text-white/78 hover:border-sky-300/45 hover:bg-white/10"
      }`}
    >
      <span className="relative z-10">{label}</span>
      <span
        className={`absolute right-2 top-2 text-xs transition ${
          checked ? "text-slate-950" : "text-transparent group-hover:text-white/30"
        }`}
      >
        ✓
      </span>
    </button>
  );
}

function DuplicateStepper({
  label,
  value,
  onDecrement,
  onIncrement,
}: {
  label: string;
  value: number;
  onDecrement: () => void;
  onIncrement: () => void;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/6 p-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-white">{label}</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDecrement}
            disabled={value === 0}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/12 bg-black/22 text-base font-semibold text-white transition hover:border-white/24 hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-40"
          >
            -
          </button>
          <div className="min-w-10 text-center text-lg font-semibold text-cyan-200">{value}</div>
          <button
            type="button"
            onClick={onIncrement}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-cyan-300/35 bg-cyan-300 text-base font-semibold text-slate-950 transition hover:scale-[1.04]"
          >
            +
          </button>
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-[1.75rem] border border-white/10 bg-slate-950/72 p-5">
      <p className="text-xs uppercase tracking-[0.25em] text-white/42">{label}</p>
      <p className="mt-4 text-4xl font-semibold text-white">{value}</p>
      <p className="mt-2 text-sm text-white/62">{detail}</p>
    </div>
  );
}

function SectionCard({
  title,
  eyebrow,
  accent,
  count,
  total,
  children,
}: {
  title: string;
  eyebrow: string;
  accent: string;
  count: number;
  total: number;
  children: React.ReactNode;
}) {
  const percent = total === 0 ? 0 : Math.round((count / total) * 100);

  return (
    <motion.section
      layout
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950/72 shadow-[0_25px_80px_-45px_rgba(15,23,42,1)] backdrop-blur"
    >
      <div className={`h-2 w-full bg-gradient-to-r ${accent}`} />
      <div className="space-y-6 p-6 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.35em] text-white/40">
              {eyebrow}
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white">{title}</h2>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/6 px-4 py-3 text-right">
            <p className="text-xs uppercase tracking-[0.25em] text-white/45">Progress</p>
            <p className="mt-1 text-2xl font-semibold text-white">
              {count}
              <span className="text-base text-white/45">/{total}</span>
            </p>
            <p className="text-sm text-emerald-300">{percent}% done</p>
          </div>
        </div>
        {children}
      </div>
    </motion.section>
  );
}

export function CollectionApp() {
  const fileInputId = useId();
  const [activeTab, setActiveTab] = useState<AppTab>("overview");
  const [collection, setCollection] = useState<CollectionState>(createEmptyCollectionState);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isCopyingLink, setIsCopyingLink] = useState(false);
  const [status, setStatus] = useState(
    "Session storage is enabled. Progress stays in this browser session.",
  );
  const [countrySearch, setCountrySearch] = useState("");
  const [repeatSearch, setRepeatSearch] = useState("");
  const [countryFilter, setCountryFilter] = useState<CountryFilter>("all");
  const [repeatFilter, setRepeatFilter] = useState<RepeatFilter>("all");
  const deferredCountrySearch = useDeferredValue(countrySearch);
  const deferredRepeatSearch = useDeferredValue(repeatSearch);

  useEffect(() => {
    let nextCollection: CollectionState | null = null;
    let nextStatus = "Session storage is enabled. Progress stays in this browser session.";

    try {
      const fromHash = decodeCollectionFromHash(window.location.hash);
      if (fromHash) {
        nextCollection = fromHash;
        nextStatus = "Collection loaded from a shared link.";
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      } else {
        const raw = sessionStorage.getItem(storageKey);
        if (raw) {
          nextCollection = mergeCollectionState(JSON.parse(raw));
          nextStatus = "Collection restored from this session.";
        }
      }
    } catch {
      sessionStorage.removeItem(storageKey);
      nextStatus = "Saved or shared collection data was invalid and has been reset.";
    }

    queueMicrotask(() => {
      startTransition(() => {
        if (nextCollection) {
          setCollection(nextCollection);
        }
        setStatus(nextStatus);
        setIsHydrated(true);
      });
    });
  }, []);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    sessionStorage.setItem(storageKey, JSON.stringify(collection));
  }, [collection, isHydrated]);

  const totalCollected = countTotalCollected(collection);
  const totalStickers = countTotalStickers();
  const totalDuplicates = countTotalDuplicates(collection);
  const totalDuplicateSlots = countTotalDuplicateSlots(collection);
  const completion = Math.round((totalCollected / totalStickers) * 100);
  const completedCountries = countries.filter(
    (country) =>
      countCheckedEntries(collection.countries[country.name]) === countryStickerNumbers.length,
  ).length;
  const repeatedCountries = countries.filter(
    (country) => countDuplicateEntries(collection.duplicates.countries[country.name]) > 0,
  ).length;
  const repeatedSpecials = teamSections.reduce(
    (sum, section) => sum + countDuplicateSlots(collection.duplicates.teams[section.id]),
    0,
  );

  const visibleCountries = countries.filter((country) => {
    const matchesSearch = normalizeSearchValue(country.name).includes(
      normalizeSearchValue(deferredCountrySearch),
    );

    if (!matchesSearch) {
      return false;
    }

    const checked = countCheckedEntries(collection.countries[country.name]);
    if (countryFilter === "missing") {
      return checked < countryStickerNumbers.length;
    }

    if (countryFilter === "complete") {
      return checked === countryStickerNumbers.length;
    }

    return true;
  });

  const visibleRepeatedCountries = countries.filter((country) => {
    const matchesSearch = normalizeSearchValue(country.name).includes(
      normalizeSearchValue(deferredRepeatSearch),
    );

    if (!matchesSearch) {
      return false;
    }

    if (repeatFilter === "with-repeats") {
      return countDuplicateEntries(collection.duplicates.countries[country.name]) > 0;
    }

    return true;
  });

  function toggleTeamSticker(teamId: TeamId, item: string) {
    setCollection((current) => ({
      ...current,
      teams: {
        ...current.teams,
        [teamId]: {
          ...current.teams[teamId],
          [item]: !current.teams[teamId][item],
        },
      },
    }));
  }

  function toggleCountrySticker(countryName: string, sticker: string) {
    setCollection((current) => ({
      ...current,
      countries: {
        ...current.countries,
        [countryName]: {
          ...current.countries[countryName],
          [sticker]: !current.countries[countryName][sticker],
        },
      },
    }));
  }

  function updateTeamDuplicate(teamId: TeamId, item: string, delta: number) {
    setCollection((current) => ({
      ...current,
      duplicates: {
        ...current.duplicates,
        teams: {
          ...current.duplicates.teams,
          [teamId]: {
            ...current.duplicates.teams[teamId],
            [item]: Math.max(0, current.duplicates.teams[teamId][item] + delta),
          },
        },
      },
    }));
  }

  function updateCountryDuplicate(countryName: string, sticker: string, delta: number) {
    setCollection((current) => ({
      ...current,
      duplicates: {
        ...current.duplicates,
        countries: {
          ...current.duplicates.countries,
          [countryName]: {
            ...current.duplicates.countries[countryName],
            [sticker]: Math.max(0, current.duplicates.countries[countryName][sticker] + delta),
          },
        },
      },
    }));
  }

  async function copyShareLink() {
    setIsCopyingLink(true);

    try {
      const hash = encodeCollectionToHash(collection);
      const url = `${window.location.origin}${window.location.pathname}#${hash}`;
      await navigator.clipboard.writeText(url);
      window.history.replaceState(null, "", `#${hash}`);
      setStatus("Share link copied. Anyone with it can load this collection.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not copy the share link.");
    } finally {
      setIsCopyingLink(false);
    }
  }

  async function handleImport(file: File) {
    setIsImporting(true);
    setStatus(`Importing ${file.name}...`);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/import", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as { error?: string; state?: CollectionState };

      if (!response.ok || !payload.state) {
        throw new Error(payload.error ?? "Import failed.");
      }

      startTransition(() => setCollection(mergeCollectionState(payload.state)));
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      setStatus(`Imported ${file.name}.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Import failed.");
    } finally {
      setIsImporting(false);
    }
  }

  async function handleExport() {
    setIsExporting(true);
    setStatus("Building Excel export...");

    try {
      const response = await fetch("/api/export", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ state: collection }),
      });

      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        throw new Error(payload.error ?? "Export failed.");
      }

      const blob = await response.blob();
      downloadBlob(blob, "fifa_collection_export.xlsx");
      setStatus("Excel export downloaded.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Export failed.");
    } finally {
      setIsExporting(false);
    }
  }

  function resetCollection() {
    sessionStorage.removeItem(storageKey);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setCollection(createEmptyCollectionState());
    setStatus("Collection reset for this session.");
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top,#17315d_0%,#09111f_37%,#05070d_100%)] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,rgba(56,189,248,0.18),transparent_30%,rgba(244,114,182,0.14)_70%,transparent)]" />
      <div className="pointer-events-none absolute -left-24 top-24 h-72 w-72 rounded-full bg-cyan-400/14 blur-3xl" />
      <div className="pointer-events-none absolute bottom-8 right-0 h-96 w-96 rounded-full bg-fuchsia-400/10 blur-3xl" />

      <div className="relative flex w-full max-w-none flex-col gap-8 px-4 py-8 sm:px-6 xl:px-8 2xl:px-12">
        <motion.section
          initial={{ opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="overflow-hidden rounded-[2.25rem] border border-white/10 bg-white/8 shadow-[0_30px_120px_-55px_rgba(34,211,238,0.5)] backdrop-blur-xl"
        >
          <div className="grid gap-8 px-6 py-8 xl:grid-cols-[1.25fr_0.75fr] xl:px-10 xl:py-10">
            <div className="space-y-6">
              <div className="inline-flex items-center rounded-full border border-white/12 bg-black/18 px-4 py-2 text-xs font-semibold uppercase tracking-[0.35em] text-cyan-100/80">
                FIFA Sticker Collection
              </div>
              <div className="space-y-4">
                <h1 className="max-w-4xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                  Organize the album properly with tabs, full-width repeat tracking, and shareable links.
                </h1>
                <p className="max-w-3xl text-base leading-8 text-white/72 sm:text-lg">
                  Keep progress separate from checklists, track repeats in a dedicated tab, export
                  back into Excel, and generate a share hash so friends can open the same collection
                  from a link.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <label
                  htmlFor={fileInputId}
                  className="inline-flex cursor-pointer items-center rounded-full border border-cyan-300/30 bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:scale-[1.02]"
                >
                  {isImporting ? "Importing..." : "Import Excel"}
                </label>
                <input
                  id={fileInputId}
                  type="file"
                  accept=".xlsx"
                  className="hidden"
                  disabled={isImporting}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) {
                      void handleImport(file);
                    }
                    event.currentTarget.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => void handleExport()}
                  disabled={isExporting}
                  className="rounded-full border border-white/14 bg-white/8 px-5 py-3 text-sm font-semibold text-white transition hover:border-white/24 hover:bg-white/12 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isExporting ? "Exporting..." : "Export Excel"}
                </button>
                <button
                  type="button"
                  onClick={() => void copyShareLink()}
                  disabled={isCopyingLink}
                  className="rounded-full border border-white/14 bg-white/8 px-5 py-3 text-sm font-semibold text-white transition hover:border-white/24 hover:bg-white/12 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isCopyingLink ? "Copying..." : "Copy Share Link"}
                </button>
                <button
                  type="button"
                  onClick={resetCollection}
                  className="rounded-full border border-white/12 px-5 py-3 text-sm font-semibold text-white/75 transition hover:border-rose-300/32 hover:bg-rose-400/10 hover:text-white"
                >
                  Reset session
                </button>
              </div>
              <StatusMessage message={status} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
              <MetricCard
                label="Album progress"
                value={`${completion}%`}
                detail={`${totalCollected} of ${totalStickers} stickers collected`}
              />
              <MetricCard
                label="Repeated copies"
                value={String(totalDuplicates)}
                detail={`${totalDuplicateSlots} sticker slots have duplicates tracked`}
              />
            </div>
          </div>
        </motion.section>

        <div className="grid gap-3 rounded-[2rem] border border-white/10 bg-slate-950/60 p-3 backdrop-blur md:grid-cols-4">
          {appTabs.map((tab) => {
            const active = tab.id === activeTab;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative overflow-hidden rounded-[1.4rem] px-4 py-4 text-left transition ${
                  active
                    ? "text-slate-950"
                    : "bg-white/4 text-white/72 hover:bg-white/8 hover:text-white"
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="tab-highlight"
                    className="absolute inset-0 bg-cyan-300"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                ) : null}
                <span className="relative block text-sm font-semibold">{tab.label}</span>
                <span className="relative mt-1 block text-xs opacity-75">{tab.detail}</span>
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.24 }}
            className="space-y-8"
          >
            {activeTab === "overview" ? (
              <div className="grid gap-8 2xl:grid-cols-[0.9fr_1.1fr]">
                <div className="grid gap-4 md:grid-cols-2">
                  <MetricCard
                    label="Countries done"
                    value={String(completedCountries)}
                    detail={`of ${countries.length} country squads complete`}
                  />
                  <MetricCard
                    label="Session mode"
                    value={isHydrated ? "Browser" : "Loading"}
                    detail="No account needed. Vercel-friendly local persistence."
                  />
                  <MetricCard
                    label="Repeated countries"
                    value={String(repeatedCountries)}
                    detail="Countries with at least one duplicate sticker"
                  />
                  <MetricCard
                    label="Special repeats"
                    value={String(repeatedSpecials)}
                    detail="FWC or Coca-Cola stickers with duplicate copies"
                  />
                </div>

                <SectionCard
                  title="Collection Summary"
                  eyebrow="Overview"
                  accent="from-cyan-300 via-sky-400 to-fuchsia-300"
                  count={totalCollected}
                  total={totalStickers}
                >
                  <div className="grid gap-4 md:grid-cols-2">
                    {teamSections.map((section) => (
                      <div
                        key={section.id}
                        className="rounded-[1.5rem] border border-white/10 bg-white/6 p-5"
                      >
                        <p className="text-xs uppercase tracking-[0.25em] text-white/40">
                          {section.title}
                        </p>
                        <p className="mt-3 text-3xl font-semibold text-white">
                          {countCheckedEntries(collection.teams[section.id])}
                          <span className="text-base text-white/42">/{section.items.length}</span>
                        </p>
                        <p className="mt-2 text-sm text-white/58">
                          {countDuplicateEntries(collection.duplicates.teams[section.id])} repeated
                          copies logged
                        </p>
                      </div>
                    ))}
                    <div className="rounded-[1.5rem] border border-white/10 bg-white/6 p-5 md:col-span-2">
                      <p className="text-xs uppercase tracking-[0.25em] text-white/40">
                        Share format
                      </p>
                      <p className="mt-3 text-lg font-semibold text-white">
                        The `Copy Share Link` button serializes the collection into a compact URL hash.
                      </p>
                      <p className="mt-2 text-sm leading-7 text-white/62">
                        Anyone opening that link loads the same checked stickers and duplicate counts
                        in their browser, with no backend storage required.
                      </p>
                    </div>
                  </div>
                </SectionCard>
              </div>
            ) : null}

            {activeTab === "special" ? (
              <div className="grid gap-8 2xl:grid-cols-2">
                {teamSections.map((section) => {
                  const checked = countCheckedEntries(collection.teams[section.id]);

                  return (
                    <SectionCard
                      key={section.id}
                      title={section.title}
                      eyebrow="Special Set"
                      accent={section.accent}
                      count={checked}
                      total={section.items.length}
                    >
                      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 2xl:grid-cols-5">
                        {section.items.map((item) => (
                          <StickerChip
                            key={item}
                            label={item}
                            checked={collection.teams[section.id][item]}
                            onToggle={() => toggleTeamSticker(section.id, item)}
                          />
                        ))}
                      </div>
                    </SectionCard>
                  );
                })}
              </div>
            ) : null}

            {activeTab === "countries" ? (
              <SectionCard
                title="Countries"
                eyebrow="National Teams"
                accent="from-sky-400 via-cyan-300 to-teal-200"
                count={visibleCountries.reduce(
                  (sum, country) => sum + countCheckedEntries(collection.countries[country.name]),
                  0,
                )}
                total={visibleCountries.length * countryStickerNumbers.length}
              >
                <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                  <div className="flex flex-1 flex-col gap-3 md:flex-row">
                    <input
                      value={countrySearch}
                      onChange={(event) => setCountrySearch(event.target.value)}
                      placeholder="Search country"
                      className="min-w-0 flex-1 rounded-2xl border border-white/12 bg-white/7 px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-cyan-300/45 focus:bg-white/10"
                    />
                    <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-white/6 p-1 text-sm">
                      {[
                        { value: "all", label: "All" },
                        { value: "missing", label: "Missing" },
                        { value: "complete", label: "Complete" },
                      ].map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setCountryFilter(option.value as CountryFilter)}
                          className={`rounded-xl px-3 py-2 font-medium transition ${
                            countryFilter === option.value
                              ? "bg-cyan-300 text-slate-950"
                              : "text-white/70 hover:bg-white/8 hover:text-white"
                          }`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="text-sm text-white/52">
                    Showing {visibleCountries.length} of {countries.length} countries
                  </p>
                </div>

                <motion.div layout className="grid gap-4">
                  {visibleCountries.map((country, index) => {
                    const checked = countCheckedEntries(collection.countries[country.name]);
                    const percent = Math.round((checked / countryStickerNumbers.length) * 100);

                    return (
                      <motion.article
                        layout
                        key={country.name}
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.02, duration: 0.26 }}
                        className="overflow-hidden rounded-[1.75rem] border border-white/10 bg-white/6"
                      >
                        <div className="flex flex-col gap-4 p-5">
                          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                            <div className="flex items-center gap-4">
                              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-2xl">
                                {country.flag}
                              </div>
                              <div>
                                <h3 className="text-xl font-semibold text-white">{country.name}</h3>
                                <p className="text-sm text-white/55">20 stickers per country</p>
                              </div>
                            </div>
                            <div className="min-w-40 rounded-2xl border border-white/10 bg-slate-950/55 px-4 py-3">
                              <div className="flex items-end justify-between gap-4">
                                <div>
                                  <p className="text-xs uppercase tracking-[0.25em] text-white/40">
                                    Completion
                                  </p>
                                  <p className="mt-1 text-2xl font-semibold text-white">
                                    {checked}
                                    <span className="text-base text-white/42">/20</span>
                                  </p>
                                </div>
                                <p className="text-sm font-semibold text-emerald-300">{percent}%</p>
                              </div>
                              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/8">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${percent}%` }}
                                  transition={{ duration: 0.35 }}
                                  className="h-full rounded-full bg-gradient-to-r from-cyan-300 via-sky-400 to-emerald-300"
                                />
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-4 gap-2 md:grid-cols-5 xl:grid-cols-8 2xl:grid-cols-10">
                            {countryStickerNumbers.map((sticker) => (
                              <StickerChip
                                key={`${country.name}-${sticker}`}
                                label={sticker}
                                checked={collection.countries[country.name][sticker]}
                                onToggle={() => toggleCountrySticker(country.name, sticker)}
                              />
                            ))}
                          </div>
                        </div>
                      </motion.article>
                    );
                  })}
                </motion.div>
              </SectionCard>
            ) : null}

            {activeTab === "repeats" ? (
              <div className="space-y-8">
                <div className="grid gap-4 md:grid-cols-3">
                  <MetricCard
                    label="Repeated copies"
                    value={String(totalDuplicates)}
                    detail="Total extra stickers logged"
                  />
                  <MetricCard
                    label="Repeated slots"
                    value={String(totalDuplicateSlots)}
                    detail="Unique sticker slots with at least one duplicate"
                  />
                  <MetricCard
                    label="Countries with repeats"
                    value={String(repeatedCountries)}
                    detail="National teams that have duplicates tracked"
                  />
                </div>

                <div className="grid gap-8 2xl:grid-cols-2">
                  {teamSections.map((section) => (
                    <SectionCard
                      key={`repeat-${section.id}`}
                      title={`${section.title} Repeats`}
                      eyebrow="Special Duplicates"
                      accent={section.accent}
                      count={countDuplicateEntries(collection.duplicates.teams[section.id])}
                      total={Math.max(1, section.items.length * 3)}
                    >
                      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                        {section.items.map((item) => (
                          <DuplicateStepper
                            key={`repeat-${item}`}
                            label={item}
                            value={collection.duplicates.teams[section.id][item]}
                            onDecrement={() => updateTeamDuplicate(section.id, item, -1)}
                            onIncrement={() => updateTeamDuplicate(section.id, item, 1)}
                          />
                        ))}
                      </div>
                    </SectionCard>
                  ))}
                </div>

                <SectionCard
                  title="Country Repeats"
                  eyebrow="National Duplicates"
                  accent="from-fuchsia-300 via-sky-300 to-cyan-300"
                  count={visibleRepeatedCountries.reduce(
                    (sum, country) =>
                      sum + countDuplicateEntries(collection.duplicates.countries[country.name]),
                    0,
                  )}
                  total={Math.max(1, visibleRepeatedCountries.length * 5)}
                >
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                    <div className="flex flex-1 flex-col gap-3 md:flex-row">
                      <input
                        value={repeatSearch}
                        onChange={(event) => setRepeatSearch(event.target.value)}
                        placeholder="Search repeated country"
                        className="min-w-0 flex-1 rounded-2xl border border-white/12 bg-white/7 px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-cyan-300/45 focus:bg-white/10"
                      />
                      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-white/6 p-1 text-sm">
                        {[
                          { value: "all", label: "All" },
                          { value: "with-repeats", label: "With repeats" },
                        ].map((option) => (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => setRepeatFilter(option.value as RepeatFilter)}
                            className={`rounded-xl px-3 py-2 font-medium transition ${
                              repeatFilter === option.value
                                ? "bg-cyan-300 text-slate-950"
                                : "text-white/70 hover:bg-white/8 hover:text-white"
                            }`}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <p className="text-sm text-white/52">
                      Showing {visibleRepeatedCountries.length} of {countries.length} countries
                    </p>
                  </div>

                  <div className="grid gap-4">
                    {visibleRepeatedCountries.map((country) => (
                      <article
                        key={`repeat-country-${country.name}`}
                        className="rounded-[1.75rem] border border-white/10 bg-white/6 p-5"
                      >
                        <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                          <div className="flex items-center gap-4">
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-2xl">
                              {country.flag}
                            </div>
                            <div>
                              <h3 className="text-xl font-semibold text-white">{country.name}</h3>
                              <p className="text-sm text-white/55">
                                {countDuplicateEntries(collection.duplicates.countries[country.name])}{" "}
                                repeated copies tracked
                              </p>
                            </div>
                          </div>
                          <div className="rounded-2xl border border-white/10 bg-slate-950/55 px-4 py-3 text-right">
                            <p className="text-xs uppercase tracking-[0.25em] text-white/40">
                              Duplicate slots
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-white">
                              {countDuplicateSlots(collection.duplicates.countries[country.name])}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-5">
                          {countryStickerNumbers.map((sticker) => (
                            <DuplicateStepper
                              key={`repeat-${country.name}-${sticker}`}
                              label={`Sticker ${sticker}`}
                              value={collection.duplicates.countries[country.name][sticker]}
                              onDecrement={() => updateCountryDuplicate(country.name, sticker, -1)}
                              onIncrement={() => updateCountryDuplicate(country.name, sticker, 1)}
                            />
                          ))}
                        </div>
                      </article>
                    ))}
                  </div>
                </SectionCard>
              </div>
            ) : null}
          </motion.div>
        </AnimatePresence>
      </div>
    </main>
  );
}
