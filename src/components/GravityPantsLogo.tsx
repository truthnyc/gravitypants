import logo from "@/assets/site/gravity-pants-logo.svg.asset.json";
import symbol from "@/assets/site/gravity-pants-symbol.svg.asset.json";

export function GravityPantsLogo({
  size = 26,
  showWordmark = false,
  wordmarkSize,
}: {
  size?: number;
  showWordmark?: boolean;
  wordmarkSize?: number;
}) {
  const height = showWordmark && wordmarkSize ? Math.min(size, wordmarkSize * 28 / 17) : size;
  return (
    <span className="inline-flex max-w-full shrink-0 items-center">
      <img
        src={showWordmark ? logo.url : symbol.url}
        alt="Gravity Pants"
        width={showWordmark ? height * 138.352 / 25.9992 : height}
        height={height}
        className="block h-auto max-w-full"
      />
    </span>
  );
}
