import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { productsTable, usersTable } from '../db/schema';
import { type GetProductsInput } from '../handlers/get_products';
import { getProducts } from '../handlers/get_products';

// Test data setup
const testProducts = [
  {
    name: 'Foundation Light',
    description: 'Light coverage foundation',
    price: '29.99',
    stock_quantity: 50,
    category: 'makeup',
    brand: 'BeautyBrand'
  },
  {
    name: 'Moisturizer Pro',
    description: 'Professional moisturizer',
    price: '45.50',
    stock_quantity: 0, // Out of stock
    category: 'skincare',
    brand: 'SkinPro'
  },
  {
    name: 'Red Lipstick',
    description: 'Bold red lipstick',
    price: '22.00',
    stock_quantity: 25,
    category: 'makeup',
    brand: 'ColorCo'
  },
  {
    name: 'Face Cleanser',
    description: 'Gentle face cleanser',
    price: '18.99',
    stock_quantity: 100,
    category: 'skincare',
    brand: 'BeautyBrand'
  },
  {
    name: 'Eye Cream',
    description: null, // Test null description
    price: '65.00',
    stock_quantity: 15,
    category: null, // Test null category
    brand: null // Test null brand
  }
];

describe('getProducts', () => {
  beforeEach(async () => {
    await createDB();
    
    // Insert test products
    await db.insert(productsTable)
      .values(testProducts)
      .execute();
  });
  
  afterEach(resetDB);

  it('should fetch all products without filters', async () => {
    const result = await getProducts();

    expect(result).toHaveLength(5);
    expect(result[0].name).toEqual('Foundation Light');
    expect(typeof result[0].price).toBe('number');
    expect(result[0].price).toEqual(29.99);
    expect(result[0].stock_quantity).toEqual(50);
    expect(result[0].category).toEqual('makeup');
    expect(result[0].brand).toEqual('BeautyBrand');
    expect(result[0].id).toBeDefined();
    expect(result[0].created_at).toBeInstanceOf(Date);
    expect(result[0].updated_at).toBeInstanceOf(Date);
  });

  it('should filter products by category', async () => {
    const input: GetProductsInput = {
      category: 'makeup'
    };

    const result = await getProducts(input);

    expect(result).toHaveLength(2);
    result.forEach(product => {
      expect(product.category).toEqual('makeup');
    });
    
    // Verify specific products
    const productNames = result.map(p => p.name);
    expect(productNames).toContain('Foundation Light');
    expect(productNames).toContain('Red Lipstick');
  });

  it('should filter products by brand', async () => {
    const input: GetProductsInput = {
      brand: 'BeautyBrand'
    };

    const result = await getProducts(input);

    expect(result).toHaveLength(2);
    result.forEach(product => {
      expect(product.brand).toEqual('BeautyBrand');
    });
    
    // Verify specific products
    const productNames = result.map(p => p.name);
    expect(productNames).toContain('Foundation Light');
    expect(productNames).toContain('Face Cleanser');
  });

  it('should filter products by minimum stock', async () => {
    const input: GetProductsInput = {
      min_stock: 30,
      include_out_of_stock: true
    };

    const result = await getProducts(input);

    expect(result).toHaveLength(2);
    result.forEach(product => {
      expect(product.stock_quantity).toBeGreaterThanOrEqual(30);
    });
    
    // Verify specific products
    const productNames = result.map(p => p.name);
    expect(productNames).toContain('Foundation Light'); // 50 stock
    expect(productNames).toContain('Face Cleanser'); // 100 stock
  });

  it('should exclude out of stock products when include_out_of_stock is false', async () => {
    const input: GetProductsInput = {
      include_out_of_stock: false
    };

    const result = await getProducts(input);

    expect(result).toHaveLength(4);
    result.forEach(product => {
      expect(product.stock_quantity).toBeGreaterThan(0);
    });
    
    // Verify out of stock product is excluded
    const productNames = result.map(p => p.name);
    expect(productNames).not.toContain('Moisturizer Pro'); // 0 stock
  });

  it('should combine multiple filters', async () => {
    const input: GetProductsInput = {
      category: 'skincare',
      include_out_of_stock: false,
      min_stock: 50
    };

    const result = await getProducts(input);

    expect(result).toHaveLength(1);
    expect(result[0].name).toEqual('Face Cleanser');
    expect(result[0].category).toEqual('skincare');
    expect(result[0].stock_quantity).toBeGreaterThanOrEqual(50);
    expect(result[0].stock_quantity).toBeGreaterThan(0);
  });

  it('should return empty array when no products match filters', async () => {
    const input: GetProductsInput = {
      category: 'nonexistent',
      brand: 'nonexistent'
    };

    const result = await getProducts(input);

    expect(result).toHaveLength(0);
  });

  it('should handle products with null values correctly', async () => {
    const result = await getProducts();

    const eyeCream = result.find(p => p.name === 'Eye Cream');
    expect(eyeCream).toBeDefined();
    expect(eyeCream!.description).toBeNull();
    expect(eyeCream!.category).toBeNull();
    expect(eyeCream!.brand).toBeNull();
    expect(typeof eyeCream!.price).toBe('number');
    expect(eyeCream!.price).toEqual(65.00);
  });

  it('should apply defaults when no input provided', async () => {
    const result = await getProducts();

    // Should include all products including out of stock (default behavior)
    expect(result).toHaveLength(5);
    
    // Should include out of stock product
    const outOfStock = result.find(p => p.stock_quantity === 0);
    expect(outOfStock).toBeDefined();
  });

  it('should handle min_stock with include_out_of_stock false correctly', async () => {
    const input: GetProductsInput = {
      min_stock: 20,
      include_out_of_stock: false
    };

    const result = await getProducts(input);

    expect(result).toHaveLength(3);
    result.forEach(product => {
      expect(product.stock_quantity).toBeGreaterThanOrEqual(20);
      expect(product.stock_quantity).toBeGreaterThan(0);
    });
    
    // Verify specific products
    const productNames = result.map(p => p.name);
    expect(productNames).toContain('Foundation Light'); // 50 stock
    expect(productNames).toContain('Red Lipstick'); // 25 stock
    expect(productNames).toContain('Face Cleanser'); // 100 stock
    expect(productNames).not.toContain('Moisturizer Pro'); // 0 stock
    expect(productNames).not.toContain('Eye Cream'); // 15 stock, below min_stock
  });
});