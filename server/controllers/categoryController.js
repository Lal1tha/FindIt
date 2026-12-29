import { query, transaction } from "../config/db.js";
import { check, exists, field, id } from "../utils/validators.js";
import { categories } from "../models/categoryModel.js";
export async function all(req, res) {
  return categories(query);
}
