"use strict";
const { Op, QueryTypes } = require("sequelize");
const { Place, User, Category } = require("../models");
const sequelize = require("../models").sequelize;
const { expandQueryWithAI } = require("../utils/aiHelper");
  const { summarizeTopPlacesLikeAFriend } = require("../utils/aiSummary");

// Index all approved places into OpenSearch
const indexPlaces = async (req, res) => {
  try {
    const places = await Place.findAll({
      where: { status: "approved" },
      include: [
        { model: User, as: "user", attributes: ["id", "first_name", "last_name", "email"] },
        { model: Category, as: "category", attributes: ["id", "name"] },
      ],
    });

    const bulkBody = [];

    places.forEach((place) => {
      bulkBody.push({ index: { _index: "places_index", _id: place.id } });
      bulkBody.push({
        id: place.id,
        name: place.name,
        category: place.category ? place.category.name : null,
        description: place.description,
        location: place.location,
        latitude: place.latitude,
        longitude: place.longitude,
        tags: place.tags,
        budget_per_head: place.budget_per_head,
        entry_fee: place.entry_fee,
        best_time_to_visit: place.best_time_to_visit,
        parking_available: place.parking_available,
        images: place.images,
        user: place.user ? `${place.user.first_name} ${place.user.last_name}` : null,
      });
    });

    await openSearchClient.bulk({ body: bulkBody });

    return res.status(200).json({ message: "Places indexed successfully!" });
  } catch (error) {
    console.error("Error indexing places:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// Search for places in OpenSearch

// const searchPlaces = async (req, res) => {
//   try {
//     const {
//       query,
//       category,
//       budget_per_head,
//       tags,
//       parking_available,
//       best_time_to_visit,
//     } = req.query;

//     console.log("🔍 Incoming search query params:", req.query);

//     const mustFilters = [];
//     if (category) {
//       mustFilters.push({ match: { category } });
//       console.log("📦 Filtering by category:", category);
//     }
//     if (budget_per_head) {
//       mustFilters.push({ match: { budget_per_head } });
//       console.log("💰 Filtering by budget_per_head:", budget_per_head);
//     }
//     if (best_time_to_visit) {
//       mustFilters.push({ match: { best_time_to_visit } });
//       console.log("🕒 Filtering by best_time_to_visit:", best_time_to_visit);
//     }

//     if (parking_available !== undefined) {
//       mustFilters.push({
//         match: { parking_available: parking_available === "true" },
//       });
//       console.log("🚗 Filtering by parking_available:", parking_available);
//     }

//     if (tags) {
//       const tagList = tags.split(",");
//       mustFilters.push({ terms: { tags: tagList } });
//       console.log("🏷️ Filtering by tags:", tagList);
//     }

//     const shouldQueries = [];
//     let searchKeywords = [];

//     if (query) {
//       console.log("🔡 Search text query:", query);

//       shouldQueries.push({
//         match_phrase: {
//           name: {
//             query,
//             boost: 8,
//           },
//         },
//       });

//       shouldQueries.push({
//         multi_match: {
//           query,
//           fields: ["name^3", "description", "tags"],
//           fuzziness: "AUTO",
//           boost: 2,
//         },
//       });

//       searchKeywords = await expandQueryWithAI(query);
//       console.log("🤖 AI-expanded keywords before filtering:", searchKeywords);

//       const contradictoryPairs = [
//         ["luxury", "budget-friendly"],
//         ["peaceful", "crowded"],
//       ];
//       for (const [a, b] of contradictoryPairs) {
//         if (searchKeywords.includes(a) && searchKeywords.includes(b)) {
//           searchKeywords = searchKeywords.filter((t) => t !== a);
//           console.log(`❌ Removed contradictory keyword: ${a}`);
//         }
//       }

//       for (const keyword of searchKeywords) {
//   shouldQueries.push({
//     match: {
//       tags: {
//         query: keyword,
//         fuzziness: "AUTO",
//       },
//     },
//   });



//         console.log("🔍 Adding AI-based keyword terms to search:", searchKeywords);
//       }
//     }

//     const searchQuery = {
//       index: "places_index_v2",
//       size: 10,
//       body: {
//         query: {
//           bool: {
//             must: mustFilters,
//             should: shouldQueries,
//             minimum_should_match: shouldQueries.length ? 1 : 0,
//           },
//         },
//         sort: [{ _score: { order: "desc" } }],
//       },
//     };

//     console.log("📤 Sending query to OpenSearch:", JSON.stringify(searchQuery, null, 2));
//     const esResp = await openSearchClient.search(searchQuery);

//     const matchedIds = esResp?.body?.hits?.hits
//       ?.map(h => h._source?.id ?? Number(h._id))
//       ?.filter(Boolean) || [];

//     console.log("✅ Matched IDs from OpenSearch:", matchedIds);

//     let places;

//     if (matchedIds.length === 0) {
//       console.log("⚠️ No matches from OpenSearch, falling back to latest approved places.");
//       places = await Place.findAll({
//         where: { status: "approved" },
//         limit: 10,
//         order: [["createdAt", "DESC"]],
//         include: [
//           { model: User,     as: "user",     attributes: ["id", "first_name", "last_name", "email"] },
//           { model: Category, as: "category", attributes: ["id", "name"] },
//         ],
//       });
//     } else {
//       const dbRows = await Place.findAll({
//         where: { id: matchedIds, status: "approved" },
//         include: [
//           { model: User,     as: "user",     attributes: ["id", "first_name", "last_name", "email"] },
//           { model: Category, as: "category", attributes: ["id", "name"] },
//         ],
//       });

//       const rowMap = Object.fromEntries(dbRows.map(p => [p.id, p]));
//       places = matchedIds.map(id => rowMap[id]).filter(Boolean);
//       console.log(`🗃️ Fetched ${places.length} places from DB in OpenSearch order.`);
//     }

//     return res.status(200).json({ places });
//   } catch (error) {
//     console.error("💥 Error searching places:", error);
//     return res.status(500).json({ error: "Internal server error", details: error.message });
//   }
// };





const KNOWN_TAGS = [
  "romantic", "family-friendly", "budget-friendly", "luxury",
  "near metro", "peaceful", "photogenic", "nature",
  "historical", "night views", "pet-friendly"
];

const KNOWN_CATEGORIES = [
  "Historical", "Cafe", "Adventure", "Romantic", "Shopping",
  "Religious", "Cultural", "Entertainment", "Nightlife", "Family-friendly"
];

const searchPlaces = async (req, res) => {
  try {
    const { query } = req.query;
    console.log("🔍 Incoming search query:", query);

    let expandedKeywords = [];
    let filteredTags = [];
    let filteredCategories = [];

    if (query) {
      const keywords = await expandQueryWithAI(query);
      console.log("🤖 Gemini-expanded keywords:", keywords);

      for (const word of keywords) {
        if (KNOWN_TAGS.includes(word)) filteredTags.push(word);
        if (KNOWN_CATEGORIES.map(c => c.toLowerCase()).includes(word)) {
          filteredCategories.push(word);
        }
      }

      // Deduplicate
      filteredTags = [...new Set(filteredTags)];
      filteredCategories = [...new Set(filteredCategories)];

      console.log("🏷️ Filtered Tags:", filteredTags);
      console.log("📂 Filtered Categories:", filteredCategories);
    }

    // === Fallback: If no tags/categories matched ===
    if (filteredTags.length === 0 && filteredCategories.length === 0) {
      console.log("⚠️ No valid tags/categories found, falling back to fuzzy name search");

      const fallbackResults = await sequelize.query(
        `SELECT *, similarity(name, $1) AS score
         FROM "Place"
         WHERE status = 'approved' AND name % $1
         ORDER BY score DESC
         LIMIT 10`,
        {
          bind: [query],
          type: QueryTypes.SELECT,
        }
      );

      if (fallbackResults.length === 0) {
        console.log("🟡 No fuzzy match either, showing recent approved places");
        const recentPlaces = await Place.findAll({
          where: { status: "approved" },
          limit: 10,
          order: [["createdAt", "DESC"]],
          include: [
            { model: User, as: "user", attributes: ["id", "first_name", "last_name", "email"] },
            { model: Category, as: "category", attributes: ["id", "name"] },
          ],
        });
        return res.status(200).json({ places: recentPlaces });
      }

      const dbRows = await Place.findAll({
        where: {
          id: fallbackResults.map(r => r.id),
        },
        include: [
          { model: User, as: "user", attributes: ["id", "first_name", "last_name", "email"] },
          { model: Category, as: "category", attributes: ["id", "name"] },
        ],
      });

      const resultMap = Object.fromEntries(dbRows.map(p => [p.id, p]));
      const places = fallbackResults.map(r => resultMap[r.id]).filter(Boolean);

      return res.status(200).json({ places });
    }

    // === Main Query: Split into category & tag matches ===
    let categoryIds = [];
    if (filteredCategories.length) {
      const categories = await Category.findAll({
        where: {
          name: {
            [Op.iLike]: {
              [Op.any]: filteredCategories.map(cat => `%${cat}%`),
            },
          },
        },
      });
      categoryIds = categories.map(c => c.id);
    }

    // --- A. Places matching category ---
    const placesByCategory = categoryIds.length > 0
      ? await Place.findAll({
          where: {
            status: "approved",
            category_id: { [Op.in]: categoryIds },
          },
          limit: 10,
          order: [["createdAt", "DESC"]],
          include: [
            { model: User, as: "user", attributes: ["id", "first_name", "last_name", "email"] },
            { model: Category, as: "category", attributes: ["id", "name"] },
          ],
        })
      : [];

    const alreadyShownIds = placesByCategory.map(p => p.id);

    // --- B. More suggested places (by tags, excluding above) ---
    // --- B. More suggested places (by tags, excluding above) ---
let moreSuggestedPlaces = [];

if (filteredTags.length > 0) {
  // First attempt: strict, exclude already shown
  moreSuggestedPlaces = await Place.findAll({
    where: {
      status: "approved",
      id: { [Op.notIn]: alreadyShownIds },
      tags: { [Op.overlap]: filteredTags },
    },
    limit: 10,
    order: [["createdAt", "DESC"]],
    include: [
      { model: User, as: "user", attributes: ["id", "first_name", "last_name", "email"] },
      { model: Category, as: "category", attributes: ["id", "name"] },
    ],
  });

  // Fallback if nothing found: allow overlaps (including previously shown)
  if (moreSuggestedPlaces.length === 0) {
    console.log("🔁 Tag-only matches were empty. Falling back to show all tag-matched places (including those already shown).");
    moreSuggestedPlaces = await Place.findAll({
      where: {
        status: "approved",
        tags: { [Op.overlap]: filteredTags },
      },
      limit: 10,
      order: [["createdAt", "DESC"]],
      include: [
        { model: User, as: "user", attributes: ["id", "first_name", "last_name", "email"] },
        { model: Category, as: "category", attributes: ["id", "name"] },
      ],
    });
  }
}

const topPlaces = [...placesByCategory, ...moreSuggestedPlaces]
  .filter((p, index, self) => index === self.findIndex(x => x.id === p.id)) // remove duplicates
  .slice(0, 3);

  

const summary_text = await summarizeTopPlacesLikeAFriend(topPlaces);



return res.status(200).json({
  places_by_category: placesByCategory,
  more_suggested_places: moreSuggestedPlaces,
  summary_text, // casual, friend-style suggestion text
});

  } catch (error) {
    console.error("💥 Error in searchPlaces:", error.message);
    return res.status(500).json({ error: "Internal server error" });
  }
};


module.exports = { indexPlaces, searchPlaces };