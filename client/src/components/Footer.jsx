import CentreInfo from "../components/CentreInfo";
import Brand from "../components/Brand";
import { Link } from "react-router-dom";
export default function Footer() {
  return (
    <footer>
      <div className="wrap">
        <div className="row justify-between">
          <Brand />
          <Link to="/about">About</Link>
          <Link to="/lost-items">Lost Items</Link>
          <Link to="/found-items">Found Items</Link>
        </div>
        <p className="my-4">
          A campus noticeboard for lost and found belongings. Reports are
          public. Ownership evidence is private.
        </p>
        <CentreInfo compact />
        <small>© {new Date().getFullYear()} FindIt</small>
      </div>
    </footer>
  );
}
