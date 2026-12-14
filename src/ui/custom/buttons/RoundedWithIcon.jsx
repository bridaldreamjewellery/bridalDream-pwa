import { Link } from "react-router";
import { ArrowUpRight } from "lucide-react";

const BASE =
  "group inline-flex shrink-0 items-center justify-center rounded-full border font-body font-medium tracking-[0.04em] transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-60";

const VARIANTS = {
  solid: {
    pill: "border-accent bg-accent text-on-accent hover:border-accent-hover hover:bg-accent-hover",
    disc: "bg-on-accent text-accent",
  },
  outline: {
    pill: "border-thread/60 bg-transparent text-text hover:border-accent",
    disc: "bg-accent text-on-accent",
  },
};

// pill: height and padding with the icon disc on the right. round: icon-only circle.
const SIZES = {
  sm: { pill: "h-10 gap-3 pl-5 pr-1 text-sm", disc: "size-8", round: "size-10", icon: 16 },
  md: { pill: "h-12 gap-4 pl-6 pr-1.5 text-[0.95rem]", disc: "size-9", round: "size-12", icon: 18 },
  lg: { pill: "h-14 gap-5 pl-8 pr-2 text-base", disc: "size-10", round: "size-14", icon: 20 },
};

/* Rounded pill button with an icon in a disc on the right (the arrow nudges on hover).
   With no children it becomes a round icon-only button, so pass ariaLabel then.
   variant: solid | outline      size: sm | md | lg
   icon: any lucide icon (default ArrowUpRight)
   Pass `to` for an in-app link, `href` for an outside link, or neither for a real button. */
export default function RoundedWithIcon({
  variant = "solid",
  size = "md",
  icon: Icon = ArrowUpRight,
  ariaLabel,
  disabled = false,
  type = "button",
  to,
  href,
  className = "",
  children,
  ...props
}) {
  const look = VARIANTS[variant];
  const s = SIZES[size];
  const iconOnly = !children;

  const classes = `${BASE} ${look.pill} ${iconOnly ? s.round : s.pill} ${className}`;
  const icon = (
    <Icon
      size={s.icon}
      aria-hidden="true"
      className="transition-transform duration-300 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
    />
  );
  const content = iconOnly ? (
    icon
  ) : (
    <>
      {children}
      <span className={`flex shrink-0 items-center justify-center rounded-full transition-colors duration-300 ${s.disc} ${look.disc}`}>
        {icon}
      </span>
    </>
  );
  const a11y = iconOnly ? { "aria-label": ariaLabel } : {};

  if (to) return <Link to={to} className={classes} {...a11y} {...props}>{content}</Link>;
  if (href) return <a href={href} className={classes} {...a11y} {...props}>{content}</a>;
  return (
    <button type={type} disabled={disabled} className={classes} {...a11y} {...props}>
      {content}
    </button>
  );
}