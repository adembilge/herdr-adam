// ADAM: "refined typography" switch (ADAM Settings). On: finer sizes and softer secondary text,
// done with font size, weight and opacity only (no new colours). Off: the original look.
import { shared } from "herdr";
export const polished = () => shared("adam.polish") !== false;
