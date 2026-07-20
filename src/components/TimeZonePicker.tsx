import { Check, ChevronDown, LoaderCircle, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { fetchAccountTimeZones } from "../auth";
import {
  COMMON_TIME_ZONE_IDS,
  createTimeZoneCatalogEntry,
  getFallbackTimeZoneIds,
  normalizeTimeZone,
  type TimeZoneCatalogEntry,
} from "../timezone";
import "./TimeZonePicker.css";

let catalogPromise: Promise<TimeZoneCatalogEntry[]> | null = null;

function loadCatalog() {
  if (catalogPromise) return catalogPromise;
  catalogPromise = fetchAccountTimeZones()
    .then(({ timezones }) => {
      const entries = timezones
        .map((zone) => {
          const flexibleZone = zone as typeof zone & { value?: string; timeZone?: string; name?: string };
          const id = String(zone.id || flexibleZone.value || flexibleZone.timeZone || "").trim();
          if (!id) return null;
          const fallback = createTimeZoneCatalogEntry(id);
          const label = zone.label?.trim() || flexibleZone.name?.trim() || fallback.label;
          const abbreviation = zone.abbreviation?.trim() || fallback.abbreviation;
          const offset = zone.offset?.trim() || fallback.offset;
          return {
            id: fallback.id,
            label,
            abbreviation,
            offset,
            searchText: `${fallback.id} ${label} ${abbreviation} ${offset}`.toLocaleLowerCase(),
          };
        })
        .filter((entry): entry is TimeZoneCatalogEntry => Boolean(entry));
      if (!entries.length) throw new Error("Timezone catalog is empty.");
      return entries;
    })
    .catch(() => getFallbackTimeZoneIds().map((id) => createTimeZoneCatalogEntry(id)));
  return catalogPromise;
}

type TimeZonePickerProps = {
  value: string;
  onChange: (value: string) => void;
  theme?: "dark" | "light";
  ariaLabel?: string;
  disabled?: boolean;
  referenceDate?: Date | string | null;
  variant?: "default" | "schedule";
};

export function TimeZonePicker({
  value,
  onChange,
  theme = "dark",
  ariaLabel = "Timezone",
  disabled = false,
  referenceDate,
  variant = "default",
}: TimeZonePickerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [catalog, setCatalog] = useState<TimeZoneCatalogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    let mounted = true;
    void loadCatalog().then((entries) => {
      if (!mounted) return;
      setCatalog(entries);
      setIsLoading(false);
    });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  const entries = useMemo(() => {
    const normalizedValue = normalizeTimeZone(value);
    const date = referenceDate || new Date();
    const merged = new Map(catalog.map((entry) => [entry.id, entry]));
    if (!merged.has(normalizedValue)) merged.set(normalizedValue, createTimeZoneCatalogEntry(normalizedValue, date));
    return [...merged.values()].map((entry) => {
      const dynamic = createTimeZoneCatalogEntry(entry.id, date);
      const label = entry.label || dynamic.label;
      return {
        ...dynamic,
        label,
        searchText: `${dynamic.id} ${label} ${dynamic.abbreviation} ${dynamic.offset}`.toLocaleLowerCase(),
      };
    });
  }, [catalog, referenceDate, value]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    const matches = needle ? entries.filter((entry) => entry.searchText.includes(needle)) : entries;
    return matches.sort((a, b) => {
      const aCommon = COMMON_TIME_ZONE_IDS.indexOf(a.id as (typeof COMMON_TIME_ZONE_IDS)[number]);
      const bCommon = COMMON_TIME_ZONE_IDS.indexOf(b.id as (typeof COMMON_TIME_ZONE_IDS)[number]);
      if (aCommon >= 0 || bCommon >= 0) {
        if (aCommon < 0) return 1;
        if (bCommon < 0) return -1;
        return aCommon - bCommon;
      }
      return a.label.localeCompare(b.label);
    });
  }, [entries, query]);

  const selected = entries.find((entry) => entry.id === normalizeTimeZone(value)) || createTimeZoneCatalogEntry(value, referenceDate || new Date());
  const displayValue = isOpen ? query : selected.label;

  function select(entry: TimeZoneCatalogEntry) {
    onChange(entry.id);
    setQuery("");
    setIsOpen(false);
    setActiveIndex(0);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      setIsOpen(false);
      setQuery("");
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((index) => {
        const direction = event.key === "ArrowDown" ? 1 : -1;
        return Math.max(0, Math.min(filtered.length - 1, index + direction));
      });
      return;
    }
    if (event.key === "Enter" && isOpen && filtered[activeIndex]) {
      event.preventDefault();
      select(filtered[activeIndex]);
    }
  }

  return (
    <div
      ref={rootRef}
      className={`timezone-picker timezone-picker--${theme} timezone-picker--${variant}`}
    >
      <div className="timezone-picker__control">
        <Search className="timezone-picker__search-icon" aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label={ariaLabel}
          aria-expanded={isOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={isOpen && filtered[activeIndex] ? `${listId}-${filtered[activeIndex].id.replace(/[^a-z0-9]/gi, "-")}` : undefined}
          autoComplete="off"
          value={displayValue}
          disabled={disabled}
          onFocus={() => { setIsOpen(true); setQuery(""); setActiveIndex(0); }}
          onChange={(event) => { setQuery(event.target.value); setIsOpen(true); setActiveIndex(0); }}
          onKeyDown={handleKeyDown}
        />
        {isLoading ? <LoaderCircle className="timezone-picker__spinner" aria-label="Loading timezones" /> : <ChevronDown className="timezone-picker__chevron" aria-hidden="true" />}
      </div>
      {!isOpen ? (
        <p className="timezone-picker__selected-meta">{selected.id} · {selected.abbreviation} · {selected.offset}</p>
      ) : null}
      {isOpen ? (
        <div className="timezone-picker__menu" id={listId} role="listbox" aria-label="Worldwide timezones">
          {filtered.length ? filtered.map((entry, index) => {
            const isSelected = entry.id === normalizeTimeZone(value);
            const isActive = index === activeIndex;
            return (
              <button
                id={`${listId}-${entry.id.replace(/[^a-z0-9]/gi, "-")}`}
                key={entry.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`timezone-picker__option${isActive ? " is-active" : ""}${isSelected ? " is-selected" : ""}`}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => select(entry)}
              >
                <span><strong>{entry.label}</strong><small>{entry.id}</small></span>
                <span className="timezone-picker__option-time"><strong>{entry.abbreviation}</strong><small>{entry.offset}</small></span>
                {isSelected ? <Check aria-hidden="true" /> : null}
              </button>
            );
          }) : (
            <p className="timezone-picker__empty">No timezones match “{query}”.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
