const { Sequelize } = require("sequelize");

const sequelize = new Sequelize(
  "mydatabase",
  "postgres",
  "Hector@2025",
  {
    host: "127.0.0.1",
    dialect: "postgres",
    logging: console.log,
  }
);

(async () => {
  try {
    await sequelize.authenticate();
    console.log("✅ Node.js connected to PostgreSQL successfully!");
    process.exit(0);
  } catch (err) {
    console.error("❌ Node.js failed to connect:", err);
    process.exit(1);
  }
})();
