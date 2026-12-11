const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// Default mall, shown until you save your own
let mallData = {
  floors: [
    {
      level: 0,
      name: "Ground Floor — Tech & Lifestyle",
      floorColor: "#1e293b",
      shops: [
        { id: "G-1", title: "APPLE STUDIO", color: "#38bdf8", items: ["iPhone 17 Pro", "MacBook Air M4", "Vision Headset"] },
        { id: "G-2", title: "NIKE FLAGSHIP", color: "#f97316", items: ["Air Jordan High", "Running Gear", "Sport Bags"] },
        { id: "G-3", title: "ROLEX & CO.", color: "#eab308", items: ["Submariner Gold", "Chronograph", "Luxury Straps"] },
        { id: "G-4", title: "SONY HUB", color: "#6366f1", items: ["PS5 Pro Console", "WH-1000XM6", "Alpha Camera"] }
      ]
    },
    {
      level: 1,
      name: "First Floor — Fashion & Apparel",
      floorColor: "#27272a",
      shops: [
        { id: "F1-1", title: "ZARA STUDIO", color: "#ec4899", items: ["Winter Blazers", "Denim Jacket", "Evening Wear"] },
        { id: "F1-2", title: "H&M URBAN", color: "#ef4444", items: ["Street Hoodies", "Cotton Tees", "Sneakers"] },
        { id: "F1-3", title: "LENSKART", color: "#14b8a6", items: ["Aviator Shades", "Blue-Cut Frames", "Smart Glasses"] },
        { id: "F1-4", title: "SEPHORA", color: "#d946ef", items: ["Perfume Set", "Matte Lipsticks", "Skincare Kit"] }
      ]
    },
    {
      level: 2,
      name: "Second Floor — Food Court & Gaming",
      floorColor: "#1e1b4b",
      shops: [
        { id: "F2-1", title: "STARBUCKS", color: "#22c55e", items: ["Caramel Latte", "Cold Brew", "Choco Croissant"] },
        { id: "F2-2", title: "DOMINO'S PIZZA", color: "#3b82f6", items: ["Farmhouse Pizza", "Garlic Bread", "Choco Lava"] },
        { id: "F2-3", title: "ARCADE ZONE", color: "#a855f7", items: ["VR Racing", "Bowling Lanes", "Claw Machines"] },
        { id: "F2-4", title: "BURGER KING", color: "#f59e0b", items: ["Whopper Meal", "Crispy Fries", "Oreo Shake"] }
      ]
    }
  ]
};

const { MongoClient } = require("mongodb");
const PORT = process.env.PORT || 5000;

async function start() {
  const client = await MongoClient.connect(process.env.MONGODB_URI);
  const malls = client.db("nexusmall").collection("malls");

  app.get("/api/mall", async (req, res) => {
    const saved = await malls.findOne({ _id: "main" });
    res.json(saved || mallData);
  });

  app.post("/api/mall/save", async (req, res) => {
    if (!req.body?.floors) return res.status(400).json({ message: "Invalid data" });
    await malls.replaceOne({ _id: "main" }, { floors: req.body.floors }, { upsert: true });
    res.json({ message: "Mall saved!" });
  });

  app.listen(PORT, () => console.log("Mall running on port " + PORT));
}

start().catch((err) => {
  console.error("Could not start:", err.message);
  process.exit(1);
});
