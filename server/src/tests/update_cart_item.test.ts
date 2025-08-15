import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, productsTable, cartItemsTable } from '../db/schema';
import { type UpdateCartItemInput } from '../schema';
import { updateCartItem } from '../handlers/update_cart_item';
import { eq } from 'drizzle-orm';

describe('updateCartItem', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Helper function to create test data
  const setupTestData = async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        role: 'admin'
      })
      .returning()
      .execute();

    // Create test product with sufficient stock
    const productResult = await db.insert(productsTable)
      .values({
        name: 'Test Product',
        description: 'A product for testing',
        price: '19.99',
        stock_quantity: 100,
        category: 'electronics',
        brand: 'TestBrand'
      })
      .returning()
      .execute();

    // Create cart item
    const cartItemResult = await db.insert(cartItemsTable)
      .values({
        user_id: userResult[0].id,
        product_id: productResult[0].id,
        quantity: 2,
        price_at_time: '19.99'
      })
      .returning()
      .execute();

    return {
      user: userResult[0],
      product: productResult[0],
      cartItem: cartItemResult[0]
    };
  };

  it('should update cart item quantity successfully', async () => {
    const { cartItem } = await setupTestData();

    const input: UpdateCartItemInput = {
      id: cartItem.id,
      quantity: 5
    };

    const result = await updateCartItem(input);

    // Verify the result
    expect(result.id).toEqual(cartItem.id);
    expect(result.quantity).toEqual(5);
    expect(result.user_id).toEqual(cartItem.user_id);
    expect(result.product_id).toEqual(cartItem.product_id);
    expect(result.price_at_time).toEqual(19.99);
    expect(typeof result.price_at_time).toBe('number');
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save updated quantity to database', async () => {
    const { cartItem } = await setupTestData();

    const input: UpdateCartItemInput = {
      id: cartItem.id,
      quantity: 3
    };

    await updateCartItem(input);

    // Verify database was updated
    const updatedItems = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.id, cartItem.id))
      .execute();

    expect(updatedItems).toHaveLength(1);
    expect(updatedItems[0].quantity).toEqual(3);
    expect(updatedItems[0].user_id).toEqual(cartItem.user_id);
    expect(updatedItems[0].product_id).toEqual(cartItem.product_id);
    expect(parseFloat(updatedItems[0].price_at_time)).toEqual(19.99);
  });

  it('should throw error when cart item not found', async () => {
    const input: UpdateCartItemInput = {
      id: 999,
      quantity: 2
    };

    expect(updateCartItem(input)).rejects.toThrow(/cart item not found/i);
  });

  it('should validate cart item and product relationship', async () => {
    const { cartItem } = await setupTestData();

    // Test with a valid cart item - should succeed
    const input: UpdateCartItemInput = {
      id: cartItem.id,
      quantity: 1
    };

    const result = await updateCartItem(input);
    expect(result.quantity).toEqual(1);
    expect(result.product_id).toEqual(cartItem.product_id);
  });

  it('should throw error when insufficient stock', async () => {
    const { cartItem } = await setupTestData();

    const input: UpdateCartItemInput = {
      id: cartItem.id,
      quantity: 150 // More than the 100 in stock
    };

    expect(updateCartItem(input)).rejects.toThrow(/insufficient stock/i);
  });

  it('should allow updating to quantity equal to stock', async () => {
    const { cartItem } = await setupTestData();

    const input: UpdateCartItemInput = {
      id: cartItem.id,
      quantity: 100 // Exactly the stock quantity
    };

    const result = await updateCartItem(input);

    expect(result.quantity).toEqual(100);
    expect(result.id).toEqual(cartItem.id);
  });

  it('should preserve original cart item data when updating quantity', async () => {
    const { cartItem } = await setupTestData();
    const originalCreatedAt = cartItem.created_at;

    const input: UpdateCartItemInput = {
      id: cartItem.id,
      quantity: 7
    };

    const result = await updateCartItem(input);

    // Verify only quantity changed
    expect(result.quantity).toEqual(7);
    expect(result.user_id).toEqual(cartItem.user_id);
    expect(result.product_id).toEqual(cartItem.product_id);
    expect(result.price_at_time).toEqual(parseFloat(cartItem.price_at_time));
    expect(result.created_at).toEqual(originalCreatedAt);
  });

  it('should handle numeric conversion correctly', async () => {
    const { cartItem } = await setupTestData();

    const input: UpdateCartItemInput = {
      id: cartItem.id,
      quantity: 1
    };

    const result = await updateCartItem(input);

    // Verify price is converted to number
    expect(typeof result.price_at_time).toBe('number');
    expect(result.price_at_time).toEqual(19.99);
  });
});