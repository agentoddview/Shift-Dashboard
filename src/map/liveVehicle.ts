const normalizeRouteCode = (
  value: string | number | null | undefined,
): string | null => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
};

export const isValidVehicle = (vehicle: string | null | undefined): boolean => {
  if (typeof vehicle !== "string") return false;
  const trimmed = vehicle.trim();
  return trimmed.length > 0 && trimmed !== "N/A" && trimmed !== "Not in Vehicle";
};

export const isRoutedRouteCode = (
  routeCode: string | number | null | undefined,
): boolean => {
  const normalized = normalizeRouteCode(routeCode);
  return normalized !== null && normalized !== "0" && normalized !== "N/A";
};
