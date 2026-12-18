// To add a feature: create modules/<name>.js exporting a manifest, import it here, add it to the list.
import truck from '../modules/truck-checks.js';
import members from '../modules/members.js';
import attendance from '../modules/attendance.js';
import planned from '../modules/planned.js';
export const MODULES=[truck,members,attendance,...planned];
