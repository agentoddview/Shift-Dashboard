import { createContext, useContext, type ReactNode } from "react";
import {
  DEFAULT_TIME_ZONE,
  getTimeZoneAbbreviation,
  getTimeZoneLabel,
  normalizeTimeZone,
  setActiveDisplayTimeZone,
} from "./timezone";

type AccountTimeZoneValue = {
  timeZone: string;
  label: string;
  abbreviation: string;
};

const AccountTimeZoneContext = createContext<AccountTimeZoneValue>({
  timeZone: DEFAULT_TIME_ZONE,
  label: getTimeZoneLabel(DEFAULT_TIME_ZONE),
  abbreviation: getTimeZoneAbbreviation(DEFAULT_TIME_ZONE),
});

export function AccountTimeZoneProvider({ timeZone, children }: { timeZone?: string | null; children: ReactNode }) {
  const normalized = normalizeTimeZone(timeZone);
  setActiveDisplayTimeZone(normalized);
  return (
    <AccountTimeZoneContext.Provider
      value={{
        timeZone: normalized,
        label: getTimeZoneLabel(normalized),
        abbreviation: getTimeZoneAbbreviation(normalized),
      }}
    >
      {children}
    </AccountTimeZoneContext.Provider>
  );
}

export function useAccountTimeZone() {
  return useContext(AccountTimeZoneContext);
}
