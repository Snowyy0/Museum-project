import rawExhibits from '../../../content/exhibits.json';
import rawTours from '../../../content/tours.json';
import { buildCatalogue, type Catalogue } from './index.ts';

/** The validated catalogue. Throws at import if the content is invalid. */
export const catalogue: Catalogue = buildCatalogue(rawExhibits, rawTours);
