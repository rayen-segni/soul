import { describe, expect, it } from "vitest";
import { getProductGallery } from "@/config/media";

const product = {
  id: "product-1",
  reference: "SOUL-JKT-001",
  name: "Utility Jacket",
  image_url: "/pcitures/front-legacy.jpg",
};

describe("getProductGallery", () => {
  it("orders only the available angles with Front first", () => {
    const gallery = getProductGallery({
      ...product,
      images: [
        { angle: "right", url: "/pcitures/right.jpg" },
        { angle: "back", url: "/pcitures/back.jpg" },
        { angle: "front", url: "/pcitures/front.jpg" },
      ],
    });

    expect(gallery.map((image) => image.angle)).toEqual(["front", "back", "right"]);
    expect(gallery[0]?.src).toBe("/pcitures/front.jpg");
  });

  it("supports a two-image product without inventing other angles", () => {
    const gallery = getProductGallery({
      ...product,
      images: [
        { angle: "back", url: "/pcitures/back.jpg" },
        { angle: "front", url: "/pcitures/front.jpg" },
      ],
    });

    expect(gallery).toHaveLength(2);
    expect(gallery.map((image) => image.angle)).toEqual(["front", "back"]);
  });

  it("falls back to the legacy single image when angle data is absent", () => {
    const gallery = getProductGallery({ ...product, images: [] });

    expect(gallery).toEqual([
      {
        angle: "front",
        src: product.image_url,
        alt: "Utility Jacket (SOUL-JKT-001)",
      },
    ]);
  });
});
