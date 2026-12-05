import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import { AppProvider } from "../components/AppContext";
import Navbar from "../components/Navbar";
import VoiceAssistant from "../components/VoiceAssistant";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--font-playfair" });

export const metadata = {
  title: "MedClaim Audit v2 — Medical Bill & Insurance Claim Audit",
  description:
    "Verify hospital bill authenticity, detect overcharges against reference prices, compute claimable amounts, and generate appeal letters.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable}`}>
      <body className="font-sans antialiased selection:bg-gold-400/30 selection:text-gold-200">
        <AppProvider>
          <div className="flex min-h-screen flex-col">
            <Navbar />
            <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 sm:px-6">
              {children}
            </main>
            <footer className="border-t border-gold-400/15 bg-navy-950/80 px-4 py-4 text-center text-xs text-slate-400">
              Not legal or medical advice. Files are sent to Gemini for analysis. DEMO reference prices &amp; tax rates are for testing until official schedules are entered.
            </footer>
          </div>
          <VoiceAssistant />
        </AppProvider>
      </body>
    </html>
  );
}
