
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../services/api';

@Component({
  selector: 'app-order-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './order-management.html',
  styleUrl: './order-management.css',
})
export class OrderManagement {
  orders: any[] = [];
  searchId: string = '';

  constructor(private api: ApiService) {}

  fetchOrder() {
    if (!this.searchId) return;
    this.api.getOrder(this.searchId).subscribe({
      next: (data) => this.orders = [data],
      error: (err) => {
        this.orders = [];
        alert("Commande non trouvée !");
      }
    });
  }

  updateStatus(id: string, newStatus: string) {
    this.api.updateOrderStatus(id, newStatus).subscribe({
      next: (updatedOrder) => {
        const index = this.orders.findIndex(o => o.orderId === id);
        if (index !== -1) {
          this.orders[index].status = newStatus; 
        }
        console.log("Statut changé en:", newStatus);
      },
      error: (err) => alert("Erreur lors de l'update")
    });
  }

  
  removeOrder(id: string) {
    if (confirm("Supprimer cette commande ?")) {
      this.api.deleteOrder(id).subscribe({
        next: () => {
          this.orders = this.orders.filter(o => o.orderId !== id);
          this.searchId = ''; 
          console.log("Supprimé de l'écran et de la DB");
        },
        error: (err) => alert("Erreur lors de la suppression")
      });
    }
  }
}