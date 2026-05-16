import { Component } from '@angular/core';
import { ApiService } from '../../services/api';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-create-order',
  imports: [CommonModule,FormsModule],
  templateUrl: './create-order.html',
  styleUrl: './create-order.css',
})
export class CreateOrder {
  orderData = { clientId: '', adresse: '', items: '' };

  constructor(private api: ApiService) {}

  onSubmit() {
    this.api.createOrder(this.orderData).subscribe({
      next: (res) => alert('Order Created! ID: ' + res.orderId),
      error: (err) => console.error(err)
    });
  }
}

