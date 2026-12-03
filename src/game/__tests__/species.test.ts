import { SPECIES } from '../species';

test('there are 8 species with unique ids', () => {
  expect(SPECIES).toHaveLength(8);
  expect(new Set(SPECIES.map((s) => s.id)).size).toBe(8);
});
