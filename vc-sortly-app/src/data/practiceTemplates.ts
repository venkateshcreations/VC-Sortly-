import type { SortingMethod } from '../types/study';

export interface PracticeTemplate {
  id: string;
  name: string;
  description: string;
  method: SortingMethod;
  cards: { label: string; description?: string }[];
  categories: string[];
}

export const PRACTICE_TEMPLATES: PracticeTemplate[] = [
  {
    id: 'ecommerce-store',
    name: 'E-commerce Storefront',
    description: '18 classic online retail navigation items for practicing IA grouping.',
    method: 'hybrid',
    cards: [
      { label: 'Home' },
      { label: 'My Account' },
      { label: 'Login' },
      { label: 'Register' },
      { label: 'Shopping Cart' },
      { label: 'Checkout' },
      { label: 'Payment Methods' },
      { label: 'Order History' },
      { label: 'Product Categories' },
      { label: 'Product Details' },
      { label: 'Search' },
      { label: 'Wishlist' },
      { label: 'Customer Support' },
      { label: 'Returns' },
      { label: 'Shipping Information' },
      { label: 'Offers' },
      { label: 'Notifications' },
      { label: 'Reviews' },
    ],
    categories: ['Account & Profile', 'Shopping & Checkout', 'Browse & Discovery', 'Help & Policies'],
  },
  {
    id: 'saas-dashboard',
    name: 'SaaS App & Settings',
    description: '14 product navigation items for organizing a B2B web application.',
    method: 'open',
    cards: [
      { label: 'Overview Dashboard', description: 'Key metrics and recent activity' },
      { label: 'Projects' },
      { label: 'Team Members' },
      { label: 'Roles & Permissions' },
      { label: 'Billing & Invoices' },
      { label: 'API Keys' },
      { label: 'Webhooks' },
      { label: 'Integrations' },
      { label: 'Notification Preferences' },
      { label: 'Audit Logs' },
      { label: 'Usage & Quotas' },
      { label: 'Profile Settings' },
      { label: 'Help Center' },
      { label: 'Release Notes' },
    ],
    categories: ['Workspace', 'Team & Access', 'Developer Tools', 'Billing & Account'],
  },
  {
    id: 'university-portal',
    name: 'University Student Portal',
    description: '14 campus & academic links ideal for closed or hybrid sorting practice.',
    method: 'closed',
    cards: [
      { label: 'Course Catalog' },
      { label: 'Class Schedule' },
      { label: 'Grades & Transcripts' },
      { label: 'Tuition & Financial Aid' },
      { label: 'Campus Housing' },
      { label: 'Dining & Meal Plans' },
      { label: 'Library Search' },
      { label: 'Academic Advising' },
      { label: 'Career Services' },
      { label: 'Student Clubs' },
      { label: 'Health & Counseling' },
      { label: 'IT Help Desk' },
      { label: 'Campus Map' },
      { label: 'Parking & Transit' },
    ],
    categories: ['Academics', 'Finance & Aid', 'Campus Life', 'Student Support'],
  },
];
