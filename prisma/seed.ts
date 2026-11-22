import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const REGIONS: Record<string, string[]> = {
  "Greater Accra": ["Accra", "Tema", "Madina", "Kasoa"],
  Ashanti: ["Kumasi", "Obuasi", "Ejisu", "Mampong"],
  Central: ["Cape Coast", "Winneba", "Mankessim"],
  Eastern: ["Koforidua", "Nkawkaw", "Suhum"],
  Western: ["Takoradi", "Sekondi", "Tarkwa"],
  "Western North": ["Sefwi Wiawso", "Bibiani", "Enchi"],
  Volta: ["Ho", "Keta", "Aflao", "Hohoe"],
  Oti: ["Dambai", "Nkwanta", "Jasikan"],
  Northern: ["Tamale", "Yendi", "Savelugu"],
  Savannah: ["Damongo", "Bole", "Salaga"],
  "North East": ["Nalerigu", "Walewale", "Gambaga"],
  "Upper East": ["Bolgatanga", "Bawku", "Navrongo"],
  "Upper West": ["Wa", "Tumu", "Lawra"],
  Bono: ["Sunyani", "Berekum", "Dormaa Ahenkro"],
  "Bono East": ["Techiman", "Kintampo", "Atebubu"],
  Ahafo: ["Goaso", "Bechem", "Kenyasi"],
};

const CATEGORIES: { slug: string; name: string; keywords: string[] }[] = [
  { slug: "vehicles", name: "Vehicles", keywords: ["car", "toyota", "honda", "motorbike", "okada", "truck", "bus", "spare parts", "tyre", "pickup"] },
  { slug: "phones-tablets", name: "Phones & Tablets", keywords: ["iphone", "samsung", "tecno", "infinix", "tablet", "ipad", "smartphone", "charger", "airpods", "case"] },
  { slug: "electronics", name: "Electronics", keywords: ["tv", "television", "speaker", "camera", "headphones", "playstation", "console", "projector", "sound system", "decoder"] },
  { slug: "computers-laptops", name: "Computers & Laptops", keywords: ["laptop", "macbook", "hp", "dell", "lenovo", "desktop", "monitor", "printer", "keyboard", "router"] },
  { slug: "home-appliances", name: "Home Appliances", keywords: ["fridge", "refrigerator", "freezer", "washing machine", "microwave", "blender", "gas cooker", "air conditioner", "fan", "kettle"] },
  { slug: "furniture", name: "Furniture", keywords: ["sofa", "bed", "mattress", "wardrobe", "table", "chair", "dining set", "shelf", "desk", "cabinet"] },
  { slug: "fashion", name: "Fashion", keywords: ["dress", "shoes", "sneakers", "kente", "shirt", "bag", "wig", "jeans", "watch", "fabric"] },
  { slug: "health-beauty", name: "Health & Beauty", keywords: ["perfume", "cream", "makeup", "hair", "skincare", "shea butter", "soap", "supplement", "wheelchair", "sanitizer"] },
  { slug: "building-materials", name: "Building Materials", keywords: ["cement", "roofing sheet", "iron rod", "tiles", "paint", "sand", "gravel", "blocks", "pipe", "plywood"] },
  { slug: "agriculture-food", name: "Agriculture & Food", keywords: ["rice", "maize", "cassava", "tomato", "fertilizer", "poultry", "fish", "palm oil", "tractor", "seeds"] },
  { slug: "babies-kids", name: "Babies & Kids", keywords: ["pram", "stroller", "diapers", "toys", "baby cot", "school bag", "car seat", "baby clothes", "feeding bottle", "bicycle"] },
  { slug: "sports-outdoors", name: "Sports & Outdoors", keywords: ["football", "gym", "dumbbell", "treadmill", "bicycle", "jersey", "tent", "boots", "fishing", "yoga mat"] },
  { slug: "office-commercial", name: "Office & Commercial", keywords: ["office desk", "pos machine", "shelving", "generator", "cash register", "shop counter", "industrial sewing machine", "oven", "stationery", "banner"] },
  { slug: "solar-power", name: "Solar & Power", keywords: ["solar panel", "inverter", "battery", "generator", "ups", "stabilizer", "solar light", "charge controller", "cable", "power bank"] },
  { slug: "other", name: "Other", keywords: ["miscellaneous", "tools", "books", "musical instrument", "pets", "art", "antiques", "garden", "services", "collectibles"] },
];

async function main() {
  for (const [i, c] of CATEGORIES.entries()) {
    await prisma.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, keywords: c.keywords, sortOrder: i },
      create: { ...c, sortOrder: i },
    });
  }
  for (const [name, towns] of Object.entries(REGIONS)) {
    const slug = slugify(name);
    const region = await prisma.region.upsert({
      where: { slug },
      update: { name },
      create: { slug, name },
    });
    for (const town of towns) {
      await prisma.town.upsert({
        where: { regionId_name: { regionId: region.id, name: town } },
        update: {},
        create: { regionId: region.id, name: town },
      });
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
