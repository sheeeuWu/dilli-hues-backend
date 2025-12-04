const { GoogleGenerativeAI } = require("@google/generative-ai");
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY); // keep your key in env

async function generatePlaceSummary({ place, nearbyCafes, otherNearby }) {
  const model = genAI.getGenerativeModel({ model: "gemini-1.5-pro" });

  const prompt = `
Hey, you're acting like a friendly Delhi local who's texting their friend about a cool place to check out. Based on the info below, write a casual, honest summary like you would to your buddy. Keep it fun, opinionated, and real — like “you HAVE to check this place out” or “a bit crowded but worth it”.

Mention:
- Why this place is special (e.g. vibe, views, uniqueness).
- Any hidden charm or bonus (e.g. dog-friendly, fairy lights, perfect at sunset).
- Anything to watch out for (e.g. crowded, no parking, slightly expensive).
- Any cool nearby places to pair the visit with (cafes or attractions).

Don’t sound like a brochure — keep it helpful and full of personality.

---
📍 Place Info:
Name: ${place.name}
Location: ${place.location}
Category: ${place.category?.name || "N/A"}
Description: ${place.description}
Tags: ${place.tags?.join(", ") || "N/A"}
Budget: ${place.budget_per_head}
Entry Fee: ₹${place.entry_fee}
Best Time: ${place.best_time_to_visit}
Parking: ${place.parking_available ? "Available" : "Not available"}

☕ Nearby Cafes:
${nearbyCafes.map(c => `- ${c.name} (${c.budget_per_head}, ${c.best_time_to_visit})`).join("\n")}

📸 Other Nearby Attractions:
${otherNearby.map(p => `- ${p.name} (${p.budget_per_head}, ${p.best_time_to_visit})`).join("\n")}
---
Just write the message like you're texting your friend. Nothing robotic.
`;


  const result = await model.generateContent(prompt);
  const response = await result.response;
  return response.text();
}

module.exports = { generatePlaceSummary };