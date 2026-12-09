import {
  Award,
  BookOpen,
  CalendarCheck,
  ChefHat,
  Clock,
  Coffee,
  CreditCard,
  ExternalLink,
  Gift,
  Globe,
  Heart,
  Instagram,
  Link2,
  Mail,
  MapPin,
  MessageCircle,
  Music,
  Phone,
  QrCode,
  ShoppingBag,
  Star,
  UtensilsCrossed,
  Wifi,
  Wine,
} from 'lucide-react';
import { isValidImageSrc } from '../lib/validation';

export const ICON_OPTIONS = [
  { id: 'UtensilsCrossed', label: 'Menu', Component: UtensilsCrossed },
  { id: 'Star', label: 'Reviews', Component: Star },
  { id: 'QrCode', label: 'QR Pay', Component: QrCode },
  { id: 'MessageCircle', label: 'WhatsApp', Component: MessageCircle },
  { id: 'Instagram', label: 'Instagram', Component: Instagram },
  { id: 'Phone', label: 'Phone', Component: Phone },
  { id: 'MapPin', label: 'Location', Component: MapPin },
  { id: 'CalendarCheck', label: 'Booking', Component: CalendarCheck },
  { id: 'Globe', label: 'Website', Component: Globe },
  { id: 'ExternalLink', label: 'External', Component: ExternalLink },
  { id: 'Coffee', label: 'Coffee', Component: Coffee },
  { id: 'Wine', label: 'Drinks', Component: Wine },
  { id: 'ChefHat', label: 'Chef', Component: ChefHat },
  { id: 'Gift', label: 'Gift Card', Component: Gift },
  { id: 'ShoppingBag', label: 'Order', Component: ShoppingBag },
  { id: 'CreditCard', label: 'Card', Component: CreditCard },
  { id: 'Wifi', label: 'Wi-Fi', Component: Wifi },
  { id: 'Clock', label: 'Hours', Component: Clock },
  { id: 'Mail', label: 'Email', Component: Mail },
  { id: 'BookOpen', label: 'Story', Component: BookOpen },
  { id: 'Heart', label: 'Loyalty', Component: Heart },
  { id: 'Award', label: 'Awards', Component: Award },
  { id: 'Music', label: 'Events', Component: Music },
  { id: 'Link2', label: 'Link', Component: Link2 },
] as const;

const ICON_MAP = Object.fromEntries(ICON_OPTIONS.map((i) => [i.id, i.Component]));

interface LinkIconProps {
  name: string;
  customIconUrl?: string;
  className?: string;
}

export function LinkIcon({ name, customIconUrl, className = 'w-5 h-5' }: LinkIconProps) {
  if (customIconUrl && isValidImageSrc(customIconUrl)) {
    return (
      <img
        src={customIconUrl}
        alt=""
        referrerPolicy="no-referrer"
        className={`${className} rounded object-cover`}
      />
    );
  }
  const Icon = ICON_MAP[name] ?? ExternalLink;
  return <Icon className={className} />;
}
