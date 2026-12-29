import { Link } from "react-router-dom";
import logo from "../assets/logo.svg";
export default function Brand() {
  return (
    <Link className="brand" to="/">
      <img src={logo} alt="" />
      Find<span>It</span>
    </Link>
  );
}
