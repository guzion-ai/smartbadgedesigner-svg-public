export default function PreviewJsonEditor({
  value,
  fallbackValue,
  saving,
  onChange,
  styles,
}) {
  return (
    <textarea
      disabled={saving}
      value={value || JSON.stringify(fallbackValue, null, 2)}
      onChange={(event) => onChange(event.target.value)}
      spellCheck="false"
      aria-label="Preview data JSON"
      style={styles.sourceTextarea}
    />
  );
}
