import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, productsTable, cartItemsTable } from '../db/schema';
import { clearCart } from '../handlers/clear_cart';
import { eq } from 'drizzle-orm';

describe('clearCart', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should clear all items from user cart', async () => {
    // Create test user
    const user = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hash123',
        role: 'cashier'
      })
      .returning()
      .execute();

    // Create test products
    const products = await db.insert(productsTable)
      .values([
        {
          name: 'Product 1',
          description: 'Test product 1',
          price: '19.99',
          stock_quantity: 100,
          category: 'electronics',
          brand: 'TestBrand'
        },
        {
          name: 'Product 2',
          description: 'Test product 2',
          price: '29.99',
          stock_quantity: 50,
          category: 'books',
          brand: 'TestBrand'
        }
      ])
      .returning()
      .execute();

    // Add items to cart
    await db.insert(cartItemsTable)
      .values([
        {
          user_id: user[0].id,
          product_id: products[0].id,
          quantity: 2,
          price_at_time: '19.99'
        },
        {
          user_id: user[0].id,
          product_id: products[1].id,
          quantity: 1,
          price_at_time: '29.99'
        }
      ])
      .execute();

    // Verify cart has items before clearing
    const cartBeforeClear = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.user_id, user[0].id))
      .execute();

    expect(cartBeforeClear).toHaveLength(2);

    // Clear the cart
    const result = await clearCart(user[0].id);

    // Verify operation was successful
    expect(result).toBe(true);

    // Verify cart is empty after clearing
    const cartAfterClear = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.user_id, user[0].id))
      .execute();

    expect(cartAfterClear).toHaveLength(0);
  });

  it('should return true when clearing empty cart', async () => {
    // Create test user
    const user = await db.insert(usersTable)
      .values({
        username: 'emptyuser',
        email: 'empty@example.com',
        password_hash: 'hash123',
        role: 'admin'
      })
      .returning()
      .execute();

    // Verify cart is empty before operation
    const cartBefore = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.user_id, user[0].id))
      .execute();

    expect(cartBefore).toHaveLength(0);

    // Clear the already empty cart
    const result = await clearCart(user[0].id);

    // Should still return true (successful operation)
    expect(result).toBe(true);

    // Verify cart is still empty
    const cartAfter = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.user_id, user[0].id))
      .execute();

    expect(cartAfter).toHaveLength(0);
  });

  it('should only clear items for specified user', async () => {
    // Create two test users
    const users = await db.insert(usersTable)
      .values([
        {
          username: 'user1',
          email: 'user1@example.com',
          password_hash: 'hash123',
          role: 'cashier'
        },
        {
          username: 'user2',
          email: 'user2@example.com',
          password_hash: 'hash456',
          role: 'admin'
        }
      ])
      .returning()
      .execute();

    // Create test product
    const product = await db.insert(productsTable)
      .values({
        name: 'Shared Product',
        description: 'Product for both users',
        price: '15.99',
        stock_quantity: 100,
        category: 'general',
        brand: 'TestBrand'
      })
      .returning()
      .execute();

    // Add items to both users' carts
    await db.insert(cartItemsTable)
      .values([
        {
          user_id: users[0].id,
          product_id: product[0].id,
          quantity: 3,
          price_at_time: '15.99'
        },
        {
          user_id: users[1].id,
          product_id: product[0].id,
          quantity: 2,
          price_at_time: '15.99'
        }
      ])
      .execute();

    // Clear only user1's cart
    const result = await clearCart(users[0].id);

    expect(result).toBe(true);

    // Verify user1's cart is empty
    const user1Cart = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.user_id, users[0].id))
      .execute();

    expect(user1Cart).toHaveLength(0);

    // Verify user2's cart is unchanged
    const user2Cart = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.user_id, users[1].id))
      .execute();

    expect(user2Cart).toHaveLength(1);
    expect(user2Cart[0].quantity).toBe(2);
  });

  it('should handle nonexistent user gracefully', async () => {
    const nonexistentUserId = 999999;

    // Attempt to clear cart for nonexistent user
    const result = await clearCart(nonexistentUserId);

    // Should return true (operation completed without errors)
    expect(result).toBe(true);

    // Verify no cart items exist for this user ID
    const cart = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.user_id, nonexistentUserId))
      .execute();

    expect(cart).toHaveLength(0);
  });
});