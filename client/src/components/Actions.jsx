import { Link } from "react-router-dom";
import { Search, PackageCheck } from "lucide-react";
export default function Actions() {
  return (
    <div className="row">
      <Link className="primary" to="/report-lost">
        <Search size={19} />
        Report Lost Item
      </Link>
      <Link className="outlineBtn" to="/report-found">
        <PackageCheck size={20} />
        Report Found Item
      </Link>
    </div>
  );
}
