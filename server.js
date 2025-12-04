const express = require("express");
require("dotenv").config();
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const { Sequelize } = require("sequelize");
const bodyParser = require("body-parser");
const userRoutes = require("./routes/userRoutes");
const placeRoutes = require("./routes/placeRoutes");
const placeMediaRoutes = require("./routes/placeMediaRoutes");
const searchRoutes = require("./routes/searchRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const likedPlacesRoutes = require("./routes/likedPlacesRoutes");
const itineraryRoute = require("./routes/itineraryRoutes");
const submitSafetyFeedbackRoute = require("./routes/safetyFeedbackRoutes")

// Load environment variables

console.log("🔹 JWT_SECRET:", process.env.JWT_SECRET);

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: {
    status: 429,
    error: "Too many requests, please try again later.",
  },
});

// Optional: Stricter limiter for itinerary generation
const itineraryLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // only 10 itinerary requests per hour per IP
  message: {
    status: 429,
    error: "Itinerary rate limit exceeded. Try again in an hour.",
  },
});

// Search rate limiter (e.g., 30 searches per 10 minutes)
const searchLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 30, // max 30 search requests per IP in 10 minutes
  message: {
    status: 429,
    error: "Too many searches, please slow down.",
  },
});




const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(express.json());
app.use(cors()); 

// Middleware
app.use(bodyParser.json());

// Use "/api/users" as the base route
app.use("/api/users", userRoutes);
app.use("/api/places", placeRoutes);
app.use("/api/media", placeMediaRoutes);
app.use("/api/search", searchLimiter, searchRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/likedplaces", likedPlacesRoutes);
app.use("/api/itinerary", itineraryLimiter, itineraryRoute);
app.use("/api/safetyfeedback", submitSafetyFeedbackRoute);

// Database Connection
const sequelize = new Sequelize(process.env.DB_NAME, process.env.DB_USERNAME, process.env.DB_PASSWORD, {
  host: process.env.DB_HOST_URL,
  dialect: process.env.DB_DIALECT,
});

// Test DB Connection
sequelize.authenticate()
  .then(() => console.log("Database connected successfully"))
  .catch(err => console.error("Database connection failed:", err));

// Simple route
app.get("/", (req, res) => {
  res.send("Dilli Hues API is running...");
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
