import { useNavigate } from "react-router-dom";
import Form from "../components/Form";
import Password from "../components/Password";
import Personal from "../components/Personal";
import ImageUpload from "../components/ImageUpload";
import { imageURL } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { formatDate } from "../utils/formatDate";
import avatar from "../assets/images/default-avatar.svg";
export default function Profile() {
  const nav = useNavigate();
  const { user, setUser } = useAuth();
  return (
    <div className="narrow">
      <h1>Profile</h1>
      {user.must_change_password ? (
        <p>
          Change your temporary password before desk access. Use 12 or more
          characters with uppercase, lowercase and digits.
        </p>
      ) : (
        <>
          <Form
            multipart
            url="/users/avatar"
            label="Update avatar"
            done={setUser}
          >
            <img
              className="w-24 h-24 rounded-full object-cover"
              alt="Profile"
              src={user.avatar ? imageURL(user.avatar, "avatars") : avatar}
            />
            <h3>{user.name}</h3>
            <p>
              {user.email} · {user.role}
            </p>
            <small>Joined {formatDate(user.created_at)}</small>
            <ImageUpload name="avatar" label="New avatar" required />
          </Form>
          <Form url="/users/profile" method="put" done={setUser}>
            <Personal user={user} />
          </Form>
        </>
      )}
      <Form
        url="/users/password"
        method="put"
        label="Change password"
        done={(updated, form) => {
          form.reset();
          setUser(updated);
          if (user.must_change_password) nav("/coordinator/dashboard");
        }}
      >
        <Password
          label="Current password"
          name="currentPassword"
          strong={false}
        />
        <Password label="New password" />
        <Password name="confirmPassword" label="Confirm new password" />
      </Form>
    </div>
  );
}
