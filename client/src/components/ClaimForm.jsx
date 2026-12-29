import Form from "../components/Form";
import ImageUpload from "../components/ImageUpload";
import { useNavigate } from "react-router-dom";
import { useData } from "../services/api";
export default function ClaimForm({ item }) {
  const reports = useData("/items/my-reports"),
    nav = useNavigate();
  const eligible = (i) =>
    i.item_type === "lost" && !i.locked && i.category_id === item.category_id &&
    i.item_date <= item.item_date && ["active", "matched"].includes(i.status);
  return (
    <Form
      url="/claims"
      multipart
      label="Submit claim"
      done={() => nav("/my-claims")}
    >
      <h3>Claim {item.item_name}</h3>
      <input name="item_id" type="hidden" value={item.item_id} />
      <label>
        How can you identify this item?
        <textarea
          required
          minLength={20}
          maxLength={3000}
          name="proof_description"
          placeholder="Describe a hidden mark or unique contents."
        />
        <small>Private to reviewers. Use at least 20 characters.</small>
      </label>
      {reports.data?.some(eligible) && (
        <label>
          Link a lost report (optional)
          <select name="lost_item_id">
            <option value="">None</option>
            {reports.data
              .filter(eligible)
              .map((i) => (
                <option key={i.item_id} value={i.item_id}>
                  {i.item_name} · {i.item_date}
                </option>
              ))}
          </select>
        </label>
      )}
      <ImageUpload
        name="proof_image"
        label="Earlier photo of the item (optional)"
      />
    </Form>
  );
}
