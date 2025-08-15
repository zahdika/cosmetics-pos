import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { productsTable } from '../db/schema';
import { type CreateProductInput } from '../schema';
import { createProduct } from '../handlers/create_product';
import { eq } from 'drizzle-orm';

// Test input with all fields
const fullTestInput: CreateProductInput = {
  name: 'Luxury Face Cream',
  description: 'Premium anti-aging face cream with vitamin C',
  price: 29.99,
  stock_quantity: 50,
  category: 'skincare',
  brand: 'BeautyLux'
};

// Test input with minimal required fields
const minimalTestInput: CreateProductInput = {
  name: 'Basic Lip Balm',
  description: null,
  price: 4.99,
  stock_quantity: 100,
  category: null,
  brand: null
};

// Test input with edge case values
const edgeCaseTestInput: CreateProductInput = {
  name: 'A',
  description: '',
  price: 0.01,
  stock_quantity: 0,
  category: '',
  brand: ''
};

describe('createProduct', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a product with all fields', async () => {
    const result = await createProduct(fullTestInput);

    // Basic field validation
    expect(result.name).toEqual('Luxury Face Cream');
    expect(result.description).toEqual('Premium anti-aging face cream with vitamin C');
    expect(result.price).toEqual(29.99);
    expect(typeof result.price).toEqual('number');
    expect(result.stock_quantity).toEqual(50);
    expect(result.category).toEqual('skincare');
    expect(result.brand).toEqual('BeautyLux');
    expect(result.id).toBeDefined();
    expect(typeof result.id).toEqual('number');
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should create a product with minimal fields', async () => {
    const result = await createProduct(minimalTestInput);

    // Verify required fields
    expect(result.name).toEqual('Basic Lip Balm');
    expect(result.description).toBeNull();
    expect(result.price).toEqual(4.99);
    expect(typeof result.price).toEqual('number');
    expect(result.stock_quantity).toEqual(100);
    expect(result.category).toBeNull();
    expect(result.brand).toBeNull();
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should handle edge case values correctly', async () => {
    const result = await createProduct(edgeCaseTestInput);

    expect(result.name).toEqual('A');
    expect(result.description).toEqual('');
    expect(result.price).toEqual(0.01);
    expect(typeof result.price).toEqual('number');
    expect(result.stock_quantity).toEqual(0);
    expect(result.category).toEqual('');
    expect(result.brand).toEqual('');
  });

  it('should save product to database correctly', async () => {
    const result = await createProduct(fullTestInput);

    // Query using proper drizzle syntax
    const products = await db.select()
      .from(productsTable)
      .where(eq(productsTable.id, result.id))
      .execute();

    expect(products).toHaveLength(1);
    expect(products[0].name).toEqual('Luxury Face Cream');
    expect(products[0].description).toEqual('Premium anti-aging face cream with vitamin C');
    expect(parseFloat(products[0].price)).toEqual(29.99); // Numeric conversion for database value
    expect(products[0].stock_quantity).toEqual(50);
    expect(products[0].category).toEqual('skincare');
    expect(products[0].brand).toEqual('BeautyLux');
    expect(products[0].created_at).toBeInstanceOf(Date);
    expect(products[0].updated_at).toBeInstanceOf(Date);
  });

  it('should save minimal product to database correctly', async () => {
    const result = await createProduct(minimalTestInput);

    const products = await db.select()
      .from(productsTable)
      .where(eq(productsTable.id, result.id))
      .execute();

    expect(products).toHaveLength(1);
    expect(products[0].name).toEqual('Basic Lip Balm');
    expect(products[0].description).toBeNull();
    expect(parseFloat(products[0].price)).toEqual(4.99);
    expect(products[0].stock_quantity).toEqual(100);
    expect(products[0].category).toBeNull();
    expect(products[0].brand).toBeNull();
  });

  it('should handle high precision price values', async () => {
    const precisionInput: CreateProductInput = {
      name: 'Precision Product',
      description: 'Test product for price precision',
      price: 123.456, // This will be rounded to 2 decimal places
      stock_quantity: 25,
      category: 'test',
      brand: 'TestBrand'
    };

    const result = await createProduct(precisionInput);

    // Should handle precision correctly
    expect(result.price).toBeCloseTo(123.46, 2);
    expect(typeof result.price).toEqual('number');

    // Verify in database
    const dbProducts = await db.select()
      .from(productsTable)
      .where(eq(productsTable.id, result.id))
      .execute();

    expect(parseFloat(dbProducts[0].price)).toBeCloseTo(123.46, 2);
  });

  it('should create multiple products independently', async () => {
    const product1 = await createProduct({
      name: 'Product 1',
      description: 'First product',
      price: 10.00,
      stock_quantity: 20,
      category: 'category1',
      brand: 'brand1'
    });

    const product2 = await createProduct({
      name: 'Product 2',
      description: 'Second product',
      price: 15.50,
      stock_quantity: 30,
      category: 'category2',
      brand: 'brand2'
    });

    // Products should have different IDs
    expect(product1.id).not.toEqual(product2.id);
    expect(product1.name).toEqual('Product 1');
    expect(product2.name).toEqual('Product 2');

    // Verify both exist in database
    const allProducts = await db.select().from(productsTable).execute();
    expect(allProducts).toHaveLength(2);

    const names = allProducts.map(p => p.name).sort();
    expect(names).toEqual(['Product 1', 'Product 2']);
  });
});