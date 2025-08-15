import { db } from '../db';
import { productsTable, transactionsTable, transactionItemsTable, cartItemsTable } from '../db/schema';
import { type ProcessTransactionInput, type TransactionWithItems } from '../schema';
import { eq, and, sql } from 'drizzle-orm';

export async function processTransaction(input: ProcessTransactionInput): Promise<TransactionWithItems> {
  try {
    // Start transaction to ensure atomicity
    const result = await db.transaction(async (tx) => {
      // 1. Validate stock availability for all items
      for (const item of input.cart_items) {
        const products = await tx.select()
          .from(productsTable)
          .where(eq(productsTable.id, item.product_id))
          .execute();
        
        if (products.length === 0) {
          throw new Error(`Product with ID ${item.product_id} not found`);
        }

        const product = products[0];
        if (product.stock_quantity < item.quantity) {
          throw new Error(`Insufficient stock for product ${product.name}. Available: ${product.stock_quantity}, Requested: ${item.quantity}`);
        }
      }

      // 2. Calculate total amount
      const total_amount = input.cart_items.reduce((sum, item) => 
        sum + (item.price_at_time * item.quantity), 0
      );

      // 3. Create transaction record
      const transactionResult = await tx.insert(transactionsTable)
        .values({
          user_id: input.user_id,
          cashier_id: input.cashier_id,
          total_amount: total_amount.toString(),
          payment_method: input.payment_method,
          status: 'completed',
          completed_at: new Date()
        })
        .returning()
        .execute();

      const transaction = transactionResult[0];

      // 4. Create transaction items and update stock
      const transactionItems = [];
      for (const item of input.cart_items) {
        const subtotal = item.price_at_time * item.quantity;
        
        // Create transaction item
        const itemResult = await tx.insert(transactionItemsTable)
          .values({
            transaction_id: transaction.id,
            product_id: item.product_id,
            quantity: item.quantity,
            price_at_time: item.price_at_time.toString(),
            subtotal: subtotal.toString()
          })
          .returning()
          .execute();

        transactionItems.push(itemResult[0]);

        // Update product stock
        await tx.update(productsTable)
          .set({
            stock_quantity: sql`${productsTable.stock_quantity} - ${item.quantity}`,
            updated_at: new Date()
          })
          .where(eq(productsTable.id, item.product_id))
          .execute();
      }

      // 5. Clear user's cart
      await tx.delete(cartItemsTable)
        .where(eq(cartItemsTable.user_id, input.user_id))
        .execute();

      return { transaction, transactionItems };
    });

    // 6. Fetch complete transaction with items and product details
    const transactionWithItems = await db.select({
      transaction: transactionsTable,
      item: transactionItemsTable,
      product: productsTable
    })
      .from(transactionsTable)
      .innerJoin(transactionItemsTable, eq(transactionItemsTable.transaction_id, transactionsTable.id))
      .innerJoin(productsTable, eq(transactionItemsTable.product_id, productsTable.id))
      .where(eq(transactionsTable.id, result.transaction.id))
      .execute();

    // 7. Transform the joined results into the expected format
    const items = transactionWithItems.map(row => ({
      id: row.item.id,
      product_id: row.item.product_id,
      quantity: row.item.quantity,
      price_at_time: parseFloat(row.item.price_at_time),
      subtotal: parseFloat(row.item.subtotal),
      product: {
        id: row.product.id,
        name: row.product.name,
        description: row.product.description,
        price: parseFloat(row.product.price),
        stock_quantity: row.product.stock_quantity,
        category: row.product.category,
        brand: row.product.brand,
        created_at: row.product.created_at,
        updated_at: row.product.updated_at
      }
    }));

    const transaction = result.transaction;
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
    console.error('Transaction processing failed:', error);
    throw error;
  }
}