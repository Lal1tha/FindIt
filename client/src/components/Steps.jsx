export default function Steps() {
  return (
    <section>
      <h2>How it works</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          "Report a lost item or take a found item to the centre",
          "Browse found items and check availability",
          "Submit private proof when the item arrives",
          "Show your campus ID at the centre to collect your item",
        ].map((s, i) => (
          <div className="stat" key={s}>
            <strong>0{i + 1}</strong>
            {s}
          </div>
        ))}
      </div>
    </section>
  );
}
