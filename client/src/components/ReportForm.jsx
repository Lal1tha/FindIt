import CentreInfo from "./CentreInfo";
import Resource from "../components/Resource";
import Form from "../components/Form";
import ImageUpload from "../components/ImageUpload";
import { useNavigate } from "react-router-dom";
import { useData, imageURL } from "../services/api";
export default function ReportForm({ type, item = {} }) {
  const nav = useNavigate(),
    state = useData("/categories");
  return (
    <div className="narrow">
      <h1>
        {item.item_id ? "Edit" : "Report"} {type} item
      </h1>
      {type === "found" && <CentreInfo purpose="deposit" />}
      <Resource state={state}>
        {(cats) => (
          <Form
            multipart
            url={item.item_id ? "/items/" + item.item_id : "/items"}
            method={item.item_id ? "put" : "post"}
            label={item.item_id ? "Update report" : "Submit report"}
            done={(r) => nav("/items/" + r.item_id)}
          >
            <p>
              This report is public. Keep contact details and proof of ownership private.
            </p>
            <input type="hidden" name="item_type" value={type} />
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                Item name
                <input
                  placeholder="e.g. Blue backpack"
                  name="item_name"
                  required
                  minLength={2}
                  maxLength={120}
                  defaultValue={item.item_name}
                />
              </label>
              <label>
                Category
                <select
                  name="category_id"
                  required
                  defaultValue={item.category_id || ""}
                >
                  <option value="">Choose category</option>
                  {cats.map((c) => (
                    <option key={c.category_id} value={c.category_id}>
                      {c.category_name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Description
              <textarea
                placeholder="Describe the colour, size and appearance (at least 10 characters)."
                name="description"
                required
                minLength={10}
                maxLength={2000}
                defaultValue={item.description}
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                {type === "lost" ? "Last known location" : "Found location"}
                <input
                  name="location"
                  required
                  minLength={2}
                  maxLength={150}
                  defaultValue={item.location}
                />
              </label>
              <label>
                Date {type}
                <input
                  type="date"
                  name="item_date"
                  required
                  max={new Date().toISOString().slice(0, 10)}
                  defaultValue={item.item_date}
                />
              </label>
            </div>
            {item.image && (
              <img
                className="max-h-40"
                src={imageURL(item.image)}
                alt="Current photograph"
              />
            )}
            <ImageUpload label={item.image ? "Replace photo (optional)" : "Photo (optional)"} />
            {type === "found" && !item.item_id && (
              <label className="row">
                <input
                  type="checkbox"
                  required
                  value="true"
                  name="acknowledge"
                />
                I will take this item to the collection centre.
              </label>
            )}
          </Form>
        )}
      </Resource>
    </div>
  );
}
