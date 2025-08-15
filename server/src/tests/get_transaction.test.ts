import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, productsTable, transactionsTable, transactionItemsTable } from '../db/schema';
import { getTransaction } from '../handlers/get_transaction';
import { type UserRole, type PaymentMethod, type TransactionStatus } from '../schema';

describe('getTransaction', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return null for non-existent transaction', async () => {
    const result = await getTransaction(999);
    expect(result).toBeNull();
  });

  it('should fetch transaction with items and product details', async () => {
    // Create prerequisite data
    const userResult = await db.insert(usersTable).values({
      username: 'customer',
      email: 'customer@test.com',
      password_hash: 'hashed_password',
      role: 'admin' as UserRole
    }).returning().execute();
    const userId = userResult[0].id;

    const cashierResult = await db.insert(usersTable).values({
      username: 'cashier',
      email: 'cashier@test.com',
      password_hash: 'hashed_password',
      role: 'cashier' as UserRole
    }).returning().execute();
    const cashierId = cashierResult[0].id;

    const product1Result = await db.insert(productsTable).values({
      name: 'Product 1',
      description: 'First product',
      price: '19.99',
      stock_quantity: 10,
      category: 'Electronics',
      brand: 'TestBrand'
    }).returning().execute();
    const product1Id = product1Result[0].id;

    const product2Result = await db.insert(productsTable).values({
      name: 'Product 2',
      description: 'Second product',
      price: '29.99',
      stock_quantity: 5,
      category: 'Accessories',
      brand: 'TestBrand'
    }).returning().execute();
    const product2Id = product2Result[0].id;

    // Create transaction
    const transactionResult = await db.insert(transactionsTable).values({
      user_id: userId,
      cashier_id: cashierId,
      total_amount: '59.97',
      payment_method: 'card' as PaymentMethod,
      status: 'completed' as TransactionStatus,
      completed_at: new Date()
    }).returning().execute();
    const transactionId = transactionResult[0].id;

    // Create transaction items
    await db.insert(transactionItemsTable).values([
      {
        transaction_id: transactionId,
        product_id: product1Id,
        quantity: 2,
        price_at_time: '19.99',
        subtotal: '39.98'
      },
      {
        transaction_id: transactionId,
        product_id: product2Id,
        quantity: 1,
        price_at_time: '29.99',
        subtotal: '29.99'
      }
    ]).execute();

    // Test the handler
    const result = await getTransaction(transactionId);

    expect(result).not.toBeNull();
    expect(result!.id).toBe(transactionId);
    expect(result!.user_id).toBe(userId);
    expect(result!.cashier_id).toBe(cashierId);
    expect(result!.total_amount).toBe(59.97);
    expect(typeof result!.total_amount).toBe('number');
    expect(result!.payment_method).toBe('card');
    expect(result!.status).toBe('completed');
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.completed_at).toBeInstanceOf(Date);
    expect(result!.items).toHaveLength(2);

    // Check first item
    const item1 = result!.items.find(item => item.product_id === product1Id);
    expect(item1).toBeDefined();
    expect(item1!.quantity).toBe(2);
    expect(item1!.price_at_time).toBe(19.99);
    expect(typeof item1!.price_at_time).toBe('number');
    expect(item1!.subtotal).toBe(39.98);
    expect(typeof item1!.subtotal).toBe('number');
    expect(item1!.product.name).toBe('Product 1');
    expect(item1!.product.price).toBe(19.99);
    expect(typeof item1!.product.price).toBe('number');

    // Check second item
    const item2 = result!.items.find(item => item.product_id === product2Id);
    expect(item2).toBeDefined();
    expect(item2!.quantity).toBe(1);
    expect(item2!.price_at_time).toBe(29.99);
    expect(item2!.subtotal).toBe(29.99);
    expect(item2!.product.name).toBe('Product 2');
    expect(item2!.product.price).toBe(29.99);
  });

  it('should return transaction with empty items array if no items exist', async () => {
    // Create prerequisite data
    const userResult = await db.insert(usersTable).values({
      username: 'customer',
      email: 'customer@test.com',
      password_hash: 'hashed_password',
      role: 'admin' as UserRole
    }).returning().execute();
    const userId = userResult[0].id;

    const cashierResult = await db.insert(usersTable).values({
      username: 'cashier',
      email: 'cashier@test.com',
      password_hash: 'hashed_password',
      role: 'cashier' as UserRole
    }).returning().execute();
    const cashierId = cashierResult[0].id;

    // Create transaction without items
    const transactionResult = await db.insert(transactionsTable).values({
      user_id: userId,
      cashier_id: cashierId,
      total_amount: '0.00',
      payment_method: 'cash' as PaymentMethod,
      status: 'pending' as TransactionStatus
    }).returning().execute();
    const transactionId = transactionResult[0].id;

    // Test the handler
    const result = await getTransaction(transactionId);

    expect(result).not.toBeNull();
    expect(result!.id).toBe(transactionId);
    expect(result!.items).toHaveLength(0);
    expect(result!.items).toEqual([]);
  });

  it('should handle transactions with pending status and null completed_at', async () => {
    // Create prerequisite data
    const userResult = await db.insert(usersTable).values({
      username: 'customer',
      email: 'customer@test.com',
      password_hash: 'hashed_password',
      role: 'admin' as UserRole
    }).returning().execute();
    const userId = userResult[0].id;

    const cashierResult = await db.insert(usersTable).values({
      username: 'cashier',
      email: 'cashier@test.com',
      password_hash: 'hashed_password',
      role: 'cashier' as UserRole
    }).returning().execute();
    const cashierId = cashierResult[0].id;

    // Create pending transaction
    const transactionResult = await db.insert(transactionsTable).values({
      user_id: userId,
      cashier_id: cashierId,
      total_amount: '25.50',
      payment_method: 'cash' as PaymentMethod,
      status: 'pending' as TransactionStatus
      // completed_at is null by default
    }).returning().execute();
    const transactionId = transactionResult[0].id;

    // Test the handler
    const result = await getTransaction(transactionId);

    expect(result).not.toBeNull();
    expect(result!.status).toBe('pending');
    expect(result!.completed_at).toBeNull();
  });

  it('should handle products with nullable fields', async () => {
    // Create prerequisite data
    const userResult = await db.insert(usersTable).values({
      username: 'customer',
      email: 'customer@test.com',
      password_hash: 'hashed_password',
      role: 'admin' as UserRole
    }).returning().execute();
    const userId = userResult[0].id;

    const cashierResult = await db.insert(usersTable).values({
      username: 'cashier',
      email: 'cashier@test.com',
      password_hash: 'hashed_password',
      role: 'cashier' as UserRole
    }).returning().execute();
    const cashierId = cashierResult[0].id;

    const productResult = await db.insert(productsTable).values({
      name: 'Basic Product',
      description: null, // Nullable field
      price: '15.00',
      stock_quantity: 3,
      category: null, // Nullable field
      brand: null // Nullable field
    }).returning().execute();
    const productId = productResult[0].id;

    // Create transaction
    const transactionResult = await db.insert(transactionsTable).values({
      user_id: userId,
      cashier_id: cashierId,
      total_amount: '15.00',
      payment_method: 'card' as PaymentMethod,
      status: 'completed' as TransactionStatus
    }).returning().execute();
    const transactionId = transactionResult[0].id;

    // Create transaction item
    await db.insert(transactionItemsTable).values({
      transaction_id: transactionId,
      product_id: productId,
      quantity: 1,
      price_at_time: '15.00',
      subtotal: '15.00'
    }).execute();

    // Test the handler
    const result = await getTransaction(transactionId);

    expect(result).not.toBeNull();
    expect(result!.items).toHaveLength(1);
    const item = result!.items[0];
    expect(item.product.name).toBe('Basic Product');
    expect(item.product.description).toBeNull();
    expect(item.product.category).toBeNull();
    expect(item.product.brand).toBeNull();
    expect(item.product.price).toBe(15.00);
  });
});