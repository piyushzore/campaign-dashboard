import "./globals.css";

export const metadata = {
  title: "Performance Intelligence Hub | Campaign Analytics Dashboard",
  description:
    "Real-time Google Ads & Meta campaign analytics with AI-powered insights via Gemini. Track ROAS, CPA, CTR, and spot anomalies instantly.",
  keywords: "campaign analytics, google ads, meta ads, ROAS, CPA, performance marketing",
  openGraph: {
    title: "Performance Intelligence Hub",
    description: "AI-powered campaign analytics for Google Ads & Meta",
    type: "website",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
