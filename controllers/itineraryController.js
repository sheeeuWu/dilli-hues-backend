const { Op, Sequelize } = require("sequelize");
const { Place, Category } = require("../models");
const { parseItineraryPrompt } = require("../utils/parseItineraryPrompt");
const { getTravelTimesForItinerary } = require("../services/travelService");

// Calculate haversine distance for nearby filtering
const haversineDistanceLiteral = (lat, lng) => Sequelize.literal(`
  6371 * acos(
    cos(radians(${lat})) * cos(radians(latitude)) * cos(radians(longitude) - radians(${lng})) +
    sin(radians(${lat})) * sin(radians(latitude))
  )
`);

// Detect food-related prompts
const FOOD_REGEX = /\b(hungry|eat|food|breakfast|lunch|dinner|snack|street\s*food|cafe)\b/i;
const hasFoodIntent = (text) => FOOD_REGEX.test(text);

const createItineraryFromPrompt = async (req, res) => {
  try {
    const { prompt, tags = [] } = req.body;
    const normalizedTags = tags.map((t) => t.toLowerCase());

    if (!prompt?.trim()) {
      return res.status(400).json({ error: "Prompt is required" });
    }

    const parsed = await parseItineraryPrompt(prompt);
    const {
      location = "Delhi",
      duration_in_hours = 3,
      category = "photogenic",
      budget = "medium",
      mode_of_travel = "public",
      tags: extractedTags = [],
    } = parsed;

    let categoryId = null;
    if (category) {
      const matchedCategory = await Category.findOne({ where: { name: { [Op.iLike]: category } } });
      if (matchedCategory) categoryId = matchedCategory.id;
    }

    // Merge tags from prompt and request body
    let finalTags = [...new Set([...normalizedTags, ...extractedTags.map(t => t.toLowerCase())])];

    // Inject adventure tag if mentioned in prompt
    if (prompt.toLowerCase().includes("adventure")) {
      finalTags.push("adventure");
    }

    // Add nearby coordinates based on location
    const referencePlace = await Place.findOne({
      where: { status: "approved", location: { [Op.iLike]: `%${location}%` } },
    });

    const lat = parseFloat(referencePlace?.latitude || 28.61);
    const lng = parseFloat(referencePlace?.longitude || 77.23);

    const cafeCategory = await Category.findOne({ where: { name: { [Op.iLike]: "Cafe" } } });

    const totalPlacesRequested = Math.max(Math.floor(duration_in_hours / 1.5), 3);

    const whereConditions = [
      {
        desc: "Matching category and tags",
        build: () => ({
          status: "approved",
          ...(categoryId && { category_id: categoryId }),
          ...(finalTags.length && { tags: { [Op.overlap]: finalTags } }),
        }),
      },
      {
        desc: "Tags only",
        build: () =>
          finalTags.length ? { status: "approved", tags: { [Op.overlap]: finalTags } } : null,
      },
    ];

    let places = [];

    for (const stage of whereConditions) {
      const where = stage.build?.();
      if (!where) continue;

      places = await Place.findAll({
        where,
        include: [{ model: Category, as: "category" }],
        order: haversineDistanceLiteral(lat, lng),
        limit: totalPlacesRequested,
      });

      if (places.length) break;
    }

    // If no matching places found, use fallback
    if (!places.length) {
      places = await Place.findAll({
        where: { status: "approved" },
        include: [{ model: Category, as: "category" }],
        order: Sequelize.literal("random()"),
        limit: totalPlacesRequested,
      });
    }

    // 🥘 Inject nearby café if food intent is detected
    const wantsFood = hasFoodIntent(prompt);
    if (wantsFood && cafeCategory) {
      const nearbyCafe = await Place.findOne({
        where: {
          status: "approved",
          category_id: cafeCategory.id,
        },
        order: haversineDistanceLiteral(lat, lng),
      });

      if (nearbyCafe && !places.find((p) => p.id === nearbyCafe.id)) {
        places.push(nearbyCafe);
      }
    }

    // 🚗 Travel time calculation (with 15 min buffer)
    const travelInfo = (await getTravelTimesForItinerary(places, mode_of_travel)) || [];

    // ⏱️ Estimate time with buffer: 90 min per place + travel + 15 min buffer per leg
    const maxAllowedTime = duration_in_hours * 60;
    let cumulativeTime = 0;
    let finalPlaces = [];

    for (let i = 0; i < places.length; i++) {
      cumulativeTime += 90; // visit time per place
      if (i < travelInfo.length) {
        cumulativeTime += (travelInfo[i].duration_value || 0) / 60 + 15; // add travel + buffer
      }
      if (cumulativeTime > maxAllowedTime) break;
      finalPlaces.push(places[i]);
    }

    places = finalPlaces;

    // Recalculate travel info for filtered places
    const filteredTravelInfo = await getTravelTimesForItinerary(places, mode_of_travel);

    const totalVisit = places.length * 90;
    const totalTravel = filteredTravelInfo.reduce((sum, t) => sum + (t.duration_value || 0) / 60 + 15, 0);
    const totalMins = Math.round(totalVisit + totalTravel);
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;

    const full_map_url = `https://www.google.com/maps/dir/${places
      .map((p) => `${p.latitude},${p.longitude}`)
      .join("/")}`;

    return res.status(200).json({
      prompt,
      location,
      duration_in_hours,
      category,
      budget,
      mode_of_travel,
      tags: finalTags,
      places,
      travelInfo: filteredTravelInfo,
      estimated_total_time: `${hrs} hr${hrs !== 1 ? "s" : ""} ${mins} min${mins !== 1 ? "s" : ""}`,
      estimated_total_time_minutes: totalMins,
      full_map_url,
    });
  } catch (err) {
    console.error("Itinerary generation error:", err);
    res.status(500).json({ error: "Server error while generating itinerary" });
  }
};

module.exports = { createItineraryFromPrompt };