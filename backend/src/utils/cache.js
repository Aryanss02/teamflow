const redis = require("../config/redis");

async function getOrSetCache(key, ttl, fetchData) {
  // 1. Try reading from Redis
  try {
    console.log("Redis status:", redis.status);
    const cachedData = await redis.get(key);

    if (cachedData !== null) {
      console.log(`Cache HIT: ${key}`);
      return JSON.parse(cachedData);
    }
  } catch (error) {
    console.error("Redis read error:", error.message);
  }

  console.log(`Cache MISS: ${key}`);

  // 2. Fetch fresh data if cache is unavailable or empty
  const freshData = await fetchData();

  // 3. Try storing the fresh data in Redis
  try {
    await redis.set(key, JSON.stringify(freshData), "EX", ttl);
  } catch (error) {
    console.error("Redis write error:", error.message);
  }

  // 4. Return the fresh data
  return freshData;
}

module.exports = { getOrSetCache };