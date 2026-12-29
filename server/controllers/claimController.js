import { query, transaction } from "../config/db.js";
import { check, exists, field, id } from "../utils/validators.js";
import { claims, submit } from "../models/claimModel.js";
import { save } from "../utils/fileUtils.js";
export async function mine(req, res) {
  const uid = req.user?.user_id ?? null;
  return claims(query, uid);
}
export async function one(req, res) {
  const uid = req.user?.user_id ?? null;
  const key = id(req.params.id ?? req.params.itemId);
  return exists((await claims(query, uid, key))[0]);
}
export async function create(req, res) {
  const b = req.body || {};
  const uid = req.user?.user_id ?? null;
  return save("claims", req.image, (image) =>
    transaction((q) =>
      submit(
        q,
        uid,
        id(b.item_id),
        b.lost_item_id ? id(b.lost_item_id) : null,
        field(b.proof_description, "Proof", 20, 3000),
        image,
      ),
    ),
  );
}
