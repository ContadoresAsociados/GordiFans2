const { splitCoins, buildSearchQuery, normalizeText } = require('../utils/socialLogic');

describe('socialLogic', () => {
  it('splitCoins uses 70/30 for even amounts', () => {
    expect(splitCoins(100)).toEqual({ creator: 70, platform: 30 });
  });

  it('splitCoins preserves total amount for odd values', () => {
    const result = splitCoins(5);
    expect(result.creator + result.platform).toBe(5);
    expect(result.creator).toBe(4);
    expect(result.platform).toBe(1);
  });

  it('buildSearchQuery normalizes search terms', () => {
    expect(buildSearchQuery('  Karla Curvy  ')).toBe('karla curvy');
  });

  it('normalizeText removes accents and trims input', () => {
    expect(normalizeText('  Café María  ')).toBe('cafe maria');
  });
});
