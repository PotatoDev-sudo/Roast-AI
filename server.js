
import express from "express";
import handler from "./api/roast.js";

const app = express();

app.use(express.json({ limit: "6mb" }));
app.use(express.static("public"));

app.post("/api/roast", handler);

app.listen(3000, () => {
  console.log("ROAST.AI is running at http://localhost:3000");
});
