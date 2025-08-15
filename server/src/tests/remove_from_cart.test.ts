import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, productsTable, cartItemsTable } from '../db/schema';
import { removeFromCart } from '../handlers/remove_from_cart';
import { eq } from 'drizzle-orm';

describe('removeFromCart', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should remove an existing cart item', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        role: 'cashier'
      })
      .returning()
      .execute();
    const user = userResult[0];

    // Create test product
    const productResult = await db.insert(productsTable)
      .values({
        name: 'Test Product',
        description: 'A test product',
        price: '19.99',
        stock_quantity: 10,
        category: 'electronics',
        brand: 'TestBrand'
      })
      .returning()
      .execute();
    const product = productResult[0];

    // Create cart item
    const cartItemResult = await db.insert(cartItemsTable)
      .values({
        user_id: user.id,
        product_id: product.id,
        quantity: 2,
        price_at_time: '19.99'
      })
      .returning()
      .execute();
    const cartItem = cartItemResult[0];

    // Remove the cart item
    const result = await removeFromCart(cartItem.id);

    expect(result).toBe(true);

    // Verify the item was actually deleted from the database
    const remainingItems = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.id, cartItem.id))
      .execute();

    expect(remainingItems).toHaveLength(0);
  });

  it('should return false when trying to remove non-existent cart item', async () => {
    // Try to remove an item with an ID that doesn't exist
    const result = await removeFromCart(999);

    expect(result).toBe(false);
  });

  it('should not affect other cart items when removing one', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        role: 'cashier'
      })
      .returning()
      .execute();
    const user = userResult[0];

    // Create test products
    const product1Result = await db.insert(productsTable)
      .values({
        name: 'Product 1',
        description: 'First product',
        price: '19.99',
        stock_quantity: 10,
        category: 'electronics',
        brand: 'TestBrand'
      })
      .returning()
      .execute();
    const product1 = product1Result[0];

    const product2Result = await db.insert(productsTable)
      .values({
        name: 'Product 2',
        description: 'Second product',
        price: '29.99',
        stock_quantity: 5,
        category: 'clothing',
        brand: 'AnotherBrand'
      })
      .returning()
      .execute();
    const product2 = product2Result[0];

    // Create two cart items
    const cartItem1Result = await db.insert(cartItemsTable)
      .values({
        user_id: user.id,
        product_id: product1.id,
        quantity: 2,
        price_at_time: '19.99'
      })
      .returning()
      .execute();
    const cartItem1 = cartItem1Result[0];

    const cartItem2Result = await db.insert(cartItemsTable)
      .values({
        user_id: user.id,
        product_id: product2.id,
        quantity: 1,
        price_at_time: '29.99'
      })
      .returning()
      .execute();
    const cartItem2 = cartItem2Result[0];

    // Remove only the first cart item
    const result = await removeFromCart(cartItem1.id);

    expect(result).toBe(true);

    // Verify the first item was deleted
    const deletedItems = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.id, cartItem1.id))
      .execute();

    expect(deletedItems).toHaveLength(0);

    // Verify the second item still exists
    const remainingItems = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.id, cartItem2.id))
      .execute();

    expect(remainingItems).toHaveLength(1);
    expect(remainingItems[0].id).toBe(cartItem2.id);
    expect(remainingItems[0].product_id).toBe(product2.id);
  });

  it('should handle removal from different users carts independently', async () => {
    // Create two test users
    const user1Result = await db.insert(usersTable)
      .values({
        username: 'user1',
        email: 'user1@example.com',
        password_hash: 'hashedpassword1',
        role: 'cashier'
      })
      .returning()
      .execute();
    const user1 = user1Result[0];

    const user2Result = await db.insert(usersTable)
      .values({
        username: 'user2',
        email: 'user2@example.com',
        password_hash: 'hashedpassword2',
        role: 'admin'
      })
      .returning()
      .execute();
    const user2 = user2Result[0];

    // Create test product
    const productResult = await db.insert(productsTable)
      .values({
        name: 'Shared Product',
        description: 'Product both users have',
        price: '15.99',
        stock_quantity: 20,
        category: 'books',
        brand: 'Publisher'
      })
      .returning()
      .execute();
    const product = productResult[0];

    // Create cart items for both users
    const user1CartResult = await db.insert(cartItemsTable)
      .values({
        user_id: user1.id,
        product_id: product.id,
        quantity: 3,
        price_at_time: '15.99'
      })
      .returning()
      .execute();
    const user1CartItem = user1CartResult[0];

    const user2CartResult = await db.insert(cartItemsTable)
      .values({
        user_id: user2.id,
        product_id: product.id,
        quantity: 1,
        price_at_time: '15.99'
      })
      .returning()
      .execute();
    const user2CartItem = user2CartResult[0];

    // Remove user1's cart item
    const result = await removeFromCart(user1CartItem.id);

    expect(result).toBe(true);

    // Verify user1's item was deleted
    const user1Items = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.id, user1CartItem.id))
      .execute();

    expect(user1Items).toHaveLength(0);

    // Verify user2's item still exists
    const user2Items = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.id, user2CartItem.id))
      .execute();

    expect(user2Items).toHaveLength(1);
    expect(user2Items[0].user_id).toBe(user2.id);
  });
});