import "./globals.css";
import ApplicationThemeConfig from "./ApplicationThemeConfig";

export const metadata = { title: "SteamSize" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="bg-gray-100 text-gray-900 dark:bg-[#14181d] dark:text-gray-100">
        <ApplicationThemeConfig />
        {children}
      </body>
    </html>
  );
}
