import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { 
  productsTable, 
  usersTable, 
  cartItemsTable, 
  transactionsTable, 
  transactionItemsTable 
} from '../db/schema';
import { deleteProduct } from '../handlers/delete_product';
import { eq } from 'drizzle-orm';

describe('deleteProduct', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should delete an existing product successfully', async () => {
    // Create a test product
    const productResult = await db.insert(productsTable)
      .values({
        name: 'Test Product',
        description: 'A test product',
        price: '19.99',
        stock_quantity: 10,
        category: 'Electronics',
        brand: 'TestBrand'
      })
      .returning()
      .execute();

    const productId = productResult[0].id;

    // Delete the product
    const result = await deleteProduct(productId);
    
    expect(result).toBe(true);

    // Verify product was deleted from database
    const deletedProduct = await db.select()
      .from(productsTable)
      .where(eq(productsTable.id, productId))
      .execute();

    expect(deletedProduct).toHaveLength(0);
  });

  it('should throw error when trying to delete non-existent product', async () => {
    const nonExistentId = 99999;

    await expect(deleteProduct(nonExistentId)).rejects.toThrow(/Product with id \d+ not found/);
  });

  it('should throw error when product exists in cart items', async () => {
    // Create a test user
    const userResult = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        role: 'admin'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create a test product
    const productResult = await db.insert(productsTable)
      .values({
        name: 'Test Product',
        description: 'A test product',
        price: '19.99',
        stock_quantity: 10,
        category: 'Electronics',
        brand: 'TestBrand'
      })
      .returning()
      .execute();

    const productId = productResult[0].id;

    // Add product to cart
    await db.insert(cartItemsTable)
      .values({
        user_id: userId,
        product_id: productId,
        quantity: 2,
        price_at_time: '19.99'
      })
      .execute();

    // Try to delete product - should fail
    await expect(deleteProduct(productId)).rejects.toThrow(/Cannot delete product that exists in cart items/);

    // Verify product still exists
    const productCheck = await db.select()
      .from(productsTable)
      .where(eq(productsTable.id, productId))
      .execute();

    expect(productCheck).toHaveLength(1);
  });

  it('should throw error when product exists in transaction history', async () => {
    // Create test users
    const customerResult = await db.insert(usersTable)
      .values({
        username: 'customer',
        email: 'customer@example.com',
        password_hash: 'hashedpassword',
        role: 'admin'
      })
      .returning()
      .execute();

    const cashierResult = await db.insert(usersTable)
      .values({
        username: 'cashier',
        email: 'cashier@example.com',
        password_hash: 'hashedpassword',
        role: 'cashier'
      })
      .returning()
      .execute();

    const customerId = customerResult[0].id;
    const cashierId = cashierResult[0].id;

    // Create a test product
    const productResult = await db.insert(productsTable)
      .values({
        name: 'Test Product',
        description: 'A test product',
        price: '19.99',
        stock_quantity: 10,
        category: 'Electronics',
        brand: 'TestBrand'
      })
      .returning()
      .execute();

    const productId = productResult[0].id;

    // Create a transaction
    const transactionResult = await db.insert(transactionsTable)
      .values({
        user_id: customerId,
        cashier_id: cashierId,
        total_amount: '19.99',
        payment_method: 'cash',
        status: 'completed'
      })
      .returning()
      .execute();

    const transactionId = transactionResult[0].id;

    // Add product to transaction items
    await db.insert(transactionItemsTable)
      .values({
        transaction_id: transactionId,
        product_id: productId,
        quantity: 1,
        price_at_time: '19.99',
        subtotal: '19.99'
      })
      .execute();

    // Try to delete product - should fail
    await expect(deleteProduct(productId)).rejects.toThrow(/Cannot delete product that exists in transaction history/);

    // Verify product still exists
    const productCheck = await db.select()
      .from(productsTable)
      .where(eq(productsTable.id, productId))
      .execute();

    expect(productCheck).toHaveLength(1);
  });

  it('should successfully delete product when no references exist', async () => {
    // Create test users and products
    const userResult = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        role: 'admin'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create two products
    const product1Result = await db.insert(productsTable)
      .values({
        name: 'Product 1',
        description: 'First product',
        price: '10.00',
        stock_quantity: 5,
        category: 'Category A',
        brand: 'Brand A'
      })
      .returning()
      .execute();

    const product2Result = await db.insert(productsTable)
      .values({
        name: 'Product 2',
        description: 'Second product',
        price: '20.00',
        stock_quantity: 8,
        category: 'Category B',
        brand: 'Brand B'
      })
      .returning()
      .execute();

    const product1Id = product1Result[0].id;
    const product2Id = product2Result[0].id;

    // Add product2 to cart (product1 will have no references)
    await db.insert(cartItemsTable)
      .values({
        user_id: userId,
        product_id: product2Id,
        quantity: 1,
        price_at_time: '20.00'
      })
      .execute();

    // Delete product1 (no references) - should succeed
    const result = await deleteProduct(product1Id);
    expect(result).toBe(true);

    // Verify product1 was deleted
    const deletedProduct = await db.select()
      .from(productsTable)
      .where(eq(productsTable.id, product1Id))
      .execute();

    expect(deletedProduct).toHaveLength(0);

    // Verify product2 still exists
    const remainingProduct = await db.select()
      .from(productsTable)
      .where(eq(productsTable.id, product2Id))
      .execute();

    expect(remainingProduct).toHaveLength(1);
  });
});