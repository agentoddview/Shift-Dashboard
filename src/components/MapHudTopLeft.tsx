import React from "react";
import { ChevronLeft } from "lucide-react";

type MapHudTopLeftProps = {
  title?: string;
  eyebrow?: string;
  onBack: () => void;
};

const MapHudTopLeft: React.FC<MapHudTopLeftProps> = ({
  title = "Operations Pulse",
  eyebrow = "Shift Dispatch",
  onBack,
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
        className="nav-link nav-link--active"
        aria-current="page"
      >
        Dispatch
      </button>
    </nav>
  </div>
);

export default MapHudTopLeft;
