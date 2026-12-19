export const siteConfig = {
  name: "Soul",
  title: "Soul — Contemporary Urban Apparel",
  description:
    "Contemporary everyday apparel built on understated cuts, neutral tones, and small-batch preorders.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  currencyCode: process.env.NEXT_PUBLIC_CURRENCY_CODE || "TND",
  currencyLabel: process.env.NEXT_PUBLIC_CURRENCY_LABEL || "TND",
  logo: {
    white: "/logo/soul-logo-white.svg",
    navy: "/logo/soul-logo-navy.svg",
    alt: "Soul S logo",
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
