import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private baseUrl = 'http://localhost:3000';

  constructor(private http: HttpClient) {}

  createOrder(order: { clientId: string, adresse: string, items: string }): Observable<any> {
    return this.http.post(`${this.baseUrl}/orders`, order);
  }

  getOrder(orderId: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/orders/${orderId}`);
  }

  updateOrderStatus(orderId: string, status: string): Observable<any> {
    return this.http.put(`${this.baseUrl}/orders/${orderId}`, { status });
  }

  deleteOrder(orderId: string): Observable<any> {
    return this.http.delete(`${this.baseUrl}/orders/${orderId}`);
  }


  assignLivreur(delivery: { orderId: string, livreurId: string, adresse: string }): Observable<any> {
    return this.http.post(`${this.baseUrl}/deliveries/assign`, delivery);
  }

  getDelivery(deliveryId: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/deliveries/${deliveryId}`);
  }

  updateDeliveryStatus(deliveryId: string, status: string): Observable<any> {
    return this.http.patch(`${this.baseUrl}/deliveries/${deliveryId}/status`, { status });
  }

  getNotifications(clientId: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/notifs/${clientId}`);
  }

  getDashboard(orderId: string, deliveryId: string, clientId: string): Observable<any> {
    const graphqlQuery = {
      query: `
        query GetDashboard($orderId: String!, $deliveryId: String!, $clientId: String!) {
          dashboard(orderId: $orderId, deliveryId: $deliveryId, clientId: $clientId) {
            order { orderId status items adresse }
            delivery { deliveryId status livreurId adresse }
            notifs { message type }
          }
        }
      `,
      variables: { orderId, deliveryId, clientId }
    };
    return this.http.post(`${this.baseUrl}/graphql`, graphqlQuery).pipe(
      map((res: any) => res.data.dashboard)
    );
  }

 
  updateDeliveryStatusGQL(deliveryId: string, status: string): Observable<any> {
    const mutation = {
      query: `
        mutation UpdateStatus($deliveryId: String!, $status: String!) {
          updateDeliveryStatus(deliveryId: $deliveryId, status: $status) {
            deliveryId
            status
          }
        }
      `,
      variables: { deliveryId, status }
    };
    return this.http.post(`${this.baseUrl}/graphql`, mutation).pipe(
      map((res: any) => res.data.updateDeliveryStatus)
    );
  }
}