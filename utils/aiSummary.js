const genAI = require("../config/geminiClient");

const summarizeTopPlacesLikeAFriend = async (places) => {
  try {
    if (!places || places.length === 0) return "";

    const model = genAI.getGenerativeModel({ model: "gemini-1.5-pro" });

    const placeDescriptions = places.map((p, idx) => {
      return `${idx + 1}. ${p.name} - ${p.description || "No description provided."} (Category: ${p.category?.name || "Unknown"}, Tags: ${p.tags?.join(", ") || "None"})`;
    }).join("\n");

    const prompt = `
You're a friendly local helping your friend discover cool places to visit in the city. Here are 3 spots they might like:

${placeDescriptions}

Now, write a short, casual recommendation (3-5 sentences). Use a relaxed, friendly tone — like texting a friend. Avoid sounding like a tour guide or app. Mention what’s fun or special about each place, and why someone might enjoy it.

Return only the final message. No extra text or headings.
`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    return response.text().trim();
  } catch (error) {
    console.error("💬 Gemini friend-style summary error:", error.message);
    return "";
  }
};

module.exports = { summarizeTopPlacesLikeAFriend };