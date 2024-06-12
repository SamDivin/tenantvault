import "./globals.css";
export const metadata = { title: "tenantvault — Progression" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html>
      <body>{children}</body>
    </html>
  );
}
