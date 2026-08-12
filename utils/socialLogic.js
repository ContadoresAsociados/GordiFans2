const splitCoins = (amount) => {
  const creator = Math.round(amount * 0.7);
  return {
    creator,
    platform: amount - creator,
  };
};

const normalizeText = (value = "") =>
  value.toString().trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const buildSearchQuery = (value = "") => {
  const term = normalizeText(value);
  if (!term) return null;
  return term.split(/\s+/).filter(Boolean).join(" ");
};

module.exports = {
  splitCoins,
  normalizeText,
  buildSearchQuery,
};
