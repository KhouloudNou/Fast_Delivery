import { Component } from '@angular/core';
import { ApiService } from '../../services/api';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './dashboard.html'
})
export class Dashboard {
  
  search = { 
    orderId: '', 
    deliveryId: '', 
    clientId: '' 
  };
  data: any = null;

  constructor(private api: ApiService) {}

  loadDashboard() {
    this.api.getDashboard(this.search.orderId, this.search.deliveryId, this.search.clientId)
      .subscribe({
        next: (res) => {
          this.data = res;
          console.log('Données Dashboard reçues via GraphQL:', res);
        },
        error: (err) => console.error('Erreur Dashboard:', err)
      });
  }
}