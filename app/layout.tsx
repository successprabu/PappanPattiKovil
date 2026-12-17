import "@fontsource/noto-serif-tamil/700.css";
import "@fontsource/noto-sans-tamil/400.css";
import "@fontsource/noto-sans-tamil/600.css";
import "./style.css";
export const metadata = {
  title: "அருள்மிகு ஒச்சாண்டம்மன் கோயில் | Pappanpatti",
  manifest: "/app.webmanifest",
  icons: { icon: "/logo.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ta">
      <body>{children}</body>
    </html>
  );
}
