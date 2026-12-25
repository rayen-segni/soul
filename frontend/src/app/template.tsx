"use client";

import { motion } from "framer-motion";
import { LUXURY_EASE } from "@/components/ui/MotionPrimitives";

/**
 * Subtle route transition wrapper applied automatically on page navigation
 * by Next.js App Router without blocking SSR or hiding content.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0.85, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.34, ease: LUXURY_EASE }}
    >
      {children}
    </motion.div>
  );
}
