const express = require("express");
require("dotenv").config();
const errorMiddleware = require("./middlewares/errorMiddleware");

const connectDB = require("./config/db");

const app = express();

//middlewares
app.use(express.json());

const PORT = process.env.PORT || 3000;

app.get("/", (req, res) => {
  res.send("Café Ordering API is running");
});

app.use(errorMiddleware);

const startServer = async () => {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`App is listening on port ${PORT}`);
    });
  } catch (error) {
    console.error(
      "Failed to start the server due to database connection error",
      error,
    );
  }
};

startServer();
