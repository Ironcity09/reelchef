import "./style.css";
export const metadata = {
  title: "ReelChef – Meine Küche",
  description: "Deine Rezepte, dein Wochenplan und deine Einkaufsliste",
  manifest: "/manifest.webmanifest",
  icons: { apple: "/180.png" },
};
export const viewport = { viewportFit: "cover", themeColor: "#255940" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body>{children}</body>
    </html>
  );
}
