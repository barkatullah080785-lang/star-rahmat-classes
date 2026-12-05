import { model } from "./firebase";
import "./testAI";
async function testAI() {
  try {
    const result = await model.generateContent("Namaste Gemini! Apna parichay do.");
    console.log("Gemini AI Response:", result.response.text());
  } catch (error) {
    console.error("Gemini AI Error:", error);
  }
}

testAI();