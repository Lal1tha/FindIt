import { list } from "./itemModel.js";
export const favourites = (q, user) =>
  list(
    q,
    user,
    {},
    "i.item_id IN (SELECT item_id FROM favourites WHERE user_id=?)",
    [user],
  );
