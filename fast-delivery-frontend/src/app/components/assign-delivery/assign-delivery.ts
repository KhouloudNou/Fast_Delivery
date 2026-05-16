import { Component } from '@angular/core';
import { ApiService } from '../../services/api';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-assign-delivery',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './assign-delivery.html'
})
export class AssignDelivery {

  assignData = { 
    orderId: '', 
    livreurId: '', 
    adresse: '' 
  };

  constructor(private api: ApiService) {}

  onAssign() {
    if (!this.assignData.orderId || !this.assignData.livreurId) {
      alert("Veuillez remplir l'ID Commande et l'ID Livreur");
      return;
    }

    this.api.assignLivreur(this.assignData).subscribe({
      next: (res) => {
        alert(`Succès ! Livraison ${res.deliveryId} assignée au livreur ${res.livreurId}`);
        console.log('Réponse gRPC:', res);
      },
      error: (err) => {
        console.error('Erreur lors de l\'assignation:', err);
        alert('Erreur: ' + err.message);
      }
    });
  }
}