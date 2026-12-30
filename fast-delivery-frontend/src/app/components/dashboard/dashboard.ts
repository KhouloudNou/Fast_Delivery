import { Component, ChangeDetectorRef } from '@angular/core';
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

  constructor(private api: ApiService, private cdr: ChangeDetectorRef) {}

  loadDashboard() {
    this.api.getDashboard(this.search.orderId, this.search.deliveryId, this.search.clientId)
      .subscribe({
        next: (res) => {
          this.data = res;
          this.cdr.markForCheck();
          console.log('Données Dashboard reçues via GraphQL:', res);
        },
        error: (err) => console.error('Erreur Dashboard:', err)
      });
  }
}
