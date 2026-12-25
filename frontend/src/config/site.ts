export const siteConfig = {
  name: "Soul",
  title: "Soul — Tunisian Fashion House",
  description:
    "Tunisian fashion rooted in quiet elegance, comfort, quality, and timeless design. Offered through small-batch preorders.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  currencyCode: process.env.NEXT_PUBLIC_CURRENCY_CODE || "TND",
  currencyLabel: process.env.NEXT_PUBLIC_CURRENCY_LABEL || "TND",
  logo: {
    mark: "/logo/soul-monogram.jpg",
    alt: "Soul interlocking monogram",
  },
  contact: {
    instagram: {
      href: "https://www.instagram.com/soul_clothingbrand11/",
      label: "@soul_clothingbrand11",
    },
    whatsapp: {
      href: "https://wa.me/21626036363",
      label: "+216 26 036 363",
    },
  },
  navigation: [
    { label: "Home", href: "/" },
    { label: "Shop", href: "/shop" },
    { label: "About", href: "/about" },
    { label: "Feedback", href: "/feedback" },
    { label: "Contact", href: "/contact" },
  ],
} as const;
