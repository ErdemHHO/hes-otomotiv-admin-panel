// Raf kodu DROP ile başlayan ürünler tedarikçiden gelir, depoda bulunmaz (sunucudaki DROP_SHELF_PATTERN ile aynı kural)
export const isDropProduct = (product) => /^\s*drop/i.test(product?.shelf || "");
