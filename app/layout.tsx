import "./style.css";
export const metadata = {
  title: "엽쌤스쿨배 글쓰기 대회",
  description: "우리 반 모두가 작가이자 심사위원이 되는 시간",
};
export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fffaf0",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
