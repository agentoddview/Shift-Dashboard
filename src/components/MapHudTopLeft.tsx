import React from "react";

type MapHudTopLeftProps = {
  title?: string;
  eyebrow?: string;
};

const MapHudTopLeft: React.FC<MapHudTopLeftProps> = ({
  title = "Operations Pulse",
  eyebrow = "Shift Dispatch",
}) => (
  <div className="map-shell-card hudTopLeft">
    <div className="hudTopLeft-head">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
    </div>
    <div className="hudTopLeft-tabs top-nav" role="tablist" aria-label="Dashboard sections">
      <button
        type="button"
        className="nav-link nav-link--active"
        role="tab"
        aria-selected="true"
      >
        Main
      </button>
    </div>
  </div>
);

export default MapHudTopLeft;
