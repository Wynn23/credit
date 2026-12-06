import {
  BookOpen,
  Briefcase,
  Car,
  Ellipsis,
  Film,
  HeartPulse,
  Laptop,
  Receipt,
  ShoppingBag,
  Sparkles,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
} from "lucide-react";

type CategoryIconProps = {
  name: string;
  className?: string;
};

export function CategoryIcon({ name, className = "h-4 w-4" }: CategoryIconProps) {
  const props = { className, "aria-hidden": true as const };

  switch (name) {
    case "utensils":
      return <Utensils {...props} />;
    case "car":
      return <Car {...props} />;
    case "receipt":
      return <Receipt {...props} />;
    case "shopping-bag":
      return <ShoppingBag {...props} />;
    case "heart-pulse":
      return <HeartPulse {...props} />;
    case "film":
      return <Film {...props} />;
    case "book-open":
      return <BookOpen {...props} />;
    case "briefcase":
      return <Briefcase {...props} />;
    case "sparkles":
      return <Sparkles {...props} />;
    case "laptop":
      return <Laptop {...props} />;
    case "trending-up":
      return <TrendingUp {...props} />;
    case "wallet":
      return <Wallet {...props} />;
    case "ellipsis":
      return <Ellipsis {...props} />;
    default:
      return <Tag {...props} />;
  }
}
