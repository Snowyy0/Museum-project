// Validates content/*.json and checks the year-to-wing boundaries.
import { readFileSync } from 'node:fs';
import { buildCatalogue, wingForYear, WINGS, exhibitsInWing } from '../src/index.ts';

const read = (name: string): unknown => JSON.parse(readFileSync(new URL(`../../../content/${name}`, import.meta.url), 'utf8'));

let failures = 0;
const expect = (label: string, ok: boolean): void => {
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`);
    if (!ok) failures++;
};

const catalogue = buildCatalogue(read('exhibits.json'), read('tours.json'));
expect(`${catalogue.exhibits.length} exhibits and ${catalogue.tours.length} tour(s) parsed`, true);

const cases: Array<[number, string | null]> = [
    [2005, null], [2006, '2006-2015'], [2015, '2006-2015'], [2016, '2016-2025'], [2025, '2016-2025'],
    [2026, '2026-2035'], [2035, '2026-2035'], [2036, '2036-2046'], [2046, '2036-2046'], [2047, null], [2032.5, null]
];
for (const [year, wing] of cases) expect(`wingForYear(${year}) = ${wing}`, (wingForYear(year)?.id ?? null) === wing);

for (const w of WINGS) expect(`wing ${w.id} has at least one exhibit`, exhibitsInWing(catalogue, w.id).length > 0);

const tour = catalogue.tours[0];
const tourWings = new Set(tour.stops.map((id) => wingForYear(catalogue.byId.get(id)!.year)!.id));
expect(`tour « ${tour.title} » crosses decades (${tourWings.size} wings)`, tourWings.size > 1);
expect('banc-des-graines is in 2026-2035', wingForYear(catalogue.byId.get('banc-des-graines')!.year)?.id === '2026-2035');

let threw = false;
try { buildCatalogue([...read('exhibits.json') as unknown[], { id: 'x', title: 'x', room: 'vivant', year: 2050, summary: 'x', longText: 'x', art: 'x', tags: ['x'] }], []); }
catch { threw = true; }
expect('an out-of-range year is rejected', threw);

if (failures > 0) { console.error(`${failures} check(s) failed`); process.exit(1); }
