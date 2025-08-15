import { db } from '../db';
import { cartItemsTable } from '../db/schema';
import { eq } from 'drizzle-orm';

export async function removeFromCart(cartItemId: number): Promise<boolean> {
  try {
    // Attempt to delete the cart item
    const result = await db.delete(cartItemsTable)
      .where(eq(cartItemsTable.id, cartItemId))
      .execute();

    // Return true if a row was deleted, false otherwise
    return (result.rowCount ?? 0) > 0;
  } catch (error) {
    console.error('Failed to remove item from cart:', error);
    throw error;
  }
}