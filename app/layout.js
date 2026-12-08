import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "@/component/navbar/navbar";
import CartDrawer from "@/component/cart/CartDrawer";
import Footer from "@/component/footer/footer";
import WhatsAppButton from "@/component/whatsappButton/WhatsAppButton";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "ILHAM COLLECTION",
  description: "Discover premium fabrics, fashion, and ready-to-wear clothing at ILHAM COLLECTION.",
  icons: {
    icon: "/ilham-collection.jpeg",
  },
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Navbar />
        {children}
        <CartDrawer />
        <Footer />
        <WhatsAppButton />
      </body>
    </html>
  );
}
