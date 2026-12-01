export type IDrive = "ID7" | "ID8" | "ID8.5" | "unsure";
export type CompatResult = "likely" | "check" | "no";

/** Simple guidance only — final confirmation happens before booking. */
export function checkCompat(year: number, idrive: IDrive): CompatResult {
  if (year < 2019) return "no";
  if (idrive === "ID7" || idrive === "ID8") return "likely";
  return "check";
}
