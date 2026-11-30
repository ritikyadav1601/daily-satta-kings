import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import Result from "@/models/Result";
import { GAMES, GAME_KEYS, PRIMARY_GAME_MONGO_IDS, getGameByMongoId } from "@/utils/gameConfig";
import { fetchA1Results } from "@/lib/a1GamesDb";

function getNextGameKey(gameKey) {
    const currentIndex = GAMES.findIndex((activeGame) => activeGame.key === gameKey);
    if (currentIndex === -1) return GAMES[0].key;
    return GAMES[(currentIndex + 1) % GAMES.length].key;
}

function sanitizeResult(result) {
    if (!result) return result;

    const plainResult = typeof result.toObject === "function" ? result.toObject() : result;
    const sourceGame = getGameByMongoId(plainResult.game) || GAMES.find((game) => game.key === plainResult.game);
    if (!sourceGame) return null;
    const game = sourceGame.key;

    return {
        ...plainResult,
        game,
        date: plainResult.resultDate,
        resultNumber: plainResult.result,
        waitingGame: getNextGameKey(game),
    };
}

function sanitizeResults(results = []) {
    return results.map(sanitizeResult).filter(Boolean);
}

function normalizeResultData(data) {
    const game = GAMES.find((item) => item.key === data.game.toLowerCase().trim());
    return {
        game: game.mongoId,
        resultDate: data.date,
        result: data.resultNumber,
    };
}

export async function GET(request) {
    try {
        await connectDB();

        // Get query parameters
        const { searchParams } = new URL(request.url);
        const game = searchParams.get("game");
        const date = searchParams.get("date");
        const month = searchParams.get("month");
        const year = searchParams.get("year");
        const type = searchParams.get("type"); // 'today', 'yesterday', 'last', 'disawar'

        let query = {};
        let a1Options = null;

        if (type === "today") {
            const today = getISTDate();
            query = { resultDate: today, game: { $in: PRIMARY_GAME_MONGO_IDS } };
            a1Options = { date: today };
        } else if (type === "yesterday") {
            const yesterday = getISTDate(-1);
            query = { resultDate: yesterday, game: { $in: PRIMARY_GAME_MONGO_IDS } };
            a1Options = { date: yesterday };
        } else if (type === "last") {
            const [primaryResult, a1Results] = await Promise.all([Result.findOne({
                game: { $in: PRIMARY_GAME_MONGO_IDS },
                result: { $nin: ["", null] },
            }).sort({ updatedAt: -1 }), fetchA1Results({ latest: true })]);
            const results = [primaryResult, ...a1Results].filter(Boolean).sort(
                (a, b) => new Date(b.updatedAt || b.resultDate || b.date) - new Date(a.updatedAt || a.resultDate || a.date)
            );
            return NextResponse.json(sanitizeResult(results[0]) || {});
        } else if (type === "disawar") {
            // Get disawar results
            const today = getISTDate();
            const yesterday = getISTDate(-1);

            const [todayResult, yesterdayResult] = await Promise.all([
                Result.findOne({ game: GAMES.find((item) => item.key === "disawer").mongoId, resultDate: today }),
                Result.findOne({ game: GAMES.find((item) => item.key === "disawer").mongoId, resultDate: yesterday }),
            ]);

            return NextResponse.json({
                today: todayResult?.result || null,
                yesterday: yesterdayResult?.result || null,
            });
        } else if (month && year) {
            // Get monthly results
            const start = `${year}-${String(month).padStart(2, "0")}-01`;
            const end = `${year}-${String(month).padStart(2, "0")}-31`;
            query = { resultDate: { $gte: start, $lte: end }, game: { $in: PRIMARY_GAME_MONGO_IDS } };
            a1Options = { startDate: start, endDate: end };
        } else if (game && year) {
            // Get yearly results for a specific game
            const startDate = `${year}-01-01`;
            const endDate = `${year}-12-31`;
            const selectedGame = GAMES.find((item) => item.key === game.toLowerCase().trim());
            if (selectedGame?.a1Key) a1Options = { gameKeys: [selectedGame.key], startDate, endDate };
            query = {
                game: selectedGame?.mongoId || "__no_primary_game__",
                resultDate: { $gte: startDate, $lte: endDate },
            };
        } else if (game) {
            const selectedGame = GAMES.find((item) => item.key === game.toLowerCase().trim());
            if (selectedGame?.a1Key) a1Options = { gameKeys: [selectedGame.key] };
            query = { game: selectedGame?.mongoId || "__no_primary_game__" };
        } else if (date) {
            query = { resultDate: date, game: { $in: PRIMARY_GAME_MONGO_IDS } };
            a1Options = { date };
        } else {
            query = { game: { $in: PRIMARY_GAME_MONGO_IDS } };
            a1Options = {};
        }

        const [primaryResults, a1Results] = await Promise.all([
            Result.find(query).sort({ resultDate: -1 }),
            a1Options ? fetchA1Results(a1Options) : Promise.resolve([]),
        ]);
        const results = sanitizeResults([...primaryResults, ...a1Results]).sort((a, b) =>
            String(b.date || "").localeCompare(String(a.date || ""))
        );
        return NextResponse.json(results);
    } catch (error) {
        console.error("Error fetching results:", error);
        return NextResponse.json(
            { error: "Failed to fetch results" },
            { status: 500 }
        );
    }
}

