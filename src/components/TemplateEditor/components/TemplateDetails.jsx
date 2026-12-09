export default function TemplateDetails({
  name,
  description,
  saving,
  onNameChange,
  onDescriptionChange,
  styles,
}) {
  return (
    <section style={styles.detailsSection}>
      <h3 style={styles.sectionHeading}>Template Details</h3>
      <div style={styles.grid}>
        <label>
          Name *
          <input
            disabled={saving}
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
            placeholder="Visitor Badge"
            style={styles.input}
          />
        </label>
        <label>
          Description
          <input
            disabled={saving}
            value={description}
            onChange={(event) => onDescriptionChange(event.target.value)}
            placeholder="Standard visitor badge"
            style={styles.input}
          />
        </label>
      </div>
    </section>
  );
}
