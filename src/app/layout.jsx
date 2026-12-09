import "@/css/theme.css";
import Shell from "@/components/Shell";

export const metadata = {
  title: "SmartBadge Designer-SVG",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
