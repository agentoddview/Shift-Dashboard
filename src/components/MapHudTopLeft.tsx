import React from "react";
import { ChevronLeft } from "lucide-react";

type MapHudTopLeftProps = {
  title?: string;
  eyebrow?: string;
  onBack: () => void;
  activePage?: "dispatch" | "routes" | "timetables";
  onPageChange?: (page: "dispatch" | "routes" | "timetables") => void;
};

const MapHudTopLeft: React.FC<MapHudTopLeftProps> = ({
  title = "Operations Pulse",
  eyebrow = "Shift Dispatch",
  onBack,
  activePage = "dispatch",
  onPageChange,
}) => (
  <div className="map-shell-card hudTopLeft">
    <div className="hudTopLeft-head">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
    </div>
    <nav className="hudTopLeft-tabs top-nav" aria-label="Dashboard navigation">
      <button
        type="button"
        className="nav-link hudTopLeft-back"
        onClick={onBack}
        title="Back to roles"
        aria-label="Back to roles"
      >
        <ChevronLeft size={15} aria-hidden="true" />
      </button>
      <button
        type="button"
        className={`nav-link${activePage === "dispatch" ? " nav-link--active" : ""}`}
        aria-current={activePage === "dispatch" ? "page" : undefined}
        onClick={() => onPageChange?.("dispatch")}
      >
        Dispatch
      </button>
      <button
        type="button"
        className={`nav-link${activePage === "routes" ? " nav-link--active" : ""}`}
        aria-current={activePage === "routes" ? "page" : undefined}
        onClick={() => onPageChange?.("routes")}
      >
        Routes
      </button>
      <button
        type="button"
        className={`nav-link${activePage === "timetables" ? " nav-link--active" : ""}`}
        aria-current={activePage === "timetables" ? "page" : undefined}
        onClick={() => onPageChange?.("timetables")}
      >
        Timetables
      </button>
    </nav>
  </div>
);

export default MapHudTopLeft;
