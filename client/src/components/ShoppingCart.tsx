import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { trpc } from '@/utils/trpc';
import type { CartWithProduct, User, PaymentMethod } from '../../../server/src/schema';

interface ShoppingCartProps {
  currentUser: User;
  onCartUpdate: () => void;
}

export function ShoppingCart({ currentUser, onCartUpdate }: ShoppingCartProps) {
  const [cartItems, setCartItems] = useState<CartWithProduct[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');

  // Demo cart items since backend returns empty array
  const demoCartItems: CartWithProduct[] = [
    {
      id: 1,
      user_id: currentUser.id,
      product_id: 1,
      quantity: 2,
      price_at_time: 89.99,
      created_at: new Date(),
      product: {
        id: 1,
        name: 'Luxury Lipstick Set',
        description: 'Premium matte lipstick collection with 12 stunning shades',
        price: 89.99,
        stock_quantity: 25,
        category: 'Lips',
        brand: 'Glamour Pro',
        created_at: new Date(),
        updated_at: new Date()
      }
    },
    {
      id: 2,
      user_id: currentUser.id,
      product_id: 2,
      quantity: 1,
      price_at_time: 45.50,
      created_at: new Date(),
      product: {
        id: 2,
        name: 'Radiant Foundation',
        description: 'Full coverage liquid foundation with SPF 30',
        price: 45.50,
        stock_quantity: 15,
        category: 'Face',
        brand: 'Beauty Base',
        created_at: new Date(),
        updated_at: new Date()
      }
    }
  ];

  const loadCart = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await trpc.getCart.query({ userId: currentUser.id });
      // Since backend returns empty array, use demo cart items
      const cartToUse = result.length > 0 ? result : demoCartItems;
      setCartItems(cartToUse);
    } catch (error) {
      console.error('Failed to load cart:', error);
      // Fallback to demo cart items
      setCartItems(demoCartItems);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser.id]);

  useEffect(() => {
    loadCart();
  }, [loadCart]);

  const handleQuantityUpdate = async (cartItemId: number, newQuantity: number) => {
    if (newQuantity < 1) return;
    
    setMessage(null);
    try {
      await trpc.updateCartItem.mutate({
        id: cartItemId,
        quantity: newQuantity
      });
      
      // Update local state
      setCartItems((prev: CartWithProduct[]) =>
        prev.map((item: CartWithProduct) =>
          item.id === cartItemId ? { ...item, quantity: newQuantity } : item
        )
      );
      
      setMessage('✨ Cart updated successfully!');
      onCartUpdate();
    } catch (error) {
      console.error('Failed to update cart item:', error);
      setMessage('Failed to update cart. Please try again.');
    }
  };

  const handleRemoveItem = async (cartItemId: number) => {
    setMessage(null);
    try {
      await trpc.removeFromCart.mutate({ cartItemId });
      
      // Update local state
      setCartItems((prev: CartWithProduct[]) =>
        prev.filter((item: CartWithProduct) => item.id !== cartItemId)
      );
      
      setMessage('🗑️ Item removed from cart');
      onCartUpdate();
    } catch (error) {
      console.error('Failed to remove item from cart:', error);
      setMessage('Failed to remove item. Please try again.');
    }
  };

  const handleClearCart = async () => {
    setMessage(null);
    try {
      await trpc.clearCart.mutate({ userId: currentUser.id });
      setCartItems([]);
      setMessage('🧹 Cart cleared successfully!');
      onCartUpdate();
    } catch (error) {
      console.error('Failed to clear cart:', error);
      setMessage('Failed to clear cart. Please try again.');
    }
  };

  const handleCheckout = async () => {
    if (cartItems.length === 0) {
      setMessage('Your cart is empty!');
      return;
    }

    setIsProcessing(true);
    setMessage(null);
    
    try {
      const transactionData = {
        user_id: currentUser.id,
        cashier_id: currentUser.id, // In a real app, this would be the logged-in cashier
        payment_method: paymentMethod,
        cart_items: cartItems.map((item: CartWithProduct) => ({
          product_id: item.product_id,
          quantity: item.quantity,
          price_at_time: item.price_at_time
        }))
      };
      
      await trpc.processTransaction.mutate(transactionData);
      
      // Clear cart after successful transaction
      setCartItems([]);
      setMessage('🎉 Transaction completed successfully!');
      onCartUpdate();
      
    } catch (error) {
      console.error('Failed to process transaction:', error);
      setMessage('Transaction failed. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const calculateSubtotal = (item: CartWithProduct): number => {
    return item.quantity * item.price_at_time;
  };

  const calculateTotal = (): number => {
    return cartItems.reduce((total: number, item: CartWithProduct) => 
      total + calculateSubtotal(item), 0
    );
  };

  const calculateTax = (): number => {
    return calculateTotal() * 0.08; // 8% tax
  };

  const calculateFinalTotal = (): number => {
    return calculateTotal() + calculateTax();
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-6">
              <div className="flex space-x-4">
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                  <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                </div>
                <div className="h-8 w-20 bg-gray-200 rounded"></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-800">🛒 Shopping Cart</h2>
        <div className="flex items-center space-x-2">
          <Badge variant="outline" className="text-pink-600">
            {cartItems.length} items
          </Badge>
          {cartItems.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleClearCart}
              className="text-red-600 hover:text-red-700"
            >
              Clear Cart
            </Button>
          )}
        </div>
      </div>

      {message && (
        <Alert className={message.includes('✨') || message.includes('🎉') ? 'border-green-200 bg-green-50' : ''}>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      {cartItems.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <div className="text-6xl mb-4">🛒</div>
            <h3 className="text-lg font-semibold mb-2">Your cart is empty</h3>
            <p className="text-gray-600">Add some beautiful cosmetics to get started!</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Cart Items */}
          <div className="lg:col-span-2 space-y-4">
            {cartItems.map((item: CartWithProduct) => (
              <Card key={item.id}>
                <CardContent className="p-6">
                  <div className="flex items-start space-x-4">
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg">{item.product.name}</h3>
                      {item.product.description && (
                        <p className="text-sm text-gray-600 mt-1">
                          {item.product.description}
                        </p>
                      )}
                      <div className="flex items-center space-x-2 mt-2">
                        {item.product.category && (
                          <Badge variant="outline">{item.product.category}</Badge>
                        )}
                        {item.product.brand && (
                          <Badge variant="secondary">{item.product.brand}</Badge>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex flex-col items-end space-y-2">
                      <span className="text-xl font-bold text-pink-600">
                        ${item.price_at_time.toFixed(2)}
                      </span>
                      
                      <div className="flex items-center space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleQuantityUpdate(item.id, item.quantity - 1)}
                          disabled={item.quantity <= 1}
                        >
                          -
                        </Button>
                        
                        <Input
                          type="number"
                          value={item.quantity}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                            const newQuantity = parseInt(e.target.value) || 1;
                            if (newQuantity > 0) {
                              handleQuantityUpdate(item.id, newQuantity);
                            }
                          }}
                          className="w-16 text-center"
                          min="1"
                        />
                        
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleQuantityUpdate(item.id, item.quantity + 1)}
                        >
                          +
                        </Button>
                      </div>
                      
                      <div className="text-right">
                        <div className="font-semibold">
                          Subtotal: ${calculateSubtotal(item).toFixed(2)}
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveItem(item.id)}
                          className="text-red-600 hover:text-red-700"
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-1">
            <Card className="sticky top-4">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <span>💳</span>
                  <span>Order Summary</span>
                </CardTitle>
              </CardHeader>
              
              <CardContent className="space-y-4">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>${calculateTotal().toFixed(2)}</span>
                </div>
                
                <div className="flex justify-between text-sm text-gray-600">
                  <span>Tax (8%):</span>
                  <span>${calculateTax().toFixed(2)}</span>
                </div>
                
                <Separator />
                
                <div className="flex justify-between text-lg font-bold">
                  <span>Total:</span>
                  <span className="text-pink-600">${calculateFinalTotal().toFixed(2)}</span>
                </div>
                
                <div className="space-y-2">
                  <label className="text-sm font-medium">Payment Method</label>
                  <Select 
                    value={paymentMethod} 
                    onValueChange={(value: PaymentMethod) => setPaymentMethod(value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="card">💳 Credit/Debit Card</SelectItem>
                      <SelectItem value="cash">💵 Cash</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <Button
                  onClick={handleCheckout}
                  disabled={isProcessing}
                  className="w-full bg-pink-600 hover:bg-pink-700 text-lg py-6"
                >
                  {isProcessing ? (
                    'Processing...'
                  ) : (
                    <>
                      {paymentMethod === 'cash' ? '💵' : '💳'} 
                      {' '}Checkout - ${calculateFinalTotal().toFixed(2)}
                    </>
                  )}
                </Button>
                
                <p className="text-xs text-gray-500 text-center">
                  Secure checkout with simulated payment processing
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Demo Notice */}
      <Alert className="bg-blue-50 border-blue-200">
        <AlertDescription>
          <strong>Demo Mode:</strong> This cart shows sample data since the backend returns empty results.
          The checkout process simulates payment processing without actual payment gateway integration.
        </AlertDescription>
      </Alert>
    </div>
  );
}