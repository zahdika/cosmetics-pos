import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, productsTable, cartItemsTable } from '../db/schema';
import { getCart } from '../handlers/get_cart';
import { eq } from 'drizzle-orm';

describe('getCart', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array for user with no cart items', async () => {
    // Create a user but no cart items
    const users = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        role: 'cashier'
      })
      .returning()
      .execute();

    const result = await getCart(users[0].id);

    expect(result).toEqual([]);
  });

  it('should return cart items with product details for a user', async () => {
    // Create prerequisite data
    const users = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        role: 'cashier'
      })
      .returning()
      .execute();

    const products = await db.insert(productsTable)
      .values({
        name: 'Test Product',
        description: 'A test product',
        price: '19.99',
        stock_quantity: 100,
        category: 'Electronics',
        brand: 'TestBrand'
      })
      .returning()
      .execute();

    // Create cart item
    await db.insert(cartItemsTable)
      .values({
        user_id: users[0].id,
        product_id: products[0].id,
        quantity: 2,
        price_at_time: '18.99'
      })
      .execute();

    const result = await getCart(users[0].id);

    expect(result).toHaveLength(1);
    expect(result[0].user_id).toEqual(users[0].id);
    expect(result[0].product_id).toEqual(products[0].id);
    expect(result[0].quantity).toEqual(2);
    expect(result[0].price_at_time).toEqual(18.99);
    expect(typeof result[0].price_at_time).toBe('number');
    expect(result[0].created_at).toBeInstanceOf(Date);

    // Verify product details are included
    expect(result[0].product).toBeDefined();
    expect(result[0].product.id).toEqual(products[0].id);
    expect(result[0].product.name).toEqual('Test Product');
    expect(result[0].product.description).toEqual('A test product');
    expect(result[0].product.price).toEqual(19.99);
    expect(typeof result[0].product.price).toBe('number');
    expect(result[0].product.stock_quantity).toEqual(100);
    expect(result[0].product.category).toEqual('Electronics');
    expect(result[0].product.brand).toEqual('TestBrand');
    expect(result[0].product.created_at).toBeInstanceOf(Date);
    expect(result[0].product.updated_at).toBeInstanceOf(Date);
  });

  it('should return multiple cart items for a user', async () => {
    // Create prerequisite data
    const users = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        role: 'cashier'
      })
      .returning()
      .execute();

    const products = await db.insert(productsTable)
      .values([
        {
          name: 'Product 1',
          description: 'First product',
          price: '10.00',
          stock_quantity: 50,
          category: 'Category A',
          brand: 'Brand A'
        },
        {
          name: 'Product 2',
          description: 'Second product',
          price: '25.50',
          stock_quantity: 30,
          category: 'Category B',
          brand: 'Brand B'
        }
      ])
      .returning()
      .execute();

    // Create multiple cart items
    await db.insert(cartItemsTable)
      .values([
        {
          user_id: users[0].id,
          product_id: products[0].id,
          quantity: 1,
          price_at_time: '9.99'
        },
        {
          user_id: users[0].id,
          product_id: products[1].id,
          quantity: 3,
          price_at_time: '24.99'
        }
      ])
      .execute();

    const result = await getCart(users[0].id);

    expect(result).toHaveLength(2);
    
    // Verify first cart item
    const item1 = result.find(item => item.product.name === 'Product 1');
    expect(item1).toBeDefined();
    expect(item1!.quantity).toEqual(1);
    expect(item1!.price_at_time).toEqual(9.99);
    expect(item1!.product.price).toEqual(10.00);

    // Verify second cart item
    const item2 = result.find(item => item.product.name === 'Product 2');
    expect(item2).toBeDefined();
    expect(item2!.quantity).toEqual(3);
    expect(item2!.price_at_time).toEqual(24.99);
    expect(item2!.product.price).toEqual(25.50);
  });

  it('should only return cart items for the specified user', async () => {
    // Create two users
    const users = await db.insert(usersTable)
      .values([
        {
          username: 'user1',
          email: 'user1@example.com',
          password_hash: 'hash1',
          role: 'cashier'
        },
        {
          username: 'user2',
          email: 'user2@example.com',
          password_hash: 'hash2',
          role: 'cashier'
        }
      ])
      .returning()
      .execute();

    // Create a product
    const products = await db.insert(productsTable)
      .values({
        name: 'Shared Product',
        description: 'A product in both carts',
        price: '15.00',
        stock_quantity: 100,
        category: 'Shared',
        brand: 'SharedBrand'
      })
      .returning()
      .execute();

    // Create cart items for both users
    await db.insert(cartItemsTable)
      .values([
        {
          user_id: users[0].id,
          product_id: products[0].id,
          quantity: 2,
          price_at_time: '14.99'
        },
        {
          user_id: users[1].id,
          product_id: products[0].id,
          quantity: 5,
          price_at_time: '14.50'
        }
      ])
      .execute();

    // Get cart for user 1
    const result1 = await getCart(users[0].id);
    expect(result1).toHaveLength(1);
    expect(result1[0].user_id).toEqual(users[0].id);
    expect(result1[0].quantity).toEqual(2);
    expect(result1[0].price_at_time).toEqual(14.99);

    // Get cart for user 2
    const result2 = await getCart(users[1].id);
    expect(result2).toHaveLength(1);
    expect(result2[0].user_id).toEqual(users[1].id);
    expect(result2[0].quantity).toEqual(5);
    expect(result2[0].price_at_time).toEqual(14.50);
  });

  it('should handle products with null optional fields', async () => {
    // Create user
    const users = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        role: 'cashier'
      })
      .returning()
      .execute();

    // Create product with minimal fields (nulls for optional fields)
    const products = await db.insert(productsTable)
      .values({
        name: 'Minimal Product',
        description: null,
        price: '12.99',
        stock_quantity: 25,
        category: null,
        brand: null
      })
      .returning()
      .execute();

    // Create cart item
    await db.insert(cartItemsTable)
      .values({
        user_id: users[0].id,
        product_id: products[0].id,
        quantity: 1,
        price_at_time: '12.99'
      })
      .execute();

    const result = await getCart(users[0].id);

    expect(result).toHaveLength(1);
    expect(result[0].product.name).toEqual('Minimal Product');
    expect(result[0].product.description).toBeNull();
    expect(result[0].product.category).toBeNull();
    expect(result[0].product.brand).toBeNull();
    expect(result[0].product.price).toEqual(12.99);
    expect(typeof result[0].product.price).toBe('number');
  });

  it('should return correct cart items when user has valid products', async () => {
    // This test verifies that the inner join properly filters cart items
    const users = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        role: 'cashier'
      })
      .returning()
      .execute();

    // Create a valid product and cart item
    const products = await db.insert(productsTable)
      .values({
        name: 'Valid Product',
        description: 'A valid product',
        price: '15.99',
        stock_quantity: 50,
        category: 'Electronics',
        brand: 'TestBrand'
      })
      .returning()
      .execute();

    await db.insert(cartItemsTable)
      .values({
        user_id: users[0].id,
        product_id: products[0].id,
        quantity: 2,
        price_at_time: '15.50'
      })
      .execute();

    const result = await getCart(users[0].id);

    expect(result).toHaveLength(1);
    expect(result[0].user_id).toEqual(users[0].id);
    expect(result[0].product_id).toEqual(products[0].id);
    expect(result[0].quantity).toEqual(2);
    expect(result[0].price_at_time).toEqual(15.50);
    expect(result[0].product.name).toEqual('Valid Product');
    expect(result[0].product.price).toEqual(15.99);
    
    // Verify proper numeric type conversions
    expect(typeof result[0].price_at_time).toBe('number');
    expect(typeof result[0].product.price).toBe('number');
  });
});