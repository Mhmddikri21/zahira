import Dexie from "dexie";

// Semua data pribadi tinggal di IndexedDB browser ini.
// Tidak ada foto yang dikirim ke cloud secara default.
export const db = new Dexie("virtual-outfit-studio");

db.version(1).stores({
  body: "id, updatedAt",
  clothes: "++id, category, subcategory, createdAt, name",
  outfits: "++id, createdAt, updatedAt, name",
});

export const CATEGORIES = {
  Tops: ["T-shirt", "Shirt", "Hoodie", "Sweater", "Jacket", "Cardigan"],
  Bottoms: ["Jeans", "Trousers", "Shorts", "Skirt"],
  Dresses: ["Casual Dress", "Formal Dress"],
  Shoes: ["Sneakers", "Boots", "Sandals", "Formal Shoes"],
  Accessories: ["Bag", "Hat", "Watch", "Glasses", "Belt"],
};

export async function getBody() {
  return (await db.body.get("main")) || null;
}

export async function saveBody(data) {
  await db.body.put({ id: "main", ...data, updatedAt: Date.now() });
}

export async function deleteBody() {
  await db.body.delete("main");
}
