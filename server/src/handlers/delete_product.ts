import { db } from '../db';
import { productsTable, cartItemsTable, transactionItemsTable } from '../db/schema';
import { eq } from 'drizzle-orm';

export const deleteProduct = async (id: number): Promise<boolean> => {
  try {
    // Check if product exists
    const existingProduct = await db.select()
      .from(productsTable)
      .where(eq(productsTable.id, id))
      .execute();

    if (existingProduct.length === 0) {
      throw new Error(`Product with id ${id} not found`);
    }

    // Check if product is referenced in cart items
    const cartReferences = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.product_id, id))
      .execute();

    if (cartReferences.length > 0) {
      throw new Error('Cannot delete product that exists in cart items');
    }

    // Check if product is referenced in transaction items
    const transactionReferences = await db.select()
      .from(transactionItemsTable)
      .where(eq(transactionItemsTable.product_id, id))
      .execute();

    if (transactionReferences.length > 0) {
      throw new Error('Cannot delete product that exists in transaction history');
    }

    // Delete the product
    const result = await db.delete(productsTable)
      .where(eq(productsTable.id, id))
      .execute();

    return true;
  } catch (error) {
    console.error('Product deletion failed:', error);
    throw error;
  }
};