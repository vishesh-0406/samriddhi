import {
  Coins,
  Landmark,
  PiggyBank,
  Shield,
  Target,
  TrendingUp,
} from "lucide-react";
import { SavingsBucket } from "@/types/samriddhi";

export function SavingsBucketIcon({
  bucket,
  className = "h-4 w-4",
}: {
  bucket: SavingsBucket;
  className?: string;
}) {
  switch (bucket) {
    case "budget_surplus":
      return <PiggyBank className={className} />;
    case "stocks_mf":
      return <TrendingUp className={className} />;
    case "gold":
      return <Coins className={className} />;
    case "fd_corpus":
      return <Landmark className={className} />;
    case "emergency":
      return <Shield className={className} />;
    default:
      return <Target className={className} />;
  }
}
