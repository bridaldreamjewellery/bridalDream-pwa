import { Link } from "react-router";

const BASE =
  "relative inline-flex flex-1 items-center justify-center gap-2 rounded-sm border font-body font-medium tracking-[0.04em] whitespace-nowrap transition-colors duration-300 hover:z-10 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-60";

const LOOKS = {
  primary: "border-accent bg-accent text-on-accent hover:border-accent-hover hover:bg-accent-hover sm:rounded-r-none",
  secondary: "border-thread/60 bg-surface text-text hover:border-accent hover:text-accent sm:-ml-px sm:rounded-l-none",
};

const SIZES = {
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-6 text-[0.95rem]",
  lg: "h-13 px-8 text-base",
};

function Part({ look, size, action }) {
  const { label, icon: Icon, to, href, onClick, disabled = false, ...rest } = action;
  const classes = `${BASE} ${LOOKS[look]} ${SIZES[size]}`;
  const content = (
    <>
      {Icon && <Icon size={18} aria-hidden="true" />}
      {label}
    </>
  );

  if (to) return <Link to={to} className={classes} {...rest}>{content}</Link>;
  if (href) return <a href={href} className={classes} {...rest}>{content}</a>;
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={classes} {...rest}>
      {content}
    </button>
  );
}

/* Two actions as one unit: a filled main action joined to a quieter second one.
   Side by side from the sm breakpoint up, stacked on phones.
   Each action: { label, icon, to | href | onClick, disabled }.
   Example: <DualCombination primary={{ label: "Add to bag", icon: ShoppingBag, onClick }} secondary={{ label: "Order on WhatsApp", href }} /> */
export default function DualCombination({ primary, secondary, size = "md", className = "" }) {
  return (
    <div className={`flex w-full flex-col gap-2 sm:inline-flex sm:w-auto sm:flex-row sm:gap-0 ${className}`}>
      <Part look="primary" size={size} action={primary} />
      <Part look="secondary" size={size} action={secondary} />
    </div>
  );
}