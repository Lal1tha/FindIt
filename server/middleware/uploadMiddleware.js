import multer from "multer";
import sharp from "sharp";
import path from "node:path";
import { check } from "../utils/validators.js";
export const upload = (name) => [
  multer({
    limits: { fileSize: 5242880, files: 1, fields: 12, fieldSize: 10000 },
  }).single(name),
  async (req, res, next) => {
    if (req.file) {
      const { originalname, mimetype, buffer } = req.file;
      const ext = path
        .extname(originalname)
        .toLowerCase()
        .slice(1)
        .replace(/^jpg$/, "jpeg");
      const image = sharp(buffer, { limitInputPixels: 25000000 });
      const metadata = await image.metadata().catch(() => null);
      check(
        ["jpeg", "png", "webp"].includes(ext) &&
          mimetype === "image/" + ext &&
          metadata?.format === ext,
        "Choose a genuine JPEG, PNG or WebP",
        415,
      );
      req.image = await image
        .resize({
          width: 2000,
          height: 2000,
          fit: "inside",
          withoutEnlargement: true,
        })
        .rotate()
        .webp({ quality: 88 })
        .toBuffer()
        .catch(() => null);
      check(req.image, "Damaged image", 415);
    }
    next();
  },
];
