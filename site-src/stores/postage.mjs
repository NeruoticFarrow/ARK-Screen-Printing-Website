// What a shipping label costs ARK: USPS Ground Advantage at commercial
// prices, from ARK in Colorado Springs (80922). It's the service ShipStation
// buys for ARK's poly mailers, so a store charges what the label will cost.
//
// Source: USPS Notice 123, effective 2026-10-04 (commercial parcels, USPS
// Ground Advantage), the prices shipping software such as ShipStation pays.
// USPS's holiday pricing runs until 2027-01-17, and USPS changes prices most
// Januarys and Julys: when it does, replace the rows below with the new
// Notice 123 (or with quotes from ARK's ShipStation account) and change
// `asOf`. The ark-designer checkout carries the same table
// (shared/postage.ts); change both together.
//
// Each row is a weight limit in ounces and the price in cents for zones 1–8.
// A parcel pays the first row its weight fits under, the way USPS rounds:
// under 1 lb by the ounce row, then up to the next whole pound.

export const POSTAGE = {
  service: "USPS Ground Advantage",
  from: "80922",
  asOf: "2026-10-04",
  zones: [1, 2, 3, 4, 5, 6, 7, 8],
  rows: [
    [4, [733, 734, 770, 786, 824, 841, 862, 895]],
    [8, [733, 734, 770, 786, 824, 841, 862, 895]],
    [12, [733, 734, 770, 786, 824, 841, 862, 895]],
    [15.999, [733, 734, 770, 786, 824, 841, 862, 895]],
    [16, [801, 808, 840, 855, 929, 1018, 1053, 1122]],
    [32, [839, 848, 866, 891, 1050, 1213, 1255, 1342]],
    [48, [904, 906, 954, 1007, 1212, 1414, 1491, 1630]],
    [64, [993, 999, 1035, 1130, 1389, 1621, 1724, 1906]],
    [80, [1035, 1041, 1079, 1167, 1453, 1694, 1817, 2024]],
    [96, [1052, 1059, 1101, 1220, 1533, 1794, 1936, 2173]],
    [112, [1061, 1067, 1127, 1255, 1595, 1870, 2028, 2288]],
    [128, [1075, 1092, 1214, 1308, 1654, 1939, 2113, 2395]],
    [144, [1166, 1190, 1304, 1430, 1716, 2018, 2206, 2514]],
    [160, [1256, 1291, 1383, 1509, 1781, 2099, 2302, 2639]],
  ],
};

/** The heaviest parcel the table prices, in ounces. */
export const POSTAGE_MAX_OZ = POSTAGE.rows[POSTAGE.rows.length - 1][0];

/** Dimensional weight, USPS Ground Advantage (DMM 283.1.4, 2026-10-04): a
 *  parcel over 1 cubic foot (1,728 cu in), with each side rounded up to a
 *  whole inch, pays for the greater of its weight and its size ÷ 139 in whole
 *  pounds rounded up. Measured as a box, which never comes out smaller than
 *  the rule for soft parcels. Returns the ounces the parcel is priced at. */
export function billableOz(oz, lengthIn, widthIn, heightIn) {
  const cubicIn = Math.ceil(lengthIn - 1e-9) * Math.ceil(widthIn - 1e-9) * Math.ceil(heightIn - 1e-9);
  if (cubicIn <= 1728) return oz;
  return Math.max(oz, Math.ceil(cubicIn / 139) * 16);
}

/** What a label for a parcel of `oz` ounces costs to `zone`, in cents. A
 *  parcel heavier than the table throws: split it into more mailers first. */
export function postageCents(oz, zone, table = POSTAGE) {
  const column = table.zones.indexOf(zone);
  if (column < 0) throw new Error(`no postage for zone ${zone}`);
  if (!(oz > 0)) throw new Error(`a parcel weighs something, not ${oz} oz`);
  const row = table.rows.find(([limit]) => oz <= limit + 1e-9);
  if (!row) throw new Error(`${oz} oz is heavier than the postage table`);
  return row[1][column];
}
