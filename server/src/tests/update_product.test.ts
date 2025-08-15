import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { productsTable } from '../db/schema';
import { type CreateProductInput, type UpdateProductInput } from '../schema';
import { updateProduct } from '../handlers/update_product';
import { eq } from 'drizzle-orm';

// Helper function to create a test product
const createTestProduct = async (productData: CreateProductInput) => {
  const result = await db.insert(productsTable)
    .values({
      name: productData.name,
      description: productData.description,
      price: productData.price.toString(),
      stock_quantity: productData.stock_quantity,
      category: productData.category,
      brand: productData.brand
    })
    .returning()
    .execute();

  return {
    ...result[0],
    price: parseFloat(result[0].price)
  };
};

// Test data
const testProductData: CreateProductInput = {
  name: 'Test Product',
  description: 'A product for testing',
  price: 19.99,
  stock_quantity: 100,
  category: 'Electronics',
  brand: 'TestBrand'
};

describe('updateProduct', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should update product name', async () => {
    const product = await createTestProduct(testProductData);
    
    const updateInput: UpdateProductInput = {
      id: product.id,
      name: 'Updated Product Name'
    };

    const result = await updateProduct(updateInput);

    expect(result.id).toEqual(product.id);
    expect(result.name).toEqual('Updated Product Name');
    expect(result.description).toEqual(testProductData.description);
    expect(result.price).toEqual(19.99);
    expect(typeof result.price).toBe('number');
    expect(result.stock_quantity).toEqual(100);
    expect(result.category).toEqual('Electronics');
    expect(result.brand).toEqual('TestBrand');
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.updated_at > product.updated_at).toBe(true);
  });

  it('should update multiple fields at once', async () => {
    const product = await createTestProduct(testProductData);
    
    const updateInput: UpdateProductInput = {
      id: product.id,
      name: 'Updated Name',
      price: 29.99,
      stock_quantity: 50,
      category: 'Home & Garden',
      brand: 'NewBrand'
    };

    const result = await updateProduct(updateInput);

    expect(result.id).toEqual(product.id);
    expect(result.name).toEqual('Updated Name');
    expect(result.price).toEqual(29.99);
    expect(typeof result.price).toBe('number');
    expect(result.stock_quantity).toEqual(50);
    expect(result.category).toEqual('Home & Garden');
    expect(result.brand).toEqual('NewBrand');
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should handle nullable fields correctly', async () => {
    const product = await createTestProduct(testProductData);
    
    const updateInput: UpdateProductInput = {
      id: product.id,
      description: null,
      category: null,
      brand: null
    };

    const result = await updateProduct(updateInput);

    expect(result.id).toEqual(product.id);
    expect(result.name).toEqual('Test Product'); // Unchanged
    expect(result.description).toBeNull();
    expect(result.category).toBeNull();
    expect(result.brand).toBeNull();
    expect(result.price).toEqual(19.99); // Unchanged
    expect(result.stock_quantity).toEqual(100); // Unchanged
  });

  it('should save updated product to database', async () => {
    const product = await createTestProduct(testProductData);
    
    const updateInput: UpdateProductInput = {
      id: product.id,
      name: 'Updated Database Product',
      price: 39.99
    };

    const result = await updateProduct(updateInput);

    // Query database to verify the update
    const updatedProducts = await db.select()
      .from(productsTable)
      .where(eq(productsTable.id, result.id))
      .execute();

    expect(updatedProducts).toHaveLength(1);
    const dbProduct = updatedProducts[0];
    expect(dbProduct.name).toEqual('Updated Database Product');
    expect(parseFloat(dbProduct.price)).toEqual(39.99);
    expect(dbProduct.description).toEqual(testProductData.description);
    expect(dbProduct.stock_quantity).toEqual(100);
    expect(dbProduct.updated_at).toBeInstanceOf(Date);
  });

  it('should handle stock quantity updates', async () => {
    const product = await createTestProduct(testProductData);
    
    const updateInput: UpdateProductInput = {
      id: product.id,
      stock_quantity: 0
    };

    const result = await updateProduct(updateInput);

    expect(result.stock_quantity).toEqual(0);
    
    // Verify in database
    const updatedProducts = await db.select()
      .from(productsTable)
      .where(eq(productsTable.id, result.id))
      .execute();

    expect(updatedProducts[0].stock_quantity).toEqual(0);
  });

  it('should throw error when product does not exist', async () => {
    const updateInput: UpdateProductInput = {
      id: 99999,
      name: 'Non-existent Product'
    };

    expect(updateProduct(updateInput)).rejects.toThrow(/Product with id 99999 not found/i);
  });

  it('should update only provided fields', async () => {
    const product = await createTestProduct(testProductData);
    const originalUpdatedAt = product.updated_at;
    
    // Small delay to ensure updated_at changes
    await new Promise(resolve => setTimeout(resolve, 10));
    
    const updateInput: UpdateProductInput = {
      id: product.id,
      price: 25.50
    };

    const result = await updateProduct(updateInput);

    // Only price should change, other fields should remain the same
    expect(result.id).toEqual(product.id);
    expect(result.name).toEqual('Test Product');
    expect(result.description).toEqual('A product for testing');
    expect(result.price).toEqual(25.50);
    expect(typeof result.price).toBe('number');
    expect(result.stock_quantity).toEqual(100);
    expect(result.category).toEqual('Electronics');
    expect(result.brand).toEqual('TestBrand');
    expect(result.updated_at > originalUpdatedAt).toBe(true);
  });

  it('should handle price precision correctly', async () => {
    const product = await createTestProduct(testProductData);
    
    const updateInput: UpdateProductInput = {
      id: product.id,
      price: 123.456789
    };

    const result = await updateProduct(updateInput);

    // Should handle decimal precision correctly
    expect(result.price).toBeCloseTo(123.46, 2);
    expect(typeof result.price).toBe('number');
  });
});