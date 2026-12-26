import "./style.css";
import "./studio.css";
import "./classroom.css";
export const metadata = {
  title: "엽쌤스쿨배 글쓰기 대회",
  description: "우리 반 모두가 작가이자 심사위원이 되는 시간",
  metadataBase: new URL("https://writing-contest-ys.vercel.app"),
  icons: {
    icon: [{ url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" }],
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: { capable: true, title: "글쓰기 대회" },
  openGraph: {
    type: "website",
    siteName: "엽쌤스쿨배 글쓰기 대회",
    locale: "ko_KR",
    url: "https://writing-contest-ys.vercel.app/",
    title: "엽쌤스쿨배 글쓰기 대회",
    description: "우리 반 모두가 작가이자 심사위원이 되는 시간",
    images: [
      {
        url: "https://writing-contest-ys.vercel.app/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "엽쌤스쿨배 글쓰기 대회",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    images: ["https://writing-contest-ys.vercel.app/og-image.jpg"],
  },
};
export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fffaf0",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="ko"
      data-qr-url="https://writing-contest-ys.vercel.app/"
      data-qr-src="/qr.svg"
      data-qr-name="엽쌤스쿨배 글쓰기 대회"
    >
      <body>
        {/* 📲 앱 설치 · 📱 QR (엽쌤의 다른 앱과 같은 도우미) */}
        <script src="/ys-install.js" defer />
        <script src="/ys-qr.js" defer />
        {children}
      </body>
    </html>
  );
}
