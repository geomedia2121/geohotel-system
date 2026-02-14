/**
 * Fixed plans for the Geo Hotel System.
 * These strings must match the frontend selection and the database column mapping.
 */
export const stayPlans = [
  "1hr", 
  "2hr", 
  "5hr", 
  "10hr", 
  "24hr", 
  "2days", 
  "1week", 
  "nightly"
];

/**
 * Maps a stay plan string to the corresponding database column name in the 'rooms' table.
 * @param {Object} roomRow - The room data object from the database.
 * @param {string} stay_plan - The selected plan (e.g., "5hr").
 * @returns {number} - The price as a float/number.
 */
export function pickPriceFromRoom(room, stay_plan) {
  const plan = String(stay_plan || "").toLowerCase().trim();

  // normalize: allow 2hrs, 2hr, 2 hours -> 2hr
  const normalized = plan
    .replace(/\s+/g, "")
    .replace("hours", "hr")
    .replace("hour", "hr")
    .replace("hrs", "hr");

  const map = {
    "1hr": "price_1hr",
    "2hr": "price_2hr",
    "5hr": "price_5hr",
    "10hr": "price_10hr",
    "24hr": "price_24hr",
    "24hrs": "price_24hr",
    "24hours": "price_24hr",
    "2days": "price_2days",
    "1week": "price_1week",
    "night": "price_per_night",
    "pernight": "price_per_night",
  };

  const col = map[normalized] || map[plan] || null;
  if (!col) return 0;

  const val = Number(room?.[col] ?? 0);
  return Number.isFinite(val) ? val : 0;
}

