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
  // On initialise avec les IDs que tu as utilisés dans tes tests réussis
  search = { 
    orderId: 'ORD-1778837869134', 
    deliveryId: 'DEL-1778837870783', 
    clientId: 'clinet5' 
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