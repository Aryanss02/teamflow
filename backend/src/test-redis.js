const redis = require("./config/redis");

async function testRedis() {
  try {
    await redis.set("teamflow:test", "Redis Connected!");

    const result = await redis.get("teamflow:test");

    console.log("Redis test result:", result);
  } catch (error) {
    console.error("Redis test failed:", error.message);
  } finally {
    await redis.quit();
  }
}

testRedis();