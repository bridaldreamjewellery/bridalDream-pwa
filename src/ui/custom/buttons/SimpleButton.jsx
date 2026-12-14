import { Link } from "react-router";
import { Loader2 } from "lucide-react";

const BASE =
  "group relative inline-flex shrink-0 items-center justify-center gap-2 font-body font-medium tracking-[0.04em] transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-60";

const VARIANTS = {
  // filled claret (light) or champagne gold (dark)
  solid: "rounded-sm border border-accent bg-accent text-on-accent hover:border-accent-hover hover:bg-accent-hover",
  // gold hairline that fills on hover
  outline: "rounded-sm border border-thread/60 bg-transparent text-text hover:border-accent hover:bg-accent hover:text-on-accent",
  // plain text with a gold underline
  text: "rounded-none border-b border-thread/70 pb-1 text-text hover:border-accent hover:text-accent",
};

const SIZES = {
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-6 text-[0.95rem]",
  lg: "h-13 px-8 text-base",
};

/* Storefront button.
   variant: solid | outline | text      size: sm | md | lg (ignored by "text")
   Pass `to` for an in-app link, `href` for an outside link, or neither for a real button.
   loading shows a spinner and blocks clicks. */
export default function SimpleButton({
  variant = "solid",
  size = "md",
  fullWidth = false,
  loading = false,
  disabled = false,
  type = "button",
  to,
  href,
  className = "",
  children,
  ...props
}) {
  const classes = `${BASE} ${VARIANTS[variant]} ${variant === "text" ? "" : SIZES[size]} ${fullWidth ? "w-full" : ""} ${className}`;
  const content = (
    <>
      {loading && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
      {children}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {content}
      </Link>
    );
  }
  if (href) {
    return (
      <a href={href} className={classes} {...props}>
        {content}
      </a>
    );
  }
  return (
    <button type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={classes} {...props}>
      {content}
    </button>
  );
}