export async function POST(request) {
    try {
        await connectDB();

        const data = await request.json();

        // Validate data
        const validation = validateResultData(data);
        if (!validation.isValid) {
            return NextResponse.json(
                { errors: validation.errors },
                { status: 400 }
            );
        }

        // Normalize data
        const normalizedData = normalizeResultData(data);

        const result = await Result.create(normalizedData);
        return NextResponse.json(sanitizeResult(result), { status: 201 });
    } catch (error) {
        console.error("Error creating result:", error);
        return NextResponse.json(
            { error: "Failed to create result" },
            { status: 500 }
        );
    }
}

function getISTDate(daysOffset = 0) {
    const date = new Date();
    date.setTime(date.getTime() + 5.5 * 60 * 60 * 1000);
    if (daysOffset !== 0) {
        date.setDate(date.getDate() + daysOffset);
    }
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, "0");
    const day = String(date.getUTCDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function validateResultData(data) {
    const errors = [];

    if (!data.game) {
        errors.push("Game is required");
    } else if (!GAME_KEYS.includes(data.game.toLowerCase().trim())) {
        errors.push("Game must be one of the active Daily satta kings cities");
    }

    if (!data.resultNumber) {
        errors.push("Result number is required");
    }

    if (data.waitingGame && !GAME_KEYS.includes(data.waitingGame.toLowerCase().trim())) {
        errors.push("Waiting game must be one of the active Daily satta kings cities");
    }

    if (data.waitingGame && data.game === data.waitingGame) {
        errors.push("Waiting game must be different from the selected game");
    }

    if (!data.date) {
        errors.push("Date is required");
    }

    if (data.date && !/^\d{4}-\d{2}-\d{2}$/.test(data.date)) {
        errors.push("Date must be in YYYY-MM-DD format");
    }

    // Validate that date is not older than 2 years
    if (data.date) {
        const twoYearsAgo = new Date();
        twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);
        const cutoffDate = `${twoYearsAgo.getFullYear()}-${String(twoYearsAgo.getMonth() + 1).padStart(2, '0')}-${String(twoYearsAgo.getDate()).padStart(2, '0')}`;

        if (data.date < cutoffDate) {
            errors.push(`Date must be within the last 2 years (after ${cutoffDate})`);
        }
    }

    if (data.resultNumber && !/^\d+$/.test(data.resultNumber)) {
        errors.push("Result number should contain only numbers");
    }

    return {
        isValid: errors.length === 0,
        errors,
    };
}
