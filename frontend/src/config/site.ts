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
    email: process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "",
    phone: process.env.NEXT_PUBLIC_CONTACT_PHONE?.trim() || "",
    instagram: process.env.NEXT_PUBLIC_CONTACT_INSTAGRAM?.trim() || "",
  },
  navigation: [
    { label: "Home", href: "/" },
    { label: "Shop", href: "/shop" },
    { label: "About", href: "/about" },
    { label: "Feedback", href: "/feedback" },
    { label: "Contact", href: "/contact" },
  ],
} as const;
