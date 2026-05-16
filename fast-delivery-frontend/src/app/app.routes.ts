import { Routes } from '@angular/router';
import { CreateOrder } from './components/create-order/create-order';
import { AssignDelivery } from './components/assign-delivery/assign-delivery';
import { Dashboard } from './components/dashboard/dashboard';
import { Notifications } from './components/notifications/notifications';
import { OrderManagement } from './order-management/order-management';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'dashboard', component: Dashboard },
  { path: 'create-order', component: CreateOrder },
  { path: 'assign-delivery', component: AssignDelivery },
  { path: 'notifications', component: Notifications },
  { path: 'management', component: OrderManagement },
];