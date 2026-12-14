export default function Tooltip({ label, block = false, className = "", children }) {
  return (
    <div title={label} className={`${block ? "block" : "inline-block"} ${className}`}>
      {children}
    </div>
  );
}
