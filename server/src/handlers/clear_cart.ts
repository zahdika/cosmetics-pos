import { db } from '../db';
import { cartItemsTable } from '../db/schema';
import { eq } from 'drizzle-orm';

export const clearCart = async (userId: number): Promise<boolean> => {
  try {
    // Delete all cart items for the specified user
    const result = await db.delete(cartItemsTable)
      .where(eq(cartItemsTable.user_id, userId))
      .execute();

    // Return true to indicate operation completed successfully
    // Note: Even if no items were deleted (empty cart), this is still successful
    return true;
  } catch (error) {
    console.error('Cart clearing failed:', error);
    throw error;
  }
};