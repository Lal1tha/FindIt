import Form from "../components/Form";
import Password from "../components/Password";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
export default function Login() {
  const { setUser } = useAuth(),
    nav = useNavigate();
  return (
    <div className="narrow">
      <h1>Welcome back</h1>
      <Form
        url="/auth/login"
        label="Login"
        done={(user) => {
          setUser(user);
          nav(
            user.role === "coordinator"
              ? "/coordinator/dashboard"
              : user.role === "admin"
                ? "/admin"
                : "/dashboard",
          );
        }}
      >
        <label>
          Email address
          <input type="email" name="email" required />
        </label>
        <Password strong={false} />
        <Link className="accent" to="/register">
          Create an account
        </Link>
      </Form>
    </div>
  );
}
