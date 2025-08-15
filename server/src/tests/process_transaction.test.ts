import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, productsTable, cartItemsTable, transactionsTable, transactionItemsTable } from '../db/schema';
import { type ProcessTransactionInput } from '../schema';
import { processTransaction } from '../handlers/process_transaction';
import { eq } from 'drizzle-orm';

describe('processTransaction', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let userId: number;
  let cashierId: number;
  let product1Id: number;
  let product2Id: number;

  beforeEach(async () => {
    // Create test users
    const userResults = await db.insert(usersTable)
      .values([
        {
          username: 'customer',
          email: 'customer@test.com',
          password_hash: 'hashed_password',
          role: 'admin'
        },
        {
          username: 'cashier',
          email: 'cashier@test.com',
          password_hash: 'hashed_password',
          role: 'cashier'
        }
      ])
      .returning()
      .execute();

    userId = userResults[0].id;
    cashierId = userResults[1].id;

    // Create test products
    const productResults = await db.insert(productsTable)
      .values([
        {
          name: 'Test Product 1',
          description: 'First test product',
          price: '19.99',
          stock_quantity: 100,
          category: 'Electronics',
          brand: 'TestBrand'
        },
        {
          name: 'Test Product 2',
          description: 'Second test product',
          price: '29.99',
          stock_quantity: 50,
          category: 'Books',
          brand: 'TestBrand2'
        }
      ])
      .returning()
      .execute();

    product1Id = productResults[0].id;
    product2Id = productResults[1].id;

    // Add items to user's cart
    await db.insert(cartItemsTable)
      .values([
        {
          user_id: userId,
          product_id: product1Id,
          quantity: 2,
          price_at_time: '19.99'
        },
        {
          user_id: userId,
          product_id: product2Id,
          quantity: 1,
          price_at_time: '29.99'
        }
      ])
      .execute();
  });

  it('should process a complete transaction successfully', async () => {
    const testInput: ProcessTransactionInput = {
      user_id: userId,
      cashier_id: cashierId,
      payment_method: 'card',
      cart_items: [
        {
          product_id: product1Id,
          quantity: 2,
          price_at_time: 19.99
        },
        {
          product_id: product2Id,
          quantity: 1,
          price_at_time: 29.99
        }
      ]
    };

    const result = await processTransaction(testInput);

    // Verify transaction details
    expect(result.user_id).toBe(userId);
    expect(result.cashier_id).toBe(cashierId);
    expect(result.payment_method).toBe('card');
    expect(result.status).toBe('completed');
    expect(result.total_amount).toBe(69.97); // (19.99 * 2) + 29.99
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.completed_at).toBeInstanceOf(Date);
    expect(result.id).toBeGreaterThan(0);

    // Verify transaction items
    expect(result.items).toHaveLength(2);
    
    const item1 = result.items.find(item => item.product_id === product1Id);
    expect(item1).toBeDefined();
    expect(item1!.quantity).toBe(2);
    expect(item1!.price_at_time).toBe(19.99);
    expect(item1!.subtotal).toBe(39.98);
    expect(item1!.product.name).toBe('Test Product 1');

    const item2 = result.items.find(item => item.product_id === product2Id);
    expect(item2).toBeDefined();
    expect(item2!.quantity).toBe(1);
    expect(item2!.price_at_time).toBe(29.99);
    expect(item2!.subtotal).toBe(29.99);
    expect(item2!.product.name).toBe('Test Product 2');
  });

  it('should update product stock quantities', async () => {
    const testInput: ProcessTransactionInput = {
      user_id: userId,
      cashier_id: cashierId,
      payment_method: 'cash',
      cart_items: [
        {
          product_id: product1Id,
          quantity: 3,
          price_at_time: 19.99
        }
      ]
    };

    await processTransaction(testInput);

    // Check updated stock quantity
    const products = await db.select()
      .from(productsTable)
      .where(eq(productsTable.id, product1Id))
      .execute();

    expect(products[0].stock_quantity).toBe(97); // 100 - 3
    expect(products[0].updated_at).toBeInstanceOf(Date);
  });

  it('should clear user cart after successful transaction', async () => {
    const testInput: ProcessTransactionInput = {
      user_id: userId,
      cashier_id: cashierId,
      payment_method: 'card',
      cart_items: [
        {
          product_id: product1Id,
          quantity: 1,
          price_at_time: 19.99
        }
      ]
    };

    // Verify cart has items initially
    const initialCart = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.user_id, userId))
      .execute();
    expect(initialCart).toHaveLength(2);

    await processTransaction(testInput);

    // Verify cart is cleared
    const finalCart = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.user_id, userId))
      .execute();
    expect(finalCart).toHaveLength(0);
  });

  it('should create transaction and transaction items in database', async () => {
    const testInput: ProcessTransactionInput = {
      user_id: userId,
      cashier_id: cashierId,
      payment_method: 'cash',
      cart_items: [
        {
          product_id: product1Id,
          quantity: 2,
          price_at_time: 19.99
        }
      ]
    };

    const result = await processTransaction(testInput);

    // Verify transaction was created in database
    const transactions = await db.select()
      .from(transactionsTable)
      .where(eq(transactionsTable.id, result.id))
      .execute();

    expect(transactions).toHaveLength(1);
    expect(parseFloat(transactions[0].total_amount)).toBe(39.98);
    expect(transactions[0].status).toBe('completed');

    // Verify transaction items were created
    const items = await db.select()
      .from(transactionItemsTable)
      .where(eq(transactionItemsTable.transaction_id, result.id))
      .execute();

    expect(items).toHaveLength(1);
    expect(items[0].product_id).toBe(product1Id);
    expect(items[0].quantity).toBe(2);
    expect(parseFloat(items[0].price_at_time)).toBe(19.99);
    expect(parseFloat(items[0].subtotal)).toBe(39.98);
  });

  it('should throw error for non-existent product', async () => {
    const testInput: ProcessTransactionInput = {
      user_id: userId,
      cashier_id: cashierId,
      payment_method: 'card',
      cart_items: [
        {
          product_id: 99999,
          quantity: 1,
          price_at_time: 19.99
        }
      ]
    };

    await expect(processTransaction(testInput))
      .rejects.toThrow(/Product with ID 99999 not found/i);
  });

  it('should throw error for insufficient stock', async () => {
    const testInput: ProcessTransactionInput = {
      user_id: userId,
      cashier_id: cashierId,
      payment_method: 'card',
      cart_items: [
        {
          product_id: product1Id,
          quantity: 150, // More than available stock (100)
          price_at_time: 19.99
        }
      ]
    };

    await expect(processTransaction(testInput))
      .rejects.toThrow(/Insufficient stock for product.*Available: 100.*Requested: 150/i);
  });

  it('should handle multiple products with mixed availability', async () => {
    // Create a product with limited stock
    const limitedProduct = await db.insert(productsTable)
      .values({
        name: 'Limited Stock Product',
        description: 'Only 2 in stock',
        price: '5.99',
        stock_quantity: 2,
        category: 'Limited',
        brand: 'TestBrand'
      })
      .returning()
      .execute();

    const testInput: ProcessTransactionInput = {
      user_id: userId,
      cashier_id: cashierId,
      payment_method: 'card',
      cart_items: [
        {
          product_id: product1Id,
          quantity: 1,
          price_at_time: 19.99
        },
        {
          product_id: limitedProduct[0].id,
          quantity: 3, // More than available (2)
          price_at_time: 5.99
        }
      ]
    };

    await expect(processTransaction(testInput))
      .rejects.toThrow(/Insufficient stock for product.*Limited Stock Product.*Available: 2.*Requested: 3/i);

    // Verify no changes were made to stock (transaction rollback)
    const products = await db.select()
      .from(productsTable)
      .where(eq(productsTable.id, product1Id))
      .execute();
    expect(products[0].stock_quantity).toBe(100); // Should remain unchanged
  });

  it('should process transaction with exact stock amount', async () => {
    // Update product to have exact stock needed
    await db.update(productsTable)
      .set({ stock_quantity: 5 })
      .where(eq(productsTable.id, product1Id))
      .execute();

    const testInput: ProcessTransactionInput = {
      user_id: userId,
      cashier_id: cashierId,
      payment_method: 'cash',
      cart_items: [
        {
          product_id: product1Id,
          quantity: 5, // Exactly the available stock
          price_at_time: 19.99
        }
      ]
    };

    const result = await processTransaction(testInput);

    expect(result.status).toBe('completed');
    expect(result.items[0].quantity).toBe(5);

    // Verify stock is now 0
    const products = await db.select()
      .from(productsTable)
      .where(eq(productsTable.id, product1Id))
      .execute();
    expect(products[0].stock_quantity).toBe(0);
  });
});