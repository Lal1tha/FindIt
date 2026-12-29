export default function Personal({ user = {} }) {
  return (
    <>
      <label>
        Full name
        <input
          name="name"
          defaultValue={user.name}
          required
          minLength={2}
          maxLength={100}
        />
      </label>
      <label>
        Phone number
        <input
          name="phone"
          type="tel"
          defaultValue={user.phone}
          required
          pattern="[+]?[0-9]{10,15}"
          title="10 to 15 digits"
        />
      </label>
    </>
  );
}
