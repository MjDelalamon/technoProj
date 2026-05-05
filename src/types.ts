export interface UserProfile {
  id: string; // Document ID
  name: string;
  email?: string;
  pin: string;
  role: 'owner' | 'admin' | 'staff';
  subscriptionTier: 'starter' | 'standard' | 'premium';
  businessId: string; // The ID of the business owner
  createdAt: any;
}

export interface Product {
  id: string;
  businessId: string;
  name: string;
  sku: string;
  price: number;
  category: string;
  stock: number;
  lowStockThreshold: number;
  imageUrl?: string;
  updatedAt: any;
}

export interface Customer {
  id: string;
  businessId: string;
  name: string;
  phone: string;
  email?: string;
  loyaltyPoints: number;
  createdAt: any;
}

export interface TransactionItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
}

export interface Transaction {
  id: string;
  businessId: string;
  items: TransactionItem[];
  total: number;
  paymentMethod: 'cash' | 'gcash';
  customerId?: string;
  pointsEarned: number;
  cashierId: string;
  cashierName: string;
  createdAt: any;
}
