import { db } from '../db';
import { cartItemsTable, productsTable } from '../db/schema';
import { type UpdateCartItemInput, type CartItem } from '../schema';
import { eq } from 'drizzle-orm';

export async function updateCartItem(input: UpdateCartItemInput): Promise<CartItem> {
  try {
    // First, fetch the existing cart item to ensure it exists and get product_id
    const existingCartItems = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.id, input.id))
      .execute();

    if (existingCartItems.length === 0) {
      throw new Error('Cart item not found');
    }

    const existingItem = existingCartItems[0];

    // Check if product has sufficient stock
    const products = await db.select()
      .from(productsTable)
      .where(eq(productsTable.id, existingItem.product_id))
      .execute();

    if (products.length === 0) {
      throw new Error('Product not found');
    }

    const product = products[0];
    if (product.stock_quantity < input.quantity) {
      throw new Error('Insufficient stock available');
    }

    // Update the cart item quantity
    const result = await db.update(cartItemsTable)
      .set({
        quantity: input.quantity
      })
      .where(eq(cartItemsTable.id, input.id))
      .returning()
      .execute();

    // Convert numeric fields back to numbers before returning
    const updatedItem = result[0];
    return {
      ...updatedItem,
      price_at_time: parseFloat(updatedItem.price_at_time)
    };
  } catch (error) {
    console.error('Cart item update failed:', error);
    throw error;
  }
}