import { db } from '../db';
import { cartItemsTable, productsTable } from '../db/schema';
import { type CartWithProduct } from '../schema';
import { eq } from 'drizzle-orm';

export async function getCart(userId: number): Promise<CartWithProduct[]> {
  try {
    // Join cart items with product details
    const results = await db.select()
      .from(cartItemsTable)
      .innerJoin(productsTable, eq(cartItemsTable.product_id, productsTable.id))
      .where(eq(cartItemsTable.user_id, userId))
      .execute();

    // Transform joined results and handle numeric conversions
    return results.map(result => ({
      id: result.cart_items.id,
      user_id: result.cart_items.user_id,
      product_id: result.cart_items.product_id,
      quantity: result.cart_items.quantity,
      price_at_time: parseFloat(result.cart_items.price_at_time), // Convert numeric to number
      created_at: result.cart_items.created_at,
      product: {
        id: result.products.id,
        name: result.products.name,
        description: result.products.description,
        price: parseFloat(result.products.price), // Convert numeric to number
        stock_quantity: result.products.stock_quantity,
        category: result.products.category,
        brand: result.products.brand,
        created_at: result.products.created_at,
        updated_at: result.products.updated_at
      }
    }));
  } catch (error) {
    console.error('Failed to get cart:', error);
    throw error;
  }
}