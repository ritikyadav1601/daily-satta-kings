import mongoose from "mongoose";
import { GAMES } from "@/utils/gameConfig";

let cached = global.a1GamesConnection;
if (!cached) cached = global.a1GamesConnection = { connection: null, promise: null };

async function getA1ResultsCollection() {
  const uri = process.env.A1_GAMES_MONGO_URI;
  if (!uri) throw new Error("A1_GAMES_MONGO_URI is missing.");
  if (!cached.promise) {
    cached.promise = mongoose.createConnection(uri, {
      bufferCommands: false,
      serverSelectionTimeoutMS: 10000,
    }).asPromise();
  }
  try {
    cached.connection = await cached.promise;
  } catch (error) {
    cached.promise = null;
    throw error;
  }
  return cached.connection.db.collection("results");
}

export async function fetchA1Results({ gameKeys, date, startDate, endDate, latest = false } = {}) {
  const games = GAMES.filter((game) => game.a1Key && (!gameKeys || gameKeys.includes(game.key)));
  if (!games.length) return [];

  const filter = { game: { $in: games.map((game) => game.a1Key) } };
  if (date) filter.date = date;
  if (startDate || endDate) {
    filter.date = {};
    if (startDate) filter.date.$gte = startDate;
    if (endDate) filter.date.$lte = endDate;
  }
  if (latest) filter.resultNumber = { $nin: ["", null] };

  try {
    const collection = await getA1ResultsCollection();
    let cursor = collection.find(filter).sort({ date: -1, updatedAt: -1 });
    if (latest) cursor = cursor.limit(1);
    const records = await cursor.toArray();
    return records.map((record) => {
      const source = games.find((game) => game.a1Key === record.game);
      if (!source) return null;
      return {
        _id: String(record._id),
        game: source.key,
        date: record.date,
        resultDate: record.date,
        result: record.resultNumber || "",
        resultNumber: record.resultNumber || "",
        updatedAt: record.updatedAt,
      };
    }).filter(Boolean);
  } catch (error) {
    console.error("Error fetching A1 game results:", error);
    return [];
  }
}
