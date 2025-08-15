import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { trpc } from '@/utils/trpc';
import type { TransactionWithItems, User, TransactionStatus, PaymentMethod } from '../../../server/src/schema';

interface TransactionHistoryProps {
  currentUser: User;
}

export function TransactionHistory({ currentUser }: TransactionHistoryProps) {
  const [transactions, setTransactions] = useState<TransactionWithItems[]>([]);
  const [filteredTransactions, setFilteredTransactions] = useState<TransactionWithItems[]>([]);
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionWithItems | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');

  // Demo transactions since backend returns empty array
  const demoTransactions: TransactionWithItems[] = [
    {
      id: 1,
      user_id: currentUser.id,
      cashier_id: currentUser.id,
      total_amount: 225.48,
      payment_method: 'card',
      status: 'completed',
      created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
      completed_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      items: [
        {
          id: 1,
          product_id: 1,
          quantity: 2,
          price_at_time: 89.99,
          subtotal: 179.98,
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
          product_id: 2,
          quantity: 1,
          price_at_time: 45.50,
          subtotal: 45.50,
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
      ]
    },
    {
      id: 2,
      user_id: currentUser.id,
      cashier_id: currentUser.id,
      total_amount: 66.96,
      payment_method: 'cash',
      status: 'completed',
      created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
      completed_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      items: [
        {
          id: 3,
          product_id: 3,
          quantity: 1,
          price_at_time: 62.00,
          subtotal: 62.00,
          product: {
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
        }
      ]
    },
    {
      id: 3,
      user_id: currentUser.id,
      cashier_id: currentUser.id,
      total_amount: 26.99,
      payment_method: 'card',
      status: 'pending',
      created_at: new Date(Date.now() - 30 * 60 * 1000), // 30 minutes ago
      completed_at: null,
      items: [
        {
          id: 4,
          product_id: 5,
          quantity: 1,
          price_at_time: 24.99,
          subtotal: 24.99,
          product: {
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
        }
      ]
    }
  ];

  const loadTransactions = useCallback(async () => {
    setIsLoading(true);
    try {
      // Only show user's own transactions if not admin
      const userId = currentUser.role === 'admin' ? undefined : currentUser.id;
      const result = await trpc.getTransactions.query(userId ? { userId } : undefined);
      
      // Since backend returns empty array, use demo transactions
      const transactionsToUse = result.length > 0 ? result : demoTransactions;
      setTransactions(transactionsToUse);
      setFilteredTransactions(transactionsToUse);
    } catch (error) {
      console.error('Failed to load transactions:', error);
      setTransactions(demoTransactions);
      setFilteredTransactions(demoTransactions);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser.id, currentUser.role]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  // Filter transactions based on status and payment method
  useEffect(() => {
    let filtered = transactions;

    if (statusFilter !== 'all') {
      filtered = filtered.filter((t: TransactionWithItems) => t.status === statusFilter);
    }

    if (paymentFilter !== 'all') {
      filtered = filtered.filter((t: TransactionWithItems) => t.payment_method === paymentFilter);
    }

    setFilteredTransactions(filtered);
  }, [transactions, statusFilter, paymentFilter]);

  const getStatusColor = (status: TransactionStatus): string => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getPaymentMethodIcon = (method: PaymentMethod): string => {
    return method === 'cash' ? '💵' : '💳';
  };

  const calculateTax = (amount: number): number => {
    const subtotal = amount / 1.08; // Reverse calculate subtotal
    return amount - subtotal;
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-6">
              <div className="flex justify-between">
                <div className="space-y-2 flex-1">
                  <div className="h-4 bg-gray-200 rounded w-1/4"></div>
                  <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                </div>
                <div className="h-6 w-20 bg-gray-200 rounded"></div>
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
        <h2 className="text-2xl font-bold text-gray-800">📊 Transaction History</h2>
        <Badge variant="outline" className="text-pink-600">
          {filteredTransactions.length} transactions
        </Badge>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-white p-4 rounded-lg shadow-sm">
        <div>
          <label className="text-sm font-medium mb-1 block">Status</label>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>
        
        <div>
          <label className="text-sm font-medium mb-1 block">Payment Method</label>
          <Select value={paymentFilter} onValueChange={setPaymentFilter}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Methods</SelectItem>
              <SelectItem value="card">💳 Card</SelectItem>
              <SelectItem value="cash">💵 Cash</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Transactions List */}
      {filteredTransactions.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <div className="text-6xl mb-4">📊</div>
            <h3 className="text-lg font-semibold mb-2">No transactions found</h3>
            <p className="text-gray-600">
              {statusFilter !== 'all' || paymentFilter !== 'all'
                ? 'Try adjusting your filters'
                : 'Make your first purchase to see transactions here'
              }
            </p>
            {(statusFilter !== 'all' || paymentFilter !== 'all') && (
              <Button 
                variant="outline" 
                onClick={() => {
                  setStatusFilter('all');
                  setPaymentFilter('all');
                }}
                className="mt-2"
              >
                Clear Filters
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredTransactions.map((transaction: TransactionWithItems) => (
            <Card key={transaction.id} className="hover:shadow-lg transition-shadow">
              <CardContent className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <div className="flex items-center space-x-3 mb-2">
                      <h3 className="text-lg font-semibold">
                        Transaction #{transaction.id}
                      </h3>
                      <Badge className={getStatusColor(transaction.status)}>
                        {transaction.status}
                      </Badge>
                    </div>
                    
                    <div className="flex items-center space-x-4 text-sm text-gray-600">
                      <span>{getPaymentMethodIcon(transaction.payment_method)} {transaction.payment_method}</span>
                      <span>📅 {transaction.created_at.toLocaleDateString()}</span>
                      <span>⏰ {transaction.created_at.toLocaleTimeString()}</span>
                      {transaction.completed_at && (
                        <span>✅ Completed: {transaction.completed_at.toLocaleString()}</span>
                      )}
                    </div>
                  </div>
                  
                  <div className="text-right">
                    <div className="text-2xl font-bold text-pink-600">
                      ${transaction.total_amount.toFixed(2)}
                    </div>
                    <div className="text-sm text-gray-500">
                      {transaction.items.length} item{transaction.items.length !== 1 ? 's' : ''}
                    </div>
                  </div>
                </div>

                {/* Transaction Items Summary */}
                <div className="bg-gray-50 rounded-lg p-3 mb-4">
                  <div className="space-y-2">
                    {transaction.items.slice(0, 2).map((item, index) => (
                      <div key={index} className="flex justify-between text-sm">
                        <span>{item.quantity}x {item.product.name}</span>
                        <span>${item.subtotal.toFixed(2)}</span>
                      </div>
                    ))}
                    {transaction.items.length > 2 && (
                      <div className="text-sm text-gray-500">
                        +{transaction.items.length - 2} more item{transaction.items.length - 2 !== 1 ? 's' : ''}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex justify-between items-center">
                  <div className="text-sm text-gray-500">
                    Tax included: ${calculateTax(transaction.total_amount).toFixed(2)}
                  </div>
                  
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => setSelectedTransaction(transaction)}
                      >
                        View Details
                      </Button>
                    </DialogTrigger>
                    
                    <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                      <DialogHeader>
                        <DialogTitle className="flex items-center space-x-2">
                          <span>Transaction #{selectedTransaction?.id}</span>
                          <Badge className={getStatusColor(selectedTransaction?.status || 'pending')}>
                            {selectedTransaction?.status}
                          </Badge>
                        </DialogTitle>
                      </DialogHeader>
                      
                      {selectedTransaction && (
                        <div className="space-y-4">
                          <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                              <label className="font-medium">Date:</label>
                              <p>{selectedTransaction.created_at.toLocaleString()}</p>
                            </div>
                            <div>
                              <label className="font-medium">Payment Method:</label>
                              <p>{getPaymentMethodIcon(selectedTransaction.payment_method)} {selectedTransaction.payment_method}</p>
                            </div>
                          </div>
                          
                          <Separator />
                          
                          <div>
                            <h4 className="font-semibold mb-3">Items Purchased</h4>
                            <div className="space-y-3">
                              {selectedTransaction.items.map((item) => (
                                <div key={item.id} className="flex justify-between items-start bg-gray-50 p-3 rounded">
                                  <div className="flex-1">
                                    <h5 className="font-medium">{item.product.name}</h5>
                                    {item.product.description && (
                                      <p className="text-sm text-gray-600 mt-1">{item.product.description}</p>
                                    )}
                                    <div className="flex items-center space-x-2 mt-2">
                                      {item.product.category && (
                                        <Badge variant="outline" className="text-xs">{item.product.category}</Badge>
                                      )}
                                      {item.product.brand && (
                                        <Badge variant="secondary" className="text-xs">{item.product.brand}</Badge>
                                      )}
                                    </div>
                                  </div>
                                  <div className="text-right ml-4">
                                    <div className="font-medium">${item.price_at_time.toFixed(2)} each</div>
                                    <div className="text-sm text-gray-600">Qty: {item.quantity}</div>
                                    <div className="font-semibold text-pink-600">
                                      ${item.subtotal.toFixed(2)}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                          
                          <Separator />
                          
                          <div className="space-y-2">
                            <div className="flex justify-between">
                              <span>Subtotal:</span>
                              <span>${(selectedTransaction.total_amount / 1.08).toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-sm text-gray-600">
                              <span>Tax (8%):</span>
                              <span>${calculateTax(selectedTransaction.total_amount).toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-lg font-bold">
                              <span>Total:</span>
                              <span className="text-pink-600">${selectedTransaction.total_amount.toFixed(2)}</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </DialogContent>
                  </Dialog>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Demo Notice */}
      <Alert className="bg-blue-50 border-blue-200">
        <AlertDescription>
          <strong>Demo Mode:</strong> This shows sample transaction data.
          {currentUser.role === 'admin' 
            ? ' As an admin, you can see all transactions.' 
            : ' You can only see your own transactions.'
          }
        </AlertDescription>
      </Alert>
    </div>
  );
}