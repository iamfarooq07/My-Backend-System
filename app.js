import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import multer from "multer";
import fs from "fs";
import path from "path";

// Routes
import { router as userRoutes } from "./routes/userRoutes.js";
import { router as categoryRoutes } from "./routes/categoryRoutes.js";
import { router as menuItemRoutes } from "./routes/menuItemRoutes.js";
import { router as cartRoutes } from "./routes/cartRoutes.js";
import { router as orderRoutes } from "./routes/orderRoutes.js";
import { router as inventoryRoutes } from "./routes/inventoryRoutes.js";
import { router as dashboardRoutes } from "./routes/dashboardRoutes.js";

// Middleware
import { errorHandler } from "./middleware/errorMiddleware.js";

const app = express();
app.use(express.json());
console.log("CLOUDINARY_CLOUD_NAME:", process.env.CLOUDINARY_CLOUD_NAME);
console.log("CLOUDINARY_API_KEY:", process.env.CLOUDINARY_API_KEY);
console.log("CLOUDINARY_API_SECRET:", process.env.CLOUDINARY_API_SECRET);

// ======= Mongoose Setup =======
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => console.log("DB connected"))
  .catch((err) => console.log("DB connection error:", err));

// ======= Cloudinary Setup =======
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});


// ======= File Schema =======
const fileSchema = new mongoose.Schema(
  {
    originalName: String,
    cloudinaryUrl: String,
    cloudinaryId: String,
    fileType: String,
    fileSize: Number,
  },
  { timestamps: true }
);

const File = mongoose.model("File", fileSchema);

// ======= Ensure uploads folder exists =======
const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

// ======= Multer Setup =======
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const safeName = file.originalname.replace(/\s+/g, "_");
    cb(null, `${timestamp}-${safeName}`);
  },
});

const upload = multer({ storage });

// ======= Routes =======
app.get("/", (req, res) => res.send("OK"));

// ======= File Upload Route =======
app.post("/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });

    const absolutePath = path.resolve(req.file.path); 

    const cloudinaryResult = await cloudinary.uploader.upload(absolutePath, {
      folder: "express_upload",
    });

    fs.unlinkSync(req.file.path); // delete local file

    const savedFile = await File.create({
      originalName: req.file.originalname,
      cloudinaryUrl: cloudinaryResult.secure_url,
      cloudinaryId: cloudinaryResult.public_id,
      fileType: req.file.mimetype,
      fileSize: req.file.size,
    });

    res.status(201).json({ message: "File uploaded & saved to DB", file: savedFile });
  } catch (error) {
    console.error("Upload Error:", error);
    res.status(500).json({ message: "Upload failed", error: error.message });
  }
});

// ======= Mount API Routes =======
app.use("/api", userRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/menu-items", menuItemRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/dashboard", dashboardRoutes);

// ======= Error Handler =======
app.use(errorHandler);

// ======= Start Server =======
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Server running on port ${port}`));