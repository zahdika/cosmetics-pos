import { db } from '../db';
import { transactionsTable, transactionItemsTable, productsTable } from '../db/schema';
import { type TransactionWithItems } from '../schema';
import { eq } from 'drizzle-orm';

export const getTransaction = async (transactionId: number): Promise<TransactionWithItems | null> => {
  try {
    // First, get the main transaction record
    const transactionResults = await db.select()
      .from(transactionsTable)
      .where(eq(transactionsTable.id, transactionId))
      .execute();

    if (transactionResults.length === 0) {
      return null;
    }

    const transaction = transactionResults[0];

    // Then get all transaction items with their product details
    const itemResults = await db.select()
      .from(transactionItemsTable)
      .innerJoin(productsTable, eq(transactionItemsTable.product_id, productsTable.id))
      .where(eq(transactionItemsTable.transaction_id, transactionId))
      .execute();

    // Convert the results to the expected format
    const items = itemResults.map(result => ({
      id: result.transaction_items.id,
      product_id: result.transaction_items.product_id,
      quantity: result.transaction_items.quantity,
      price_at_time: parseFloat(result.transaction_items.price_at_time),
      subtotal: parseFloat(result.transaction_items.subtotal),
      product: {
        ...result.products,
        price: parseFloat(result.products.price)
      }
    }));

    // Return the complete transaction with items
    return {
      id: transaction.id,
      user_id: transaction.user_id,
      cashier_id: transaction.cashier_id,
      total_amount: parseFloat(transaction.total_amount),
      payment_method: transaction.payment_method,
      status: transaction.status,
      created_at: transaction.created_at,
      completed_at: transaction.completed_at,
      items
    };
  } catch (error) {
    console.error('Transaction retrieval failed:', error);
    throw error;
  }
};