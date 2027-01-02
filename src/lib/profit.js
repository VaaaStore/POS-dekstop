// Laba kotor hanya dari item yang punya harga beli.
export function profit(sales) {
  let value = 0, unknown = 0;
  sales.forEach((s) => s.items.forEach((i) => {
    if (Number(i.cost) > 0) value += (i.price - i.cost) * i.quantity; else unknown += 1;
  }));
  return { value: Math.round(value), unknown };
}
