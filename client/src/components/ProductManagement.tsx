import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { trpc } from '@/utils/trpc';
import type { Product, CreateProductInput, UpdateProductInput } from '../../../server/src/schema';

export function ProductManagement() {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isUpdating, setIsUpdating] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const [formData, setFormData] = useState<CreateProductInput>({
    name: '',
    description: null,
    price: 0,
    stock_quantity: 0,
    category: null,
    brand: null
  });

  // Demo products for admin management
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
    }
  ];

  const loadProducts = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await trpc.getProducts.query();
      const productsToUse = result.length > 0 ? result : demoProducts;
      setProducts(productsToUse);
    } catch (error) {
      console.error('Failed to load products:', error);
      setProducts(demoProducts);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const resetForm = () => {
    setFormData({
      name: '',
      description: null,
      price: 0,
      stock_quantity: 0,
      category: null,
      brand: null
    });
    setEditingProduct(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);
    setMessage(null);

    try {
      const newProduct = await trpc.createProduct.mutate(formData);
      setProducts((prev: Product[]) => [...prev, newProduct]);
      setMessage('✨ Product created successfully!');
      resetForm();
      setIsDialogOpen(false);
    } catch (error) {
      console.error('Failed to create product:', error);
      setMessage('Failed to create product. Please try again.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      description: product.description,
      price: product.price,
      stock_quantity: product.stock_quantity,
      category: product.category,
      brand: product.brand
    });
    setIsDialogOpen(true);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    setIsUpdating(editingProduct.id);
    setMessage(null);

    try {
      const updateData: UpdateProductInput = {
        id: editingProduct.id,
        ...formData
      };
      
      const updatedProduct = await trpc.updateProduct.mutate(updateData);
      setProducts((prev: Product[]) =>
        prev.map((p: Product) => p.id === editingProduct.id ? updatedProduct : p)
      );
      setMessage('✨ Product updated successfully!');
      resetForm();
      setIsDialogOpen(false);
    } catch (error) {
      console.error('Failed to update product:', error);
      setMessage('Failed to update product. Please try again.');
    } finally {
      setIsUpdating(null);
    }
  };

  const handleDelete = async (productId: number) => {
    if (!confirm('Are you sure you want to delete this product?')) return;

    setMessage(null);
    try {
      await trpc.deleteProduct.mutate({ id: productId });
      setProducts((prev: Product[]) => prev.filter((p: Product) => p.id !== productId));
      setMessage('🗑️ Product deleted successfully');
    } catch (error) {
      console.error('Failed to delete product:', error);
      setMessage('Failed to delete product. Please try again.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-800">📦 Product Management</h2>
        
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button 
              className="bg-pink-600 hover:bg-pink-700"
              onClick={() => {
                resetForm();
                setIsDialogOpen(true);
              }}
            >
              ➕ Add Product
            </Button>
          </DialogTrigger>
          
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </DialogTitle>
            </DialogHeader>
            
            <form onSubmit={editingProduct ? handleUpdate : handleCreate} className="space-y-4">
              <div>
                <Label htmlFor="name">Product Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData((prev: CreateProductInput) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="e.g., Luxury Lipstick"
                  required
                />
              </div>

              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description || ''}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                    setFormData((prev: CreateProductInput) => ({
                      ...prev,
                      description: e.target.value || null
                    }))
                  }
                  placeholder="Product description..."
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="price">Price *</Label>
                  <Input
                    id="price"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.price}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData((prev: CreateProductInput) => ({
                        ...prev,
                        price: parseFloat(e.target.value) || 0
                      }))
                    }
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="stock">Stock Quantity *</Label>
                  <Input
                    id="stock"
                    type="number"
                    min="0"
                    value={formData.stock_quantity}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData((prev: CreateProductInput) => ({
                        ...prev,
                        stock_quantity: parseInt(e.target.value) || 0
                      }))
                    }
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="category">Category</Label>
                  <Input
                    id="category"
                    value={formData.category || ''}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData((prev: CreateProductInput) => ({
                        ...prev,
                        category: e.target.value || null
                      }))
                    }
                    placeholder="e.g., Lips, Face, Eyes"
                  />
                </div>

                <div>
                  <Label htmlFor="brand">Brand</Label>
                  <Input
                    id="brand"
                    value={formData.brand || ''}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData((prev: CreateProductInput) => ({
                        ...prev,
                        brand: e.target.value || null
                      }))
                    }
                    placeholder="e.g., Brand name"
                  />
                </div>
              </div>

              <div className="flex space-x-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isCreating || isUpdating !== null}
                  className="flex-1 bg-pink-600 hover:bg-pink-700"
                >
                  {editingProduct
                    ? isUpdating ? 'Updating...' : 'Update Product'
                    : isCreating ? 'Creating...' : 'Create Product'
                  }
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {message && (
        <Alert className={message.includes('✨') ? 'border-green-200 bg-green-50' : ''}>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      {/* Products List */}
      {isLoading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-6">
                <div className="flex justify-between">
                  <div className="space-y-2 flex-1">
                    <div className="h-4 bg-gray-200 rounded w-1/3"></div>
                    <div className="h-3 bg-gray-200 rounded w-2/3"></div>
                  </div>
                  <div className="h-8 w-24 bg-gray-200 rounded"></div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {products.map((product: Product) => (
            <Card key={product.id}>
              <CardContent className="p-6">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <h3 className="text-lg font-semibold">{product.name}</h3>
                      <Badge 
                        variant={product.stock_quantity > 0 ? 'default' : 'destructive'}
                        className={product.stock_quantity > 0 ? 'bg-green-100 text-green-800' : ''}
                      >
                        {product.stock_quantity > 0 ? 'In Stock' : 'Out of Stock'}
                      </Badge>
                    </div>
                    
                    {product.description && (
                      <p className="text-gray-600 mb-2">{product.description}</p>
                    )}
                    
                    <div className="flex items-center space-x-4 text-sm text-gray-500">
                      <span className="text-lg font-bold text-pink-600">
                        ${product.price.toFixed(2)}
                      </span>
                      <span>Stock: {product.stock_quantity}</span>
                      {product.category && <Badge variant="outline">{product.category}</Badge>}
                      {product.brand && <Badge variant="secondary">{product.brand}</Badge>}
                    </div>
                    
                    <div className="text-xs text-gray-400 mt-2">
                      Created: {product.created_at.toLocaleDateString()} | 
                      Updated: {product.updated_at.toLocaleDateString()}
                    </div>
                  </div>
                  
                  <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleEdit(product)}
                    >
                      ✏️ Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDelete(product.id)}
                      className="text-red-600 hover:text-red-700"
                    >
                      🗑️ Delete
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {!isLoading && products.length === 0 && (
        <Card>
          <CardContent className="text-center py-12">
            <div className="text-6xl mb-4">📦</div>
            <h3 className="text-lg font-semibold mb-2">No products yet</h3>
            <p className="text-gray-600 mb-4">Start by adding your first cosmetic product</p>
            <Button 
              onClick={() => {
                resetForm();
                setIsDialogOpen(true);
              }}
              className="bg-pink-600 hover:bg-pink-700"
            >
              Add Your First Product
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Demo Notice */}
      <Alert className="bg-blue-50 border-blue-200">
        <AlertDescription>
          <strong>Admin Panel:</strong> This product management interface shows demo data.
          Only users with admin role can access this section.
        </AlertDescription>
      </Alert>
    </div>
  );
}