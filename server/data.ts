import raw from "../data/service-usage.json" with { type: "json" };
import { cleanUsage } from "./services/data.service.js";

// Imported (not read from disk) so bundlers such as Vercel's include the dataset.
// Cleaned once when the server starts.
export const { rows, issues } = cleanUsage(raw);
