require("dotenv").config();
const OpenAI = require("openai");

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

async function run() {
  try {
    const res = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: "Hello from my backend test!" }],
    });
    console.log("✅ OpenAI API working!");
    console.log(res.choices[0].message.content);
  } catch (err) {
    console.error("❌ API test failed:", err.message);
  }
}
run();
