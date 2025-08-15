import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { trpc } from '@/utils/trpc';
import type { Product, User } from '../../../server/src/schema';

interface ProductCatalogProps {
  currentUser: User;
  onCartUpdate: () => void;
}

export function ProductCatalog({ currentUser, onCartUpdate }: ProductCatalogProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [addingToCart, setAddingToCart] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Demo products since backend returns empty array
  const demoProducts: Product[] = [
    {
      id: 1,
      name: 'Luxury Lipstick Set',
      description: 'Premium matte lipstick collection with 12 stunning shades',
      price: 89.99,
      stock_quantity: 25,
      category: 'Lips',
      brand: 'Glamour Pro',
      created_at: new Date(),
      updated_at: new Date()
    },
    {
      id: 2,
      name: 'Radiant Foundation',
      description: 'Full coverage liquid foundation with SPF 30',
      price: 45.50,
      stock_quantity: 15,
      category: 'Face',
      brand: 'Beauty Base',
      created_at: new Date(),
      updated_at: new Date()
    },
    {
      id: 3,
      name: 'Eyeshadow Palette',
      description: '20-color professional eyeshadow palette',
      price: 62.00,
      stock_quantity: 8,
      category: 'Eyes',
      brand: 'Color Magic',
      created_at: new Date(),
      updated_at: new Date()
    },
    {
      id: 4,
      name: 'Moisturizing Serum',
      description: 'Hydrating hyaluronic acid serum for all skin types',
      price: 38.25,
      stock_quantity: 30,
      category: 'Skincare',
      brand: 'Pure Glow',
      created_at: new Date(),
      updated_at: new Date()
    },
    {
      id: 5,
      name: 'Waterproof Mascara',
      description: 'Long-lasting volumizing mascara',
      price: 24.99,
      stock_quantity: 0,
      category: 'Eyes',
      brand: 'Lash Perfect',
      created_at: new Date(),
      updated_at: new Date()
    }
  ];

  const loadProducts = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await trpc.getProducts.query();
      // Since backend returns empty array, use demo products
      const productsToUse = result.length > 0 ? result : demoProducts;
      setProducts(productsToUse);
      setFilteredProducts(productsToUse);
    } catch (error) {
      console.error('Failed to load products:', error);
      // Fallback to demo products
      setProducts(demoProducts);
      setFilteredProducts(demoProducts);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // Filter products based on search term, category, and brand
  useEffect(() => {
    let filtered = products;

    if (searchTerm) {
      filtered = filtered.filter((product: Product) =>
        product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (product.description && product.description.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    if (categoryFilter !== 'all') {
      filtered = filtered.filter((product: Product) => product.category === categoryFilter);
    }

    if (brandFilter !== 'all') {
      filtered = filtered.filter((product: Product) => product.brand === brandFilter);
    }

    setFilteredProducts(filtered);
  }, [products, searchTerm, categoryFilter, brandFilter]);

  const handleAddToCart = async (productId: number, price: number) => {
    setAddingToCart(productId);
    setMessage(null);
    
    try {
      await trpc.addToCart.mutate({
        user_id: currentUser.id,
        product_id: productId,
        quantity: 1
      });
      setMessage('✨ Product added to cart!');
      onCartUpdate();
    } catch (error) {
      console.error('Failed to add to cart:', error);
      setMessage('Failed to add to cart. Please try again.');
    } finally {
      setAddingToCart(null);
    }
  };

  const categories = ['all', ...new Set(products.map((p: Product) => p.category).filter(Boolean) as string[])];
  const brands = ['all', ...new Set(products.map((p: Product) => p.brand).filter(Boolean) as string[])];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-800">🛍️ Cosmetics Catalog</h2>
        <Badge variant="outline" className="text-pink-600">
          {filteredProducts.length} products
        </Badge>
      </div>

      {message && (
        <Alert className={message.includes('✨') ? 'border-green-200 bg-green-50' : ''}>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white p-4 rounded-lg shadow-sm">
        <div>
          <Input
            placeholder="🔍 Search products..."
            value={searchTerm}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
          />
        </div>
        
        <div>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((category) => (
                <SelectItem key={category} value={category}>
                  {category === 'all' ? 'All Categories' : category}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        
        <div>
          <Select value={brandFilter} onValueChange={setBrandFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Brand" />
            </SelectTrigger>
            <SelectContent>
              {brands.map((brand) => (
                <SelectItem key={brand} value={brand}>
                  {brand === 'all' ? 'All Brands' : brand}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Products Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="space-y-2">
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                <div className="h-3 bg-gray-200 rounded w-1/2"></div>
              </CardHeader>
              <CardContent>
                <div className="h-16 bg-gray-200 rounded mb-4"></div>
                <div className="h-8 bg-gray-200 rounded"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((product: Product) => (
            <Card key={product.id} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="flex justify-between items-start">
                  <CardTitle className="text-lg">{product.name}</CardTitle>
                  <Badge 
                    variant={product.stock_quantity > 0 ? 'default' : 'destructive'}
                    className={product.stock_quantity > 0 ? 'bg-green-100 text-green-800' : ''}
                  >
                    {product.stock_quantity > 0 ? 'In Stock' : 'Out of Stock'}
                  </Badge>
                </div>
                <div className="flex space-x-2">
                  {product.category && (
                    <Badge variant="outline">{product.category}</Badge>
                  )}
                  {product.brand && (
                    <Badge variant="secondary">{product.brand}</Badge>
                  )}
                </div>
              </CardHeader>
              
              <CardContent className="space-y-4">
                {product.description && (
                  <p className="text-sm text-gray-600">{product.description}</p>
                )}
                
                <div className="flex justify-between items-center">
                  <div>
                    <span className="text-2xl font-bold text-pink-600">
                      ${product.price.toFixed(2)}
                    </span>
                    <p className="text-xs text-gray-500">
                      {product.stock_quantity} in stock
                    </p>
                  </div>
                  
                  <Button
                    onClick={() => handleAddToCart(product.id, product.price)}
                    disabled={product.stock_quantity === 0 || addingToCart === product.id}
                    className="bg-pink-600 hover:bg-pink-700"
                  >
                    {addingToCart === product.id ? (
                      'Adding...'
                    ) : product.stock_quantity === 0 ? (
                      'Out of Stock'
                    ) : (
                      '🛒 Add to Cart'
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {!isLoading && filteredProducts.length === 0 && (
        <Card>
          <CardContent className="text-center py-8">
            <p className="text-gray-500">No products found matching your criteria.</p>
            <Button 
              variant="outline" 
              onClick={() => {
                setSearchTerm('');
                setCategoryFilter('all');
                setBrandFilter('all');
              }}
              className="mt-2"
            >
              Clear Filters
            </Button>
          </CardContent>
        </Card>
      )}
      
      {/* Demo Notice */}
      <Alert className="bg-blue-50 border-blue-200">
        <AlertDescription>
          <strong>Demo Mode:</strong> These are sample cosmetic products. 
          The backend currently returns empty data, so demo products are displayed.
        </AlertDescription>
      </Alert>
    </div>
  );
}