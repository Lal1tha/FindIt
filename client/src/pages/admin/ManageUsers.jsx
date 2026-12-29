import Form from "../../components/Form";
import Personal from "../../components/Personal";
import { formatDate } from "../../utils/formatDate";
import EmptyState from "../../components/EmptyState";
import Resource from "../../components/Resource";
import ConfirmDialog from "../../components/ConfirmDialog";
import Pagination from "../../components/Pagination";
import { useSearchParams } from "react-router-dom";
import { act, useData } from "../../services/api";
export default function ManageUsers() {
  const [params, set] = useSearchParams(),
    state = useData("/admin/users?" + params),
    page = +params.get("page") || 1;
  return (
    <>
      <h1>Manage users</h1>
      <details className="my-4">
        <summary className="accent">+ Create coordinator</summary>
        <Form
          url="/admin/coordinators"
          label="Create coordinator"
          done={(_, form) => {
            form.reset();
            form.closest("details").open = false;
            set({ role: "coordinator" });
          }}
        >
          <p>This creates a new account with the coordinator role.</p>
          <Personal />
          <label>
            Email
            <input name="email" type="email" autoComplete="off" required />
          </label>
          <p>
            Share the initial password privately. The coordinator changes it at first sign-in.
            Use at least 12 characters with uppercase and lowercase letters and a digit.
          </p>
          {["password", "confirmPassword"].map(name => (
            <label key={name}>
              {name === "password" ? "Initial password" : "Confirm password"}
              <input type="password" autoComplete="new-password" name={name} required
                minLength={12} pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{12,}" />
            </label>
          ))}
        </Form>
      </details>
      <form
        key={params.toString()}
        className="panel filters"
        onSubmit={(e) => {
          e.preventDefault();
          set(new URLSearchParams(new FormData(e.currentTarget)));
        }}
      >
        <label>
          Name or email
          <input name="q" defaultValue={params.get("q") || ""} />
        </label>
        <label>
          Role
          <select name="role" defaultValue={params.get("role") || ""}>
            <option value="">All</option>
            <option>student</option>
            <option>staff</option>
            <option>admin</option>
            <option>coordinator</option>
          </select>
        </label>
        <label>
          Status
          <select
            name="account_status"
            defaultValue={params.get("account_status") || ""}
          >
            <option value="">All</option>
            <option>active</option>
            <option>inactive</option>
          </select>
        </label>
        <button className="primary">Search</button>
      </form>
      <Resource state={state}>
        {({ rows, total }) => (
          <>
            <p>{total} accounts</p>
            {!rows.length && <EmptyState />}
            {rows.map((u) => (
              <div key={u.user_id} className="row panel justify-between">
                <div>
                  <strong>{u.name}</strong>
                  <p>{u.email} &middot; {u.role}</p>
                  <span className={"badge " + (u.account_status === "active" ? "approved" : "rejected")}>
                    {u.account_status}
                  </span>
                  <details className="mt-2">
                    <summary className="accent cursor-pointer">Account details</summary>
                    <p>Account #{u.user_id}</p>
                    <p>Phone: {u.phone || "Not provided"}</p>
                    {u.created_at && <p>Registered {formatDate(u.created_at)}</p>}
                    {u.role === "coordinator" && !!u.must_change_password && <p>First password change pending</p>}
                  </details>
                </div>
                {u.role === "coordinator" && (
                  <details>
                    <summary>Edit coordinator</summary>
                    <Form
                      url={"/admin/coordinators/" + u.user_id}
                      method="patch"
                    >
                      <Personal user={u} />
                    </Form>
                  </details>
                )}
                {u.role !== "admin" && (
                  <ConfirmDialog
                    label={
                      u.account_status === "active" ? "Deactivate" : "Activate"
                    }
                    prompt={(u.account_status === "active" ? "Deactivate access for " : "Activate access for ") + u.name + "?"}
                    onConfirm={() =>
                      act("/admin/users/" + u.user_id + "/status", "patch", {
                        account_status:
                          u.account_status === "active" ? "inactive" : "active",
                      })
                    }
                  />
                )}
              </div>
            ))}
            <Pagination
              page={page}
              total={total}
              onPage={(v) => {
                params.set("page", v);
                set(params);
              }}
            />
          </>
        )}
      </Resource>
    </>
  );
}
