import { Package } from "lucide-react";

export default function AppIcon({ name, className = "" }) {
  return <Package aria-hidden="true" className={className} data-icon={name} />;
}
