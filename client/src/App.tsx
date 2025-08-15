import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { LoginForm } from '@/components/LoginForm';
import { RegisterForm } from '@/components/RegisterForm';
import { ProductManagement } from '@/components/ProductManagement';
import { ShoppingCart } from '@/components/ShoppingCart';
import { ProductCatalog } from '@/components/ProductCatalog';
import { TransactionHistory } from '@/components/TransactionHistory';
import { trpc } from '@/utils/trpc';
import type { User } from '../../server/src/schema';

function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<string>('catalog');
  const [cartItemCount, setCartItemCount] = useState<number>(0);

  // Load cart count when user is logged in
  const loadCartCount = useCallback(async () => {
    if (!currentUser) {
      setCartItemCount(0);
      return;
    }
    
    try {
      const cartItems = await trpc.getCart.query({ userId: currentUser.id });
      setCartItemCount(cartItems.reduce((sum, item) => sum + item.quantity, 0));
    } catch (error) {
      console.error('Failed to load cart count:', error);
      setCartItemCount(0);
    }
  }, [currentUser]);

  useEffect(() => {
    loadCartCount();
  }, [loadCartCount]);

  const handleLogin = (user: User) => {
    setCurrentUser(user);
    setActiveTab('catalog');
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setActiveTab('catalog');
    setCartItemCount(0);
  };

  const handleCartUpdate = () => {
    loadCartCount();
  };

  // If no user is logged in, show auth forms
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-pink-50 to-purple-50 p-4">
        <div className="container mx-auto max-w-md">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-pink-600 mb-2">💄 CosmoPOS</h1>
            <p className="text-gray-600">Your Beautiful Point of Sale System</p>
          </div>
          
          <Card>
            <CardHeader>
              <CardTitle className="text-center text-2xl">Welcome</CardTitle>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="login" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="login">Login</TabsTrigger>
                  <TabsTrigger value="register">Register</TabsTrigger>
                </TabsList>
                <TabsContent value="login">
                  <LoginForm onLogin={handleLogin} />
                </TabsContent>
                <TabsContent value="register">
                  <RegisterForm />
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
          
          {/* Development Notice */}
          <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <p className="text-sm text-yellow-800">
              <strong>Note:</strong> This is a demo application. Backend handlers are currently using stub implementations.
              The login form will accept any credentials and assign you as a cashier role.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 to-purple-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-pink-100">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <h1 className="text-2xl font-bold text-pink-600">💄 CosmoPOS</h1>
              <Badge variant={currentUser.role === 'admin' ? 'default' : 'secondary'}>
                {currentUser.role === 'admin' ? '👑 Admin' : '💼 Cashier'}
              </Badge>
            </div>
            
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-600">
                Welcome, <strong>{currentUser.username}</strong>
              </span>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                Logout
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto p-4">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-5 mb-6">
            <TabsTrigger value="catalog" className="flex items-center space-x-2">
              <span>🛍️</span>
              <span>Catalog</span>
            </TabsTrigger>
            <TabsTrigger value="cart" className="flex items-center space-x-2">
              <span>🛒</span>
              <span>Cart</span>
              {cartItemCount > 0 && (
                <Badge className="ml-1 px-1.5 py-0.5 text-xs">
                  {cartItemCount}
                </Badge>
              )}
            </TabsTrigger>
            {currentUser.role === 'admin' && (
              <TabsTrigger value="products" className="flex items-center space-x-2">
                <span>📦</span>
                <span>Products</span>
              </TabsTrigger>
            )}
            <TabsTrigger value="transactions" className="flex items-center space-x-2">
              <span>📊</span>
              <span>Transactions</span>
            </TabsTrigger>
            <TabsTrigger value="profile" className="flex items-center space-x-2">
              <span>👤</span>
              <span>Profile</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="catalog">
            <ProductCatalog 
              currentUser={currentUser} 
              onCartUpdate={handleCartUpdate} 
            />
          </TabsContent>

          <TabsContent value="cart">
            <ShoppingCart 
              currentUser={currentUser} 
              onCartUpdate={handleCartUpdate} 
            />
          </TabsContent>

          {currentUser.role === 'admin' && (
            <TabsContent value="products">
              <ProductManagement />
            </TabsContent>
          )}

          <TabsContent value="transactions">
            <TransactionHistory currentUser={currentUser} />
          </TabsContent>

          <TabsContent value="profile">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <span>👤</span>
                  <span>User Profile</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-700">Username</label>
                  <p className="text-gray-900">{currentUser.username}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700">Email</label>
                  <p className="text-gray-900">{currentUser.email}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700">Role</label>
                  <Badge variant={currentUser.role === 'admin' ? 'default' : 'secondary'}>
                    {currentUser.role}
                  </Badge>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700">Member Since</label>
                  <p className="text-gray-900">
                    {currentUser.created_at.toLocaleDateString()}
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

export default App;