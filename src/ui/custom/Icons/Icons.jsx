/* Every icon on the site comes from here, so size and line weight stay the same. */
import { CircleHelp, FileText, Info, Lock, MapPin, Menu, MessageCircle, ShoppingBag, Store, User, X } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";

const make = (LucideIcon) =>
  function Icon({ className = "size-5" }) {
    return <LucideIcon className={`shrink-0 ${className}`} strokeWidth={1.5} aria-hidden="true" />;
  };

export const ShopIcon = make(Store);
export const HelpIcon = make(CircleHelp);
export const ChatIcon = make(MessageCircle);
export const DocIcon = make(FileText);
export const LockIcon = make(Lock);
export const InfoIcon = make(Info);
export const PinIcon = make(MapPin);
export const UserIcon = make(User);
export const BagIcon = make(ShoppingBag);
export const MenuIcon = make(Menu);
export const CloseIcon = make(X);

export const WhatsAppIcon = ({ className = "size-5" }) => (
  <FaWhatsapp className={`shrink-0 ${className}`} aria-hidden="true" />
);