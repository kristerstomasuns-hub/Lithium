/* Komerza products for each plan. Public IDs only, never API keys.
   The account page's Checkout button opens Komerza's checkout popup for them.
   Add a variantId if a product has more than one variant. */
window.LITHIUM_KOMERZA = {
  starter:  { productId: "c99071b8-aa56-4e85-be98-9e60bc0017ca", variantId: "c0908c86-a5e8-408b-855d-54657e03b974" }, // Lithium Weekly
  pro:      { productId: "bdf1eb02-5821-4221-af7d-29b550e80094", variantId: "09ee3302-a180-450b-80dd-ed3240866302" }, // Lithium Monthly
  lifetime: { productId: "0922e661-f222-42ed-9cb6-a55d2c0d1a02", variantId: "98aa653f-46a2-459c-a251-60e0da113ba1" }  // Lithium Lifetime
};
