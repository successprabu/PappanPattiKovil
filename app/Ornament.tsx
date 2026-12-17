export default function Ornament({ name }: { name: "lotus" | "lamp" }) {
  return (
    <picture className="ornament" aria-hidden="true">
      <source
        media="(prefers-reduced-motion: reduce)"
        srcSet={`/${name}.png`}
      />
      <img loading="lazy" width="54" height="54" src={`/${name}.gif`} alt="" />
    </picture>
  );
}
