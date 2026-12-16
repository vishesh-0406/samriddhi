import {
  Bus,
  CreditCard,
  Dumbbell,
  Film,
  Fuel,
  GraduationCap,
  Home,
  KeyRound,
  Landmark,
  Plane,
  Shapes,
  ShieldCheck,
  ShoppingBag,
  ShoppingBasket,
  Stethoscope,
  Utensils,
  Zap,
} from "lucide-react";
import { ExpenseCategory, normalizeLegacyCategory } from "@/types/samriddhi";

export function CategoryIcon({
  category,
  className = "h-4 w-4",
}: {
  category: ExpenseCategory | string;
  className?: string;
}) {
  const canonical = normalizeLegacyCategory(category);
  switch (canonical) {
    case "bills_and_utilities":
      return <Zap className={className} />;
    case "commute":
      return <Bus className={className} />;
    case "credit_card_bills":
      return <CreditCard className={className} />;
    case "entertainment":
      return <Film className={className} />;
    case "fitness":
      return <Dumbbell className={className} />;
    case "food_and_drinks":
      return <Utensils className={className} />;
    case "groceries":
      return <ShoppingBasket className={className} />;
    case "insurance":
      return <ShieldCheck className={className} />;
    case "medical":
      return <Stethoscope className={className} />;
    case "shopping":
      return <ShoppingBag className={className} />;
    case "emis_and_loans":
      return <Landmark className={className} />;
    case "education":
      return <GraduationCap className={className} />;
    case "fuel":
      return <Fuel className={className} />;
    case "household":
      return <Home className={className} />;
    case "rent":
      return <KeyRound className={className} />;
    case "travel":
      return <Plane className={className} />;
    case "miscellaneous":
    default:
      return <Shapes className={className} />;
  }
}
