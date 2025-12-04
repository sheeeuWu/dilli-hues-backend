const genAI = require("../config/geminiClient");

const expandQueryWithAI = async (userQuery) => {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-pro" });

  const prompt = `
You are an intelligent assistant for a travel recommendation app. Users type natural-language search queries, and your job is to help match them to supported **categories** and **tags**.

These are the only valid **categories**:
- Historical
- Cafe
- Adventure
- Romantic
- Shopping
- Religious
- Cultural
- Entertainment
- Nightlife
- Family-friendly

These are the only valid **tags**:
Romantic, Family-Friendly, Budget-Friendly, Luxury, Near Metro, Peaceful, Photogenic, Nature, Historical, Night Views, Pet-Friendly.

A user entered this search query:
"${userQuery}"

Your task:
- Think carefully about what the user **actually wants**
- Choose **only the most relevant** categories and tags based on meaning
- If the user mentions food, eating, dining, or drinks → likely category is **Cafe**, maybe also Romantic or Nightlife
- Only include Family-friendly if the query implies children, family outings, or kid-safe
- Return a **comma-separated** list of keywords that match only the above categories or tags.
- No explanation, no extra words — just a raw comma-separated list of matching terms.
`;



    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    const keywords = text
      .split(",")
      .map((word) => word.trim().toLowerCase())
      .filter(Boolean);

    return keywords;
  } catch (error) {
    console.error("🔍 AI Query Expansion Error:", error.message);
    return [];
  }
};

module.exports = { expandQueryWithAI };