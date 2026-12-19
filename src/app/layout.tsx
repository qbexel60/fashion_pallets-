import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
// The home hero's classes load with the global styles on every page. As a file of the home page's own, every other
// page preloaded it through its background prefetch of the home page, and Chrome then warned that it went unused.
import '@/components/HeroDoor.css';
import Logo from '@/components/Logo';
import AnimatedNavbar from '@/components/AnimatedNavbar';
import Footer from '@/components/Footer';
import { CartProvider } from '@/components/cart/CartContext';
import CartDrawer from '@/components/cart/CartDrawer';

const yourFont = localFont({
  src: [
    {
      path: '../fonts/FranieVariableTest-Bold.otf',
      weight: '700',
    },
  ],
  variable: '--font-yourfont',
  display: 'swap', // or 'optional' depending on your needs
});

export const metadata: Metadata = {
  // Makes the link preview image an absolute URL, which Facebook and WhatsApp need
  metadataBase: new URL('https://fashionpalletebd.com'),
  title: 'Fashion Palette BD',
  description:
    "Fashion Palette BD brings you exclusive, limited-stock women's fashion from China! Each handpicked bag, shoe and accessory is a one-time offer: once it's gone, it's gone for good. Don't miss out on truly unique finds. Grab your piece before it's too late!",
  // Link previews on Facebook, Messenger and WhatsApp. A page that sets its own openGraph (gallery product
  // pages) replaces this whole object, so it keeps its own picture.
  openGraph: {
    siteName: 'Fashion Palette BD',
    type: 'website',
    images: [{ url: '/og.jpg', width: 1200, height: 630, alt: 'Fashion Palette BD' }],
  },
  // No image here on purpose: Next.js copies each page's openGraph image, so product pages show their photo
  twitter: { card: 'summary_large_image' },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className=" scroll-smooth">
      <body
        suppressHydrationWarning
        className={`${yourFont.variable} antialiased bg-[#030507] text-white min-h-screen`}
      >
        <CartProvider>
          <div className="fixed inset-0 -z-10 h-full max-md:h-[100vh] w-full items-center px-5 py-24 [background:radial-gradient(125%_125%_at_50%_10%,#000_40%,#B947C7_100%)]"></div>
          <Logo />
          <AnimatedNavbar />
          {children}
          <Footer />
          <CartDrawer />
        </CartProvider>
      </body>
    </html>
  );
}
