import Actions from "../components/Actions";
import Steps from "../components/Steps";
export default function About() {
  return (
    <>
      <h1>About FindIt</h1>
      <div className="panel space-y-5">
        <h3>One place for campus belongings</h3>
        <p>
          Students and staff post reports and compare possible matches.
          Administrators and coordinators review private proof and coordinators
          record verified physical handovers. Student and staff roles are
          self-selected.
        </p>
        <h3>Protect your privacy</h3>
        <p>
          Keep contact details, ID numbers and distinguishing marks off public
          posts and photographs. Share identifying details only in the private
          claim form. Meet at a trusted campus office for handover.
        </p>
        <Actions />
      </div>
      <Steps />
    </>
  );
}
