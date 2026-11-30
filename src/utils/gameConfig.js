export const GAMES = [
  { key: "matka-bazar", a1Key: "matka-bazar", name: "MATKA BAZAR", hindiName: "मटका बाजार", time: "12:30 PM", order: 1 },
  { key: "sadar-bazar", mongoId: "6a072f5bb69d5189f84fedca", a1Key: "sadar-bazar", name: "SADAR BAZAR", hindiName: "सदर बाजार", time: "01:20 PM", order: 2 },
  { key: "gwalior", mongoId: "6a072f5bb69d5189f84fedcb", a1Key: "gwalior", name: "GWALIOR", hindiName: "ग्वालियर", time: "02:20 PM", order: 3 },
  { key: "delhi-bazar", mongoId: "6a072f5bb69d5189f84fedd1", name: "DELHI BAZAR", hindiName: "दिल्ली बाजार", time: "03:00 PM", order: 4 },
  { key: "pram-nagar", a1Key: "pram-nagar", name: "PREM NAGAR", hindiName: "प्रेम नगर", time: "03:40 PM", order: 5 },
  { key: "shri-ganesh", mongoId: "6a072f5bb69d5189f84fedcd", name: "SHRI GANESH", hindiName: "श्री गणेश", time: "04:20 PM", order: 6 },
  { key: "faridabad", mongoId: "6a072f5bb69d5189f84fedce", name: "FARIDABAD", hindiName: "फरीदाबाद", time: "05:50 PM", order: 7 },
  { key: "jammu-city", a1Key: "jammu-city", name: "JAMMU CITY", hindiName: "जम्मू सिटी", time: "07:20 PM", order: 8 },
  { key: "gaziabad", mongoId: "6a072f5bb69d5189f84fedcf", name: "GAZIABAD", hindiName: "गाज़ियाबाद", time: "09:20 PM", order: 9 },
  { key: "dwarka", mongoId: "6a072f5bb69d5189f84fedd4", a1Key: "dwarka", name: "DWARKA", hindiName: "द्वारका", time: "10:20 PM", order: 10 },
  { key: "gali", mongoId: "6a072f5bb69d5189f84fedd0", name: "GALI", hindiName: "गली", time: "11:20 PM", order: 11 },
  { key: "disawer", mongoId: "6a072f5bb69d5189f84fedcc", name: "DISAWAR", hindiName: "दिसावर", time: "01:30 AM", order: 12 },
];

export const DEFAULT_GAME_SCHEDULE = GAMES.map(({ name, time }) => ({ name, time }));

const ACTIVE_GAME_SCHEDULE = new Map(DEFAULT_GAME_SCHEDULE.map(({ name, time }) => [name, time]));

export const isLegacyGameSchedule = (schedule = []) =>
  schedule.length !== DEFAULT_GAME_SCHEDULE.length || schedule.some((game) => {
    const name = game?.name?.toUpperCase?.();
    return !ACTIVE_GAME_SCHEDULE.has(name) || ACTIVE_GAME_SCHEDULE.get(name) !== game?.time;
  });

export const resolveGameSchedule = (schedule = []) =>
  !Array.isArray(schedule) || schedule.length === 0 || isLegacyGameSchedule(schedule)
    ? DEFAULT_GAME_SCHEDULE
    : schedule;

export const getGameByKey = (key) => GAMES.find((game) => game.key === key);
export const getGameByName = (name) => GAMES.find((game) => game.name === name);
export const GAME_KEYS = GAMES.map((game) => game.key);
export const GAME_MONGO_IDS = GAMES.map((game) => game.mongoId).filter(Boolean);
export const A1_GAME_KEYS = GAMES.map((game) => game.a1Key).filter(Boolean);
export const PRIMARY_GAME_MONGO_IDS = GAMES.filter((game) => !game.a1Key && game.mongoId).map((game) => game.mongoId);
export const getGameByMongoId = (mongoId) => GAMES.find((game) => game.mongoId === String(mongoId));
export const GAME_NAMES = GAMES.map((game) => game.name);
export const GAME_OPTIONS = GAMES.map((game) => ({ title: game.name, value: game.key }));
export const GAME_MAPPING = GAMES.reduce((acc, game) => {
  acc[game.key] = { displayName: game.name, time: game.time };
  return acc;
}, {});
