import Form from "../components/Form";
import Password from "../components/Password";
import Personal from "../components/Personal";
import { useNavigate } from "react-router-dom";
export default function Register() {
  const nav = useNavigate();
  return (
    <div className="narrow">
      <h1>Join FindIt</h1>
      <Form url="/auth/register" label="Register" done={() => nav("/login")}>
        <Personal />
        <label>
          Email address
          <input name="email" type="email" required maxLength={254} />
        </label>
        <label>
          User type
          <select name="role">
            <option value="student">Student</option>
            <option value="staff">Staff</option>
          </select>
        </label>
        <Password />
        <small>Use 8 or more characters including letters and digits.</small>
        <Password label="Confirm password" name="confirmPassword" />
      </Form>
    </div>
  );
}
