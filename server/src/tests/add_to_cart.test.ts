import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, productsTable, cartItemsTable } from '../db/schema';
import { type AddToCartInput } from '../schema';
import { addToCart } from '../handlers/add_to_cart';
import { eq, and } from 'drizzle-orm';

describe('addToCart', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Helper function to create a test user
  const createTestUser = async () => {
    const result = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashed_password',
        role: 'cashier'
      })
      .returning()
      .execute();
    return result[0];
  };

  // Helper function to create a test product
  const createTestProduct = async (stockQuantity: number = 100, price: number = 19.99) => {
    const result = await db.insert(productsTable)
      .values({
        name: 'Test Product',
        description: 'A test product',
        price: price.toString(),
        stock_quantity: stockQuantity,
        category: 'Electronics',
        brand: 'TestBrand'
      })
      .returning()
      .execute();
    return result[0];
  };

  it('should add a new item to empty cart', async () => {
    const user = await createTestUser();
    const product = await createTestProduct(100, 25.99);

    const input: AddToCartInput = {
      user_id: user.id,
      product_id: product.id,
      quantity: 3
    };

    const result = await addToCart(input);

    expect(result.user_id).toEqual(user.id);
    expect(result.product_id).toEqual(product.id);
    expect(result.quantity).toEqual(3);
    expect(result.price_at_time).toEqual(25.99);
    expect(typeof result.price_at_time).toBe('number');
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save cart item to database', async () => {
    const user = await createTestUser();
    const product = await createTestProduct(50, 15.50);

    const input: AddToCartInput = {
      user_id: user.id,
      product_id: product.id,
      quantity: 2
    };

    const result = await addToCart(input);

    const cartItems = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.id, result.id))
      .execute();

    expect(cartItems).toHaveLength(1);
    expect(cartItems[0].user_id).toEqual(user.id);
    expect(cartItems[0].product_id).toEqual(product.id);
    expect(cartItems[0].quantity).toEqual(2);
    expect(parseFloat(cartItems[0].price_at_time)).toEqual(15.50);
    expect(cartItems[0].created_at).toBeInstanceOf(Date);
  });

  it('should update existing cart item by adding quantity', async () => {
    const user = await createTestUser();
    const product = await createTestProduct(100, 30.00);

    // Add item first time
    const firstInput: AddToCartInput = {
      user_id: user.id,
      product_id: product.id,
      quantity: 2
    };

    const firstResult = await addToCart(firstInput);

    // Add same item again
    const secondInput: AddToCartInput = {
      user_id: user.id,
      product_id: product.id,
      quantity: 3
    };

    const secondResult = await addToCart(secondInput);

    // Should be the same cart item with updated quantity
    expect(secondResult.id).toEqual(firstResult.id);
    expect(secondResult.quantity).toEqual(5); // 2 + 3
    expect(secondResult.price_at_time).toEqual(30.00);

    // Verify only one cart item exists in database
    const cartItems = await db.select()
      .from(cartItemsTable)
      .where(
        and(
          eq(cartItemsTable.user_id, user.id),
          eq(cartItemsTable.product_id, product.id)
        )
      )
      .execute();

    expect(cartItems).toHaveLength(1);
    expect(cartItems[0].quantity).toEqual(5);
  });

  it('should update price when adding to existing cart item', async () => {
    const user = await createTestUser();
    const product = await createTestProduct(100, 20.00);

    // Add item first time
    await addToCart({
      user_id: user.id,
      product_id: product.id,
      quantity: 1
    });

    // Update product price in database (simulating price change)
    await db.update(productsTable)
      .set({ price: '25.00' })
      .where(eq(productsTable.id, product.id))
      .execute();

    // Add same item again - should update to current price
    const result = await addToCart({
      user_id: user.id,
      product_id: product.id,
      quantity: 1
    });

    expect(result.quantity).toEqual(2);
    expect(result.price_at_time).toEqual(25.00); // Should reflect new price
  });

  it('should throw error for non-existent user', async () => {
    const product = await createTestProduct();

    const input: AddToCartInput = {
      user_id: 999999, // Non-existent user ID
      product_id: product.id,
      quantity: 1
    };

    await expect(addToCart(input)).rejects.toThrow(/User with id 999999 not found/i);
  });

  it('should throw error for non-existent product', async () => {
    const user = await createTestUser();

    const input: AddToCartInput = {
      user_id: user.id,
      product_id: 999999, // Non-existent product ID
      quantity: 1
    };

    await expect(addToCart(input)).rejects.toThrow(/Product with id 999999 not found/i);
  });

  it('should throw error when requested quantity exceeds stock', async () => {
    const user = await createTestUser();
    const product = await createTestProduct(5); // Limited stock

    const input: AddToCartInput = {
      user_id: user.id,
      product_id: product.id,
      quantity: 10 // More than available stock
    };

    await expect(addToCart(input)).rejects.toThrow(/Insufficient stock.*Available: 5.*Requested: 10/i);
  });

  it('should throw error when total quantity would exceed stock', async () => {
    const user = await createTestUser();
    const product = await createTestProduct(10);

    // Add 7 items first
    await addToCart({
      user_id: user.id,
      product_id: product.id,
      quantity: 7
    });

    // Try to add 5 more (would total 12, exceeding stock of 10)
    const input: AddToCartInput = {
      user_id: user.id,
      product_id: product.id,
      quantity: 5
    };

    await expect(addToCart(input)).rejects.toThrow(/Insufficient stock.*Available: 10.*Requested total: 12/i);
  });

  it('should handle different users adding same product', async () => {
    const user1 = await createTestUser();
    const user2 = await db.insert(usersTable)
      .values({
        username: 'testuser2',
        email: 'test2@example.com',
        password_hash: 'hashed_password',
        role: 'admin'
      })
      .returning()
      .execute()
      .then(result => result[0]);

    const product = await createTestProduct(100, 40.00);

    // Both users add the same product
    const input1: AddToCartInput = {
      user_id: user1.id,
      product_id: product.id,
      quantity: 3
    };

    const input2: AddToCartInput = {
      user_id: user2.id,
      product_id: product.id,
      quantity: 5
    };

    const result1 = await addToCart(input1);
    const result2 = await addToCart(input2);

    // Should create separate cart items
    expect(result1.id).not.toEqual(result2.id);
    expect(result1.user_id).toEqual(user1.id);
    expect(result2.user_id).toEqual(user2.id);
    expect(result1.quantity).toEqual(3);
    expect(result2.quantity).toEqual(5);

    // Verify both items exist in database
    const allCartItems = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.product_id, product.id))
      .execute();

    expect(allCartItems).toHaveLength(2);
  });

  it('should handle zero stock product', async () => {
    const user = await createTestUser();
    const product = await createTestProduct(0); // No stock

    const input: AddToCartInput = {
      user_id: user.id,
      product_id: product.id,
      quantity: 1
    };

    await expect(addToCart(input)).rejects.toThrow(/Insufficient stock.*Available: 0.*Requested: 1/i);
  });

  it('should correctly handle decimal prices', async () => {
    const user = await createTestUser();
    const product = await createTestProduct(10, 12.34);

    const input: AddToCartInput = {
      user_id: user.id,
      product_id: product.id,
      quantity: 2
    };

    const result = await addToCart(input);

    expect(result.price_at_time).toEqual(12.34);
    expect(typeof result.price_at_time).toBe('number');

    // Verify in database
    const cartItem = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.id, result.id))
      .execute();

    expect(parseFloat(cartItem[0].price_at_time)).toEqual(12.34);
  });
